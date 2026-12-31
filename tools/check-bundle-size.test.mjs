import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, it } from 'node:test'
import { collectInitialScriptPaths, isWithinBudget, sumGzipBytes } from './check-bundle-size.mjs'

const SCRIPT_PATH = fileURLToPath(new URL('./check-bundle-size.mjs', import.meta.url))
const TEN_KB = 10 * 1024
const created = []

function makeDist(indexHtml, assets) {
  const dist = mkdtempSync(join(tmpdir(), 'fh-dist-'))
  created.push(dist)
  mkdirSync(join(dist, 'assets'))
  writeFileSync(join(dist, 'index.html'), indexHtml)
  for (const [name, content] of Object.entries(assets)) {
    writeFileSync(join(dist, 'assets', name), content)
  }
  return dist
}

afterEach(() => {
  for (const dir of created.splice(0)) rmSync(dir, { recursive: true, force: true })
})

describe('FH-24 initial bundle size', () => {
  it('sums gzip bytes within 1% of an incompressible script referenced by index.html', () => {
    const dist = makeDist('<script type="module" src="/assets/x.js"></script>', {
      'x.js': randomBytes(TEN_KB),
    })

    const bytes = sumGzipBytes(collectInitialScriptPaths(dist))

    assert.ok(Math.abs(bytes - TEN_KB) <= TEN_KB * 0.01, `got ${bytes}`)
  })

  it('counts a modulepreload link', () => {
    const dist = makeDist(
      '<script type="module" src="/assets/a.js"></script><link rel="modulepreload" href="/assets/b.js">',
      { 'a.js': randomBytes(TEN_KB), 'b.js': randomBytes(TEN_KB) },
    )

    const paths = collectInitialScriptPaths(dist)

    assert.equal(paths.length, 2)
    assert.ok(sumGzipBytes(paths) > TEN_KB * 1.9)
  })

  it('does not count a script that index.html does not reference', () => {
    const dist = makeDist('<script type="module" src="/assets/a.js"></script>', {
      'a.js': randomBytes(TEN_KB),
      'lazy.js': randomBytes(TEN_KB),
    })

    const paths = collectInitialScriptPaths(dist)

    assert.deepEqual(paths, [join(dist, 'assets', 'a.js')])
  })

  it('ignores references that do not start with a slash', () => {
    const dist = makeDist('<script src="https://cdn.example/x.js"></script>', {})

    assert.deepEqual(collectInitialScriptPaths(dist), [])
  })

  it('accepts a size equal to the limit and rejects one byte over', () => {
    assert.equal(isWithinBudget(174080, 174080), true)
    assert.equal(isWithinBudget(174081, 174080), false)
  })
})

describe('FH-24 bundle size command', () => {
  function runInWorkspace(indexHtml, assets) {
    const workspace = mkdtempSync(join(tmpdir(), 'fh-workspace-'))
    created.push(workspace)
    const dist = join(workspace, 'apps', 'web', 'dist')
    mkdirSync(join(dist, 'assets'), { recursive: true })
    writeFileSync(join(dist, 'index.html'), indexHtml)
    for (const [name, content] of Object.entries(assets)) {
      writeFileSync(join(dist, 'assets', name), content)
    }
    return spawnSync(process.execPath, [SCRIPT_PATH], { cwd: workspace, encoding: 'utf8' })
  }

  it('exits 0 and prints the size when the initial scripts are within the budget', () => {
    const result = runInWorkspace('<script type="module" src="/assets/a.js"></script>', {
      'a.js': randomBytes(TEN_KB),
    })

    assert.equal(result.status, 0)
    assert.match(result.stdout, /initial JS gzip: \d+ bytes \(limit 174080\)/)
  })

  it('exits 1 when the initial scripts exceed the budget', () => {
    const result = runInWorkspace('<script type="module" src="/assets/a.js"></script>', {
      'a.js': randomBytes(200 * 1024),
    })

    assert.equal(result.status, 1)
  })

  it('exits 1 when index.html references no local script', () => {
    const result = runInWorkspace("<script type='module' src='/assets/a.js'></script>", {
      'a.js': randomBytes(TEN_KB),
    })

    assert.equal(result.status, 1)
    assert.match(result.stderr, /no local scripts/)
  })
})
