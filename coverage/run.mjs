// node coverage/run.mjs <case.json> [records.jsonl] > table.csv
// Finds the stories about one event and writes a table to code by hand. Reads GDELT, or your own records.
import { readFileSync } from 'node:fs'
import { collect } from './collect.mjs'
import { gdelt, quarter } from './gdelt.mjs'
import { mergeVersions, inWindow, matcher } from './prepare.mjs'
import { labelTitle } from './measure.mjs'
const [caseFile, input] = process.argv.slice(2)
if (!caseFile) {
  console.error('Usage: node coverage/run.mjs <case.json> [records.jsonl] > table.csv')
  process.exit(2)
}
// published: when the stories came out. seen: when the source listed them, which can be later.
const {
  published,
  seen = published,
  query,
  labels,
  publishers,
  sameSite,
} = JSON.parse(readFileSync(caseFile, 'utf8'))
let records,
  gaps = []
if (input)
  records = readFileSync(input, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line))
else ({ items: records, gaps } = await collect(gdelt(), seen, { step: quarter, smallest: quarter }))
if (publishers) records = records.filter((r) => publishers.includes(r.publisher))
const merged = mergeVersions(records, { sameSite })
const { pages, undated } = inWindow(merged, published)
const match = matcher(query)
const found = pages.filter(match),
  unknown = undated.filter(match)
console.error(
  `${records.length} records, ${merged.length} pages, ${pages.length} published in the period`,
)
console.error(
  `${found.length} candidates, and ${unknown.length} more with no publication time to check`,
)
for (const gap of gaps) console.error(`NOT READ ${gap.since} to ${gap.until}: ${gap.reason}`)
const names = Object.keys(labels)
// A leading = + - or @ would run as a formula in a spreadsheet.
const cell = (v) =>
  '"' +
  String(v ?? '')
    .replace(/^[=+\-@]/, "'$&")
    .replaceAll('"', '""') +
  '"'
const head = ['record', 'publisher', 'published', 'first_seen', 'category', 'main', ...names]
console.log([...head, 'title', 'url'].join(','))
found.sort((a, b) => Date.parse(a.published) - Date.parse(b.published))
for (const [i, page] of [...found, ...unknown].entries()) {
  const hits = labelTitle(page.title, labels)
  const row = [
    i + 1,
    page.publisher,
    page.published,
    page.first_seen,
    '',
    '',
    ...names.map((n) => hits[n]),
  ]
  console.log([...row, page.title, page.url].map(cell).join(','))
}
// With part of the period missing, the counts can't be used as they are.
if (gaps.length) process.exitCode = 1
