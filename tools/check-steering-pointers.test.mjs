import { test } from 'node:test'
import assert from 'node:assert/strict'
import { checkPointerSet } from './check-steering-pointers.mjs'

const CORE = new Map([
  ['alpha.md', 'Never log a secret under any circumstances at all.\nShort.'],
  ['beta.md', 'Prefer small functions over long ones in every module.'],
])

const pointer = (lines) => lines.join('\n')
const reference = (name) => `docs/steering/${name}`

test('passes when a pointer set references every core file and holds no rule text', () => {
  const files = new Map([
    ['AGENTS.md', pointer(['Read:', reference('alpha.md'), reference('beta.md')])],
  ])
  assert.deepEqual(checkPointerSet('agents', files, CORE, 10), [])
})

test('reports each core file the pointer set does not reference', () => {
  const files = new Map([['AGENTS.md', pointer(['Read:', reference('alpha.md')])]])
  assert.deepEqual(checkPointerSet('agents', files, CORE, 10), [
    'agents: no pointer references docs/steering/beta.md',
  ])
})

test('accepts references spread over several files of one harness', () => {
  const files = new Map([
    ['one.md', reference('alpha.md')],
    ['two.md', reference('beta.md')],
  ])
  assert.deepEqual(checkPointerSet('cursor', files, CORE, 10), [])
})

test('reports a pointer file longer than the allowed line count', () => {
  const body = [reference('alpha.md'), reference('beta.md'), 'a', 'b', 'c']
  const files = new Map([['AGENTS.md', pointer(body)]])
  assert.deepEqual(checkPointerSet('agents', files, CORE, 4), [
    'AGENTS.md: 5 content lines, the limit is 4',
  ])
})

test('ignores front matter and blank lines when counting', () => {
  const body = [
    '---',
    'alwaysApply: true',
    '---',
    '',
    reference('alpha.md'),
    '',
    reference('beta.md'),
  ]
  const files = new Map([['a.mdc', pointer(body)]])
  assert.deepEqual(checkPointerSet('cursor', files, CORE, 2), [])
})

test('reports a line copied from a core file', () => {
  const copied = 'Never log a secret under any circumstances at all.'
  const files = new Map([
    ['AGENTS.md', pointer([reference('alpha.md'), reference('beta.md'), copied])],
  ])
  assert.deepEqual(checkPointerSet('agents', files, CORE, 10), [
    `AGENTS.md: copies rule text "${copied}"`,
  ])
})

test('does not treat short shared lines as copied rule text', () => {
  const files = new Map([
    ['AGENTS.md', pointer([reference('alpha.md'), reference('beta.md'), 'Short.'])],
  ])
  assert.deepEqual(checkPointerSet('agents', files, CORE, 10), [])
})
