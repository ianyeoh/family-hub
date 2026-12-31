import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'

describe('FH-24 performance budgets', () => {
  it('holds exactly the four agreed budget values', () => {
    const budgets = JSON.parse(readFileSync(new URL('./performance-budgets.json', import.meta.url)))

    assert.deepEqual(budgets, { initialJsGzipBytes: 174080, lcpMs: 2500, tbtMs: 200, cls: 0.1 })
  })
})
