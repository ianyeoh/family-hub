import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'

describe('FH-49 web bundle', () => {
  it('lets the bundler drop unused core exports because the package declares no side effects', () => {
    const corePackage = JSON.parse(
      readFileSync(new URL('../packages/core/package.json', import.meta.url)),
    )

    assert.equal(corePackage.sideEffects, false)
  })
})
