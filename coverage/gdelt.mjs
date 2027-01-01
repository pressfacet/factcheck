// Headlines, addresses and times from the GDELT Project, https://www.gdeltproject.org/.
// Its Global Knowledge Graph is public: one zip every 15 minutes, no account or key.
// GDELT does not hold article text, and it does not see every page of every outlet.
import { inflateRawSync } from 'node:zlib'
const home = 'https://storage.googleapis.com/data.gdeltproject.org/gdeltv2/'
export const quarter = 15 * 60e3

// Each file is a zip with one entry. Its place and size are in the directory at the end.
export function unzip(file) {
  const end = file.lastIndexOf(Buffer.from('PK\x05\x06', 'latin1'))
  if (end < 0) throw Error('Not a zip file')
  if (file.readUInt16LE(end + 10) !== 1) throw Error('Expected one file in the zip')
  const entry = file.readUInt32LE(end + 16)
  const size = file.readUInt32LE(entry + 20),
    at = file.readUInt32LE(entry + 42)
  const start = at + 30 + file.readUInt16LE(at + 26) + file.readUInt16LE(at + 28)
  const body = file.subarray(start, start + size)
  const method = file.readUInt16LE(entry + 10)
  if (method === 0) return body
  if (method === 8) return inflateRawSync(body)
  throw Error('Unknown compression in the zip')
}
const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }
const decode = (s) =>
  s.replace(/&(?:#x([\da-f]{1,6})|#(\d{1,7})|(\w+));/gi, (all, hex, dec, name) => {
    const code = hex ? parseInt(hex, 16) : dec ? Number(dec) : 0
    return code ? (code <= 0x10ffff ? String.fromCodePoint(code) : all) : (named[name] ?? all)
  })
const time = (s) => s?.replace(/^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)$/, '$1-$2-$3T$4:$5:$6Z')

export function parseGkg(text) {
  const items = []
  for (const line of text.split('\n')) {
    const row = line.replace(/\r$/, '').split('\t')
    // Collection 1 is the open web. Other collections have no web address.
    if (row.length < 27 || row[2] !== '1') continue
    const extra = (tag) => row[26].match(new RegExp(`<${tag}>(.*?)</${tag}>`))?.[1]
    const title = extra('PAGE_TITLE')
    if (!title) continue
    items.push({
      publisher: row[3],
      url: row[4],
      title: decode(title).trim(),
      page_published_at: time(extra('PAGE_PRECISEPUBTIMESTAMP')),
      received_at: time(row[1]),
    })
  }
  return items
}
// read() for collect.mjs. One window is one file, named by the quarter hour in which it was published.
export const gdelt =
  ({ fetch = globalThis.fetch } = {}) =>
  async ({ since, until }) => {
    const at = Date.parse(since)
    if (at % quarter || Date.parse(until) - at !== quarter)
      throw Error('GDELT is read by the quarter hour')
    const name = new Date(at).toISOString().replace(/\D/g, '').slice(0, 14)
    const response = await fetch(home + name + '.gkg.csv.zip', { signal: AbortSignal.timeout(120e3) })
    if (!response.ok) throw Error('GDELT answered ' + response.status)
    const text = unzip(Buffer.from(await response.arrayBuffer())).toString()
    const items = parseGkg(text)
    if (!items.length) throw Error('No records in the file')
    return { complete: true, items }
  }
