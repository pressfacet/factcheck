import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

test('Every skill is named after its folder and listed in the README', () => {
  const readme = readFileSync('README.md', 'utf8')
  for (const name of readdirSync('skills')) {
    const head = readFileSync(`skills/${name}/SKILL.md`, 'utf8').match(/^---\n([\s\S]*?)\n---\n/)[1]
    assert.equal(head.match(/^name: (.+)$/m)[1], name)
    assert(head.match(/^description: (.+)$/m)[1].length <= 1024)
    assert.match(readFileSync(`skills/${name}/agents/openai.yaml`, 'utf8'), new RegExp('\\$' + name))
    assert.equal(readme.split(`(skills/${name}/SKILL.md)`).length, 3, name)
  }
})
test('The quotation script tells a word-for-word quote from a changed one', () => {
  const dir = mkdtempSync(join(tmpdir(), 'quotes-'))
  writeFileSync(join(dir, 'page.txt'), 'The share rose to 15% in “June”,\n the ministry said.')
  const run = (quote, file = 'page.txt') => {
    writeFileSync(join(dir, 'q.json'), JSON.stringify([{ id: '1', quote, file }]))
    return spawnSync('python3', [
      'skills/factcheck-review/scripts/check_quotes.py',
      join(dir, 'q.json'),
    ]).status
  }
  assert.equal(run('rose to 15% in "June", the ministry said'), 0)
  assert.equal(run('5% in "June"'), 1)
  assert.equal(run('rose to 15%', 'none.txt'), 1)
})
