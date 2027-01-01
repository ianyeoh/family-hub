import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, it } from 'node:test'
import { LAMBDA_BUNDLE_LIMIT_BYTES, checkLambdaBundleSizes } from './check-lambda-bundle-size.mjs'

const SCRIPT_PATH = fileURLToPath(new URL('./check-lambda-bundle-size.mjs', import.meta.url))
const created = []

function makeDist(sizes) {
  const dist = mkdtempSync(join(tmpdir(), 'fh-lambda-dist-'))
  created.push(dist)
  for (const [name, bytes] of Object.entries(sizes)) {
    mkdirSync(join(dist, name))
    writeFileSync(join(dist, name, 'index.mjs'), Buffer.alloc(bytes))
  }
  return dist
}

function runCli(dist) {
  return spawnSync(process.execPath, [SCRIPT_PATH, dist], { encoding: 'utf8' })
}

afterEach(() => {
  for (const dir of created.splice(0)) rmSync(dir, { recursive: true, force: true })
})

describe('FH-40 Lambda bundle size', () => {
  it('sets the limit to 5 MiB', () => {
    assert.equal(LAMBDA_BUNDLE_LIMIT_BYTES, 5_242_880)
  })

  it('passes when every bundle is under the limit', () => {
    const dist = makeDist({ api: 1024, authorizer: 2048 })

    const result = checkLambdaBundleSizes(dist, LAMBDA_BUNDLE_LIMIT_BYTES)

    assert.deepEqual(result.oversize, [])
    assert.equal(result.sizes.length, 2)
  })

  it('fails and names the function when a bundle is 5,242,881 bytes', () => {
    const dist = makeDist({ api: 1024, authorizer: 5_242_881 })

    const result = checkLambdaBundleSizes(dist, LAMBDA_BUNDLE_LIMIT_BYTES)

    assert.deepEqual(
      result.oversize.map((entry) => entry.name),
      ['authorizer'],
    )
  })

  it('passes when a bundle is exactly 5,242,880 bytes', () => {
    const dist = makeDist({ api: 5_242_880 })

    const result = checkLambdaBundleSizes(dist, LAMBDA_BUNDLE_LIMIT_BYTES)

    assert.deepEqual(result.oversize, [])
  })

  it('fails when the dist folder holds no bundle', () => {
    const dist = makeDist({})

    assert.throws(() => checkLambdaBundleSizes(dist, LAMBDA_BUNDLE_LIMIT_BYTES), /no bundle/)
  })

  it('prints one line per function with its size in KB', () => {
    const dist = makeDist({ api: 1536, authorizer: 2048 })

    const result = runCli(dist)

    assert.equal(result.status, 0)
    assert.deepEqual(result.stdout.trim().split('\n'), ['api 1.5 KB', 'authorizer 2.0 KB'])
  })

  it('exits 1 and prints FAIL for an oversize bundle', () => {
    const dist = makeDist({ api: 5_242_881 })

    const result = runCli(dist)

    assert.equal(result.status, 1)
    assert.match(result.stderr, /^FAIL api is 5120\.0 KB, limit is 5120 KB$/m)
  })

  it('exits 1 when the dist folder holds no bundle', () => {
    const result = runCli(makeDist({}))

    assert.equal(result.status, 1)
  })
})
