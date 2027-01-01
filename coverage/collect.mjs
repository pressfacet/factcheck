// Read a news source window by window, and show which parts of the period could not be read.
const iso = (ms) => new Date(ms).toISOString()

// read({ since, until }) returns { complete, items } or throws. Every window is tried twice. One that still
// fails is split in two and read again, down to `smallest`. What is left goes to `gaps`: a failed read is
// unknown, never zero stories.
export async function collect(
  read,
  { since, until },
  { step = 24 * 3600e3, smallest = 15 * 60e3 } = {},
) {
  const start = Date.parse(since),
    end = Date.parse(until)
  if (!(start < end)) throw Error('The period is empty')
  const items = [],
    windows = [],
    gaps = []
  async function attempt(window) {
    try {
      const answer = await read(window)
      if (answer?.complete === true && Array.isArray(answer.items)) return answer
      return { reason: answer?.reason || 'incomplete answer' }
    } catch (error) {
      return { reason: error.message }
    }
  }
  async function take(from, to) {
    const window = { since: iso(from), until: iso(to) }
    let answer = await attempt(window)
    if (!answer.items) answer = await attempt(window)
    if (answer.items) {
      for (const item of answer.items) items.push(item)
      windows.push({ ...window, count: answer.items.length })
    } else if (to - from > smallest) {
      const middle = from + Math.floor((to - from) / 2)
      await take(from, middle)
      await take(middle, to)
    } else gaps.push({ ...window, reason: answer.reason })
  }
  for (let from = start; from < end; from += step) await take(from, Math.min(from + step, end))
  return { items, windows, gaps }
}
