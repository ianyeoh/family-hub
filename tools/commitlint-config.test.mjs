import { test } from 'node:test'
import assert from 'node:assert/strict'
import lint from '@commitlint/lint'
import load from '@commitlint/load'
import config from '../commitlint.config.js'

const check = async (message) => {
  const { rules, parserPreset } = await load(config)
  return lint(message, rules, parserPreset ? { parserOpts: parserPreset.parserOpts } : {})
}

test('accepts feat(web): add today screen', async () => {
  const report = await check('feat(web): add today screen')
  assert.equal(report.valid, true)
})

test('rejects a message with no type', async () => {
  const report = await check('update stuff')
  assert.equal(report.valid, false)
  assert.ok(report.errors.some((error) => error.name === 'type-empty'))
})

test('rejects the type wip', async () => {
  const report = await check('wip(web): add today screen')
  assert.ok(report.errors.some((error) => error.name === 'type-enum'))
})

test('rejects an unknown scope', async () => {
  const report = await check('feat(banana): add today screen')
  assert.ok(report.errors.some((error) => error.name === 'scope-enum'))
})

test('rejects a header of 73 characters', async () => {
  const header = `feat(web): ${'a'.repeat(73 - 'feat(web): '.length)}`
  assert.equal(header.length, 73)
  const report = await check(header)
  assert.ok(report.errors.some((error) => error.name === 'header-max-length'))
})

test('accepts chore(deps): bump vitest', async () => {
  const report = await check('chore(deps): bump vitest')
  assert.equal(report.valid, true)
})
