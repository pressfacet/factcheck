import { test } from 'node:test'
import assert from 'node:assert/strict'
import { deflateRawSync } from 'node:zlib'
import { collect } from '../coverage/collect.mjs'
import { gdelt, parseGkg, unzip } from '../coverage/gdelt.mjs'
import { pageKey, mergeVersions, inWindow, matcher } from '../coverage/prepare.mjs'
import { labelTitle, shares, retentionGap, surplus } from '../coverage/measure.mjs'
const days = { since: '2026-01-01T00:00:00Z', until: '2026-01-03T00:00:00Z' }

test('A failed window is split until it is read, and what stays unread is a gap, not zero', async () => {
  const bad = Date.parse('2026-01-02T05:00:00Z')
  const seen = await collect(async ({ since, until }) => {
    if (Date.parse(since) <= bad && bad < Date.parse(until)) throw Error('timeout')
    return { complete: true, items: [since] }
  }, days)
  assert.equal(seen.gaps.length, 1)
  const spans = [...seen.windows, ...seen.gaps].sort((a, b) => a.since.localeCompare(b.since))
  assert.equal(Date.parse(spans[0].since), Date.parse(days.since))
  assert.equal(Date.parse(spans.at(-1).until), Date.parse(days.until))
  for (let i = 1; i < spans.length; i++) assert.equal(spans[i].since, spans[i - 1].until)
  let calls = 0
  const second = await collect(async () => (calls++ ? { complete: true, items: [1] } : { items: [] }), {
    since: days.since,
    until: '2026-01-02T00:00:00Z',
  })
  assert.deepEqual([second.items, second.gaps], [[1], []])
})

const line = (extra, collection = '1') => {
  const row = Array(27).fill('')
  row.splice(0, 5, 'id', '20260101120000', collection, 'a.com', 'https://a.com/1')
  row[26] = extra
  return row.join('\t')
}
function zip(text) {
  const body = deflateRawSync(text)
  const local = Buffer.alloc(30),
    entry = Buffer.alloc(46),
    end = Buffer.alloc(22)
  local.write('PK\x03\x04', 'latin1')
  entry.write('PK\x01\x02', 'latin1')
  entry.writeUInt16LE(8, 10)
  entry.writeUInt32LE(body.length, 20)
  end.write('PK\x05\x06', 'latin1')
  end.writeUInt16LE(1, 10)
  end.writeUInt32LE(30 + body.length, 16)
  return Buffer.concat([local, body, entry, end])
}
test('GDELT files give headline, address and times, and a missing file is not an empty one', async () => {
  const text = [
    line(
      '<PAGE_PRECISEPUBTIMESTAMP>20260101113000</PAGE_PRECISEPUBTIMESTAMP><PAGE_TITLE>A &#x2018;b&#x2019; &amp; c</PAGE_TITLE>',
    ),
    line('<PAGE_TITLE>Not a web page</PAGE_TITLE>', '2'),
    'broken',
  ].join('\n')
  assert.equal(unzip(zip(text)).toString(), text)
  const [item, ...rest] = parseGkg(text)
  assert.equal(rest.length, 0)
  assert.deepEqual(
    [item.title, item.page_published_at, item.received_at],
    ['A ‘b’ & c', '2026-01-01T11:30:00Z', '2026-01-01T12:00:00Z'],
  )
  const window = { since: '2026-01-01T12:00:00Z', until: '2026-01-01T12:15:00Z' }
  let asked
  const ok = gdelt({ fetch: async (url) => ((asked = url), new Response(zip(text))) })
  assert.equal((await ok(window)).items.length, 1)
  assert.match(asked, /\/20260101120000\.gkg\.csv\.zip$/)
  await assert.rejects(gdelt({ fetch: async () => new Response('', { status: 404 }) })(window), /404/)
})

test('One page is counted once, and a page without a printed time is set apart', () => {
  const same = { 'example.co.uk': 'example.com' }
  assert.equal(
    pageKey('https://www.example.co.uk/news/1?utm_source=x', same),
    pageKey('https://example.com/news/1/', same),
  )
  assert.notEqual(pageKey('https://a.com/story?id=1'), pageKey('https://a.com/story?id=2'))
  const record = (more) => ({ publisher: 'a.com', url: 'https://a.com/1', title: 'Old', ...more })
  const [page, ...rest] = mergeVersions([
    record({ received_at: '2026-01-01T02:00Z', page_published_at: '2026-01-01T01:00Z' }),
    record({ received_at: '2026-01-01T03:00Z', title: 'New' }),
  ])
  assert.equal(rest.length, 0)
  assert.deepEqual(
    [page.title, page.variants, page.published, page.first_seen],
    ['New', ['Old'], '2026-01-01T01:00Z', '2026-01-01T02:00Z'],
  )
  const [other] = mergeVersions([record({ received_at: '2026-01-01T02:00Z' })])
  const { pages, undated } = inWindow([page, other], days)
  assert.deepEqual([pages, undated], [[page], [other]])
})

test('A query joins its rules as written', () => {
  const match = matcher({
    fields: ['title', 'url'],
    match: 'A OR (B AND C)',
    rules: ['(?i)\\briver bridge\\b', '(?i)bridge', 'Closed'],
  })
  assert(match({ title: 'River Bridge reopens' }))
  assert(match({ title: 'Closed again: the old bridge' }))
  assert(!match({ title: 'The old bridge is closed' }))
  assert.throws(() => matcher({ fields: [], match: 'A OR D', rules: ['a'] }), /Unknown rule/)
})

test('Labels match whole words only, once per headline', () => {
  const labels = { cut: ['cut', 'cuts'], paid: ['pay rise'] }
  assert.deepEqual(labelTitle('Cut after cut', labels), { cut: 1, paid: 0 })
  assert.deepEqual(labelTitle('Shortcuts to a pay rise', labels), { cut: 0, paid: 1 })
})

test('Measures keep their denominators, count unknowns apart and leave empty ones undefined', () => {
  const rows = [
    ...[1, 0, 0, 0].map((x) => ({ publisher: 'a', x })),
    ...[1, 1].map((x) => ({ publisher: 'b', x })),
    { publisher: 'b', x: null },
  ]
  const result = shares(rows, 'x')
  assert.deepEqual([result.pooled.hits, result.pooled.of, result.unknown], [3, 6, 1])
  assert.equal(result.average, 0.625)
  assert.equal(shares([], 'x').average, null)
  const story = (bodyA, bodyB, titleA, titleB) => ({ bodyA, bodyB, titleA, titleB })
  const names = { bodyA: 'bodyA', bodyB: 'bodyB', titleA: 'titleA', titleB: 'titleB' }
  const gap = retentionGap(
    [story(1, 1, 1, 0), story(1, 1, 1, 0), story(1, 1, 0, 1), story(1, 1, 1, 1), story(1, 0, 1, 0)],
    names,
  )
  assert.deepEqual(gap, { onlyA: 2, onlyB: 1, of: 4, points: 25 })
  const many = (publisher, category, n) => Array.from({ length: n }, () => ({ publisher, category }))
  const extra = surplus(
    [
      ...many('a', 'reaction', 7),
      ...many('a', 'event', 5),
      ...many('b', 'event', 4),
      ...many('c', 'event', 4),
    ],
    { target: 'a', peers: ['b', 'c'], categories: ['reaction'] },
  )
  assert.deepEqual(extra, { target: 12, peers: 4, extra: 8, part: 7, share: 0.875 })
  assert.equal(
    surplus(many('b', 'event', 4), { target: 'a', peers: ['b'], categories: [] }).share,
    null,
  )
})
