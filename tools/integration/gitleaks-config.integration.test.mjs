import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const repositoryRoot = resolve(import.meta.dirname, '..', '..')
const configPath = join(repositoryRoot, '.gitleaks.toml')
const fakeAwsKey = 'AKIA' + 'QWERTYUIOPASDFGH'

const scanDirectoryWith = (content) => {
  const directory = mkdtempSync(join(tmpdir(), 'gitleaks-'))
  try {
    writeFileSync(join(directory, 'src.txt'), content)
    return spawnSync('gitleaks', ['dir', '--no-banner', '--config', configPath, directory], {
      encoding: 'utf8',
    })
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
}

test('fails when a source file holds an aws access key', () => {
  const result = scanDirectoryWith(`key=${fakeAwsKey}\n`)

  assert.equal(result.status, 1)
  assert.match(result.stderr, /leaks found: 1/)
})

test('passes when the same file holds no key', () => {
  const result = scanDirectoryWith('key=none\n')

  assert.equal(result.status, 0)
})

test('exits 0 for the repository as committed', () => {
  const result = spawnSync('gitleaks', ['git', '--no-banner', '--config', configPath], {
    cwd: repositoryRoot,
    encoding: 'utf8',
  })

  assert.equal(result.status, 0)
})
