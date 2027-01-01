// From raw records to one row per article: the same page is counted once, at the time it was published.
const tracking = /^(?:utm_.+|at_.+|fbclid|gclid|cmpid|smid|smtyp|ref|partner|mod|ns_.+|ftag|cid)$/i

// Drop tracking, keep content identifiers such as ?id=123.
export function pageKey(address, sameSite = {}) {
  const url = new URL(address)
  const host = url.hostname.toLowerCase().replace(/^(?:www|m|amp|edition)\./, '')
  for (const key of [...url.searchParams.keys()]) if (tracking.test(key)) url.searchParams.delete(key)
  url.searchParams.sort()
  return (sameSite[host] || host) + url.pathname.replace(/\/$/, '') + url.search
}

// records: { publisher, url, title, text?, page_published_at?, received_at }
// The fullest version gives the headline and address, or the latest one when there is no text to compare.
// Other headlines stay in `variants`. `published` is the time printed on the page. Without one it stays
// empty: the time a page was first seen is not the time it was published.
export function mergeVersions(records, { sameSite } = {}) {
  const pages = new Map()
  for (const record of records) {
    const key = record.publisher + ' ' + pageKey(record.url, sameSite)
    if (!pages.has(key)) pages.set(key, [])
    pages.get(key).push(record)
  }
  const size = (v) => (v.text || '').length
  const at = (v) => Date.parse(v.received_at) || 0
  return [...pages.values()].map((versions) => {
    const best = versions.reduce((a, b) => ((size(b) - size(a) || at(b) - at(a)) > 0 ? b : a))
    const earliest = (field) =>
      versions
        .map((v) => v[field])
        .filter((v) => !Number.isNaN(Date.parse(v)))
        .sort((a, b) => Date.parse(a) - Date.parse(b))[0] || null
    return {
      ...best,
      published: earliest('page_published_at'),
      first_seen: earliest('received_at'),
      variants: [...new Set(versions.map((v) => v.title))].filter((t) => t !== best.title),
    }
  })
}

// Pages with no known publication time are returned apart, so that someone can look the time up.
export function inWindow(pages, { since, until }) {
  const from = Date.parse(since),
    to = Date.parse(until)
  return {
    pages: pages.filter(
      (p) => p.published && Date.parse(p.published) >= from && Date.parse(p.published) < to,
    ),
    undated: pages.filter((p) => !p.published),
  }
}

// A query is rules plus an expression such as "A OR (B AND C) OR D", where A is the first rule.
export function matcher({ rules, match, fields }) {
  const tests = rules.map(
    (rule) => new RegExp(rule.replace('(?i)', ''), rule.includes('(?i)') ? 'i' : ''),
  )
  const groups = match.split(/\s+OR\s+/).map((part) =>
    part
      .replace(/[()]/g, '')
      .split(/\s+AND\s+/)
      .map((name) => {
        const test = tests[name.charCodeAt(0) - 65]
        if (name.length !== 1 || !test) throw Error('Unknown rule in the query: ' + name)
        return test
      }),
  )
  return (page) => {
    const text = fields.map((f) => page[f] || '').join('\n')
    return groups.some((group) => group.every((test) => test.test(text)))
  }
}
