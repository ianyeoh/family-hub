import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, it } from 'node:test'

const SCRIPT = resolve(import.meta.dirname, 'check-coverage-floor.mjs')
const FLOOR = JSON.stringify({
  core: { lines: 90, branches: 90 },
  default: { lines: 80, branches: 80 },
})
const GIT_IDENTITY = [
  '-c',
  'user.name=Floor Test',
  '-c',
  'user.email=floor@example.invalid',
  '-c',
  'commit.gpgsign=false',
]

const git = (root, args) => spawnSync('git', [...GIT_IDENTITY, ...args], { cwd: root })

const runInRepo = (setUpRepo) => {
  const root = mkdtempSync(join(tmpdir(), 'coverage-floor-'))
  try {
    setUpRepo(root)
    writeFileSync(join(root, 'coverage-floor.json'), FLOOR)
    return spawnSync('node', [SCRIPT], { cwd: root, encoding: 'utf8' })
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

const commitMainWithoutFloor = (root) => {
  git(root, ['init', '--quiet'])
  writeFileSync(join(root, 'README.md'), 'repo\n')
  git(root, ['add', 'README.md'])
  git(root, ['commit', '--quiet', '-m', 'init'])
  git(root, ['update-ref', 'refs/remotes/origin/main', 'HEAD'])
}

describe('F13 coverage floor ratchet base', () => {
  it('skips the comparison when origin/main has no coverage-floor.json', () => {
    const result = runInRepo(commitMainWithoutFloor)

    assert.equal(result.status, 0)
    assert.match(result.stdout, /origin\/main has no coverage-floor.json: skipping the comparison/)
  })

  it('exits 1 when the origin/main ref is missing', () => {
    const result = runInRepo((root) => git(root, ['init', '--quiet']))

    assert.equal(result.status, 1)
    assert.doesNotMatch(result.stdout, /skipping/)
  })

  it('exits 1 when the folder is not a git repository', () => {
    const result = runInRepo(() => {})

    assert.equal(result.status, 1)
    assert.doesNotMatch(result.stdout, /skipping/)
  })
})
