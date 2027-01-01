// Label headlines and compare outlets. Every result keeps its numerator and denominator.
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// labels: { harm: ['attack', 'killed'] }. Whole words, any case, at most one hit per label per headline.
// A hit says that the word is there. Whether it refers to the person studied needs a reader's judgement.
export function labelTitle(title, labels) {
  const text = title.normalize('NFC')
  return Object.fromEntries(
    Object.entries(labels).map(([name, words]) => [
      name,
      new RegExp(
        `(?<![\\p{L}\\p{N}_])(?:${words.map(escape).join('|')})(?![\\p{L}\\p{N}_])`,
        'iu',
      ).test(text)
        ? 1
        : 0,
    ]),
  )
}

const known = (value) => value === 0 || value === 1
// Share of headlines with a label, per outlet, pooled, and as the plain average of outlets.
export function shares(rows, label) {
  const outlets = {}
  let unknown = 0
  for (const row of rows) {
    if (!known(row[label])) {
      unknown++
      continue
    }
    const o = (outlets[row.publisher] ||= { hits: 0, of: 0 })
    o.hits += row[label]
    o.of++
  }
  const all = Object.values(outlets)
  const hits = all.reduce((n, o) => n + o.hits, 0),
    of = all.reduce((n, o) => n + o.of, 0)
  return {
    outlets,
    pooled: { hits, of, share: of ? hits / of : null },
    average: all.length ? all.reduce((n, o) => n + o.hits / o.of, 0) / all.length : null,
    unknown,
  }
}

// Of the stories whose body states both facts, how many headlines keep only a, and how many only b?
export function retentionGap(rows, { bodyA, bodyB, titleA, titleB }) {
  const both = rows.filter(
    (r) => r[bodyA] === 1 && r[bodyB] === 1 && known(r[titleA]) && known(r[titleB]),
  )
  const onlyA = both.filter((r) => r[titleA] && !r[titleB]).length,
    onlyB = both.filter((r) => r[titleB] && !r[titleA]).length
  return {
    onlyA,
    onlyB,
    of: both.length,
    points: both.length ? (100 * (onlyA - onlyB)) / both.length : null,
  }
}

// How much more an outlet ran than its peers, and which part of the surplus falls in the given categories.
export function surplus(rows, { target, peers, categories }) {
  const count = (pub, some) =>
    rows.filter((r) => r.publisher === pub && (!some || some.includes(r.category))).length
  const mean = (some) => peers.reduce((n, pub) => n + count(pub, some), 0) / peers.length
  const extra = count(target) - mean()
  const part = count(target, categories) - mean(categories)
  // Without a surplus there is nothing to explain.
  return { target: count(target), peers: mean(), extra, part, share: extra > 0 ? part / extra : null }
}
