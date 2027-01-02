import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { before, describe, it } from 'node:test'
import { pathToFileURL } from 'node:url'

const repoRoot = join(import.meta.dirname, '..')
const distDir = join(repoRoot, 'apps/api/dist')
const sourceDir = join(repoRoot, 'apps/api/src/functions')

const ENVIRONMENT = {
  FH_STAGE: 'dev',
  FH_REGION: 'us-east-1',
  AWS_REGION: 'us-east-1',
  FH_TABLE_NAME: 'table',
  FH_DOCUMENTS_BUCKET: 'bucket',
  FH_USER_POOL_ID: 'us-east-1_pool',
  FH_USER_POOL_CLIENT_ID: 'client',
  FH_JOBS_QUEUE_URL: 'https://sqs.us-east-1.amazonaws.com/1/queue',
  FH_REALTIME_HTTP_ENDPOINT: 'abc.appsync-api.us-east-1.amazonaws.com',
  FH_WEB_ORIGIN: 'https://example.cloudfront.net',
  FH_CONNECTION_PARAM_PREFIX: '/family-hub/dev',
  FH_LOG_LEVEL: 'info',
}

const names = readdirSync(sourceDir)
  .filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts'))
  .map((file) => file.replace(/\.ts$/, ''))
  .sort()

function loadInChild(name) {
  const url = pathToFileURL(join(distDir, name, 'index.mjs')).href
  const script = `const m = await import(${JSON.stringify(url)}); if (typeof m.handler !== 'function') throw new Error('no handler export')`
  execFileSync(process.execPath, ['--input-type=module', '-e', script], {
    env: { ...process.env, ...ENVIRONMENT },
    stdio: 'pipe',
  })
}

describe('built Lambda bundles', () => {
  before(() => {
    execFileSync('pnpm', ['--filter', '@family-hub/api', 'build:lambdas'], {
      cwd: repoRoot,
      stdio: 'pipe',
    })
  })

  for (const name of names) {
    it(`${name} loads and exports a handler`, () => {
      loadInChild(name)
    })

    it(`${name} names the handler in its export list and binds require when it uses it`, () => {
      const code = readFileSync(join(distDir, name, 'index.mjs'), 'utf8')
      assert.match(code, /export\s*\{[^}]*\bhandler\b[^}]*\}/, 'bundle has no handler export')
      if (!code.includes('Dynamic require of')) return
      assert.ok(/createRequire/.test(code), 'bundle uses require without defining it')
      assert.ok(/import\.meta\.url/.test(code), 'require is not bound to the bundle url')
    })
  }
})
