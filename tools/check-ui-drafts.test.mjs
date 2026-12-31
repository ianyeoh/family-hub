import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { describe, it } from 'node:test'
import { hasDrafts, needsDrafts } from './check-ui-drafts.mjs'

const SCRIPT = new URL('./check-ui-drafts.mjs', import.meta.url).pathname
const HOME_SCREEN = 'apps/web/src/screens/home/home-screen.tsx'
const DRAFT = 'docs/ui-drafts/today/tablet.png'

const passes = (files, labels = []) => !needsDrafts(files) || hasDrafts(files, labels)
const runCli = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' })

describe('F20 UI draft gate', () => {
  it('fails a web screen change with no drafts and no label', () => {
    assert.equal(passes([HOME_SCREEN]), false)
  })

  it('passes a web screen change that adds a draft', () => {
    assert.equal(passes([HOME_SCREEN, DRAFT]), true)
  })

  it('passes a web screen change that carries the no-ui-change label', () => {
    assert.equal(passes([HOME_SCREEN], ['no-ui-change']), true)
  })

  it('passes a change to a web test and a doc', () => {
    assert.equal(passes(['apps/web/src/routes.test.tsx', 'docs/README.md']), true)
  })

  it('fails a shared component change with no drafts', () => {
    assert.equal(passes(['packages/ui/src/components/button.tsx']), false)
  })

  it('ignores spec and fixture files under UI source', () => {
    assert.equal(
      needsDrafts([
        'packages/ui/src/a.spec.ts',
        'apps/web/src/b.fixture.ts',
        'apps/web/src/c.test.ts',
      ]),
      false,
    )
  })

  it('ignores files outside UI source', () => {
    assert.equal(needsDrafts(['apps/api/src/handler.ts', 'apps/web/package.json']), false)
  })

  it('exits 0 for two docs and no labels', () => {
    const result = runCli('--files', 'a.md,b.md', '--labels', '')

    assert.equal(result.status, 0)
  })

  it('exits 1 with the gate message for a UI change with no drafts', () => {
    const result = runCli('--files', HOME_SCREEN, '--labels', '')

    assert.equal(result.status, 1)
    assert.match(
      result.stderr,
      /UI changed without drafts in docs\/ui-drafts\/ or label no-ui-change/,
    )
  })

  it('exits 0 for a UI change with the label', () => {
    const result = runCli('--files', HOME_SCREEN, '--labels', 'bug,no-ui-change')

    assert.equal(result.status, 0)
  })
})
