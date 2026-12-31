import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { isAccountMatch } from '../infra/scripts/check-aws-account.mjs'

const REGION = 'us-east-1'
const DRILL_PREFIX = 'family-hub-dev-restore-drill-'
const DEFAULT_TABLE = 'family-hub-dev-main'
const POLL_ATTEMPTS = 120
const POLL_MILLISECONDS = 5000
const TAGS = [
  'project=family-hub',
  'stage=dev',
  'managed-by=cdk',
  'owner=dr-eggbot',
  'repo=ianyeoh/family-hub',
]

export function buildDrillTableName(now) {
  const stamp = now.toISOString().slice(0, 16).replace(/[-T:]/g, '')
  return `${DRILL_PREFIX}${stamp}`
}

export function assertDrillTableName(name, source) {
  if (!name.startsWith(DRILL_PREFIX) || name === source) {
    throw new Error(`Refusing to touch table ${name}`)
  }
}

function sleep(milliseconds) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, milliseconds)
}

function waitUntilActive(aws, table) {
  for (let attempt = 0; attempt < POLL_ATTEMPTS; attempt += 1) {
    const description = JSON.parse(aws(['dynamodb', 'describe-table', '--table-name', table]))
    if (description.Table.TableStatus === 'ACTIVE') return description.Table
    sleep(POLL_MILLISECONDS)
  }
  throw new Error(`Table ${table} did not become ACTIVE`)
}

function countItems(aws, table) {
  const output = aws([
    'dynamodb',
    'scan',
    '--table-name',
    table,
    '--select',
    'COUNT',
    '--consistent-read',
  ])
  return JSON.parse(output).Count
}

export function removeDrillTable(aws, drill, source) {
  assertDrillTableName(drill, source)
  const table = waitUntilActive(aws, drill)
  if (table.DeletionProtectionEnabled) {
    aws(['dynamodb', 'update-table', '--table-name', drill, '--no-deletion-protection-enabled'])
  }
  aws(['dynamodb', 'delete-table', '--table-name', drill])
}

export function runRestoreDrill(run, source, now, expectedAccount) {
  const aws = (args) => run([...args, '--region', REGION])
  const drill = buildDrillTableName(now)
  assertDrillTableName(drill, source)

  const account = aws(['sts', 'get-caller-identity', '--query', 'Account', '--output', 'text'])
  if (!isAccountMatch(account.trim(), expectedAccount)) {
    throw new Error(`Account ${account.trim()} does not match ${expectedAccount}`)
  }

  const backups = JSON.parse(
    aws(['dynamodb', 'describe-continuous-backups', '--table-name', source]),
  )
  const status =
    backups.ContinuousBackupsDescription.PointInTimeRecoveryDescription.PointInTimeRecoveryStatus
  if (status !== 'ENABLED') {
    throw new Error(`Point-in-time recovery is ${status} on ${source}`)
  }

  const sourceCount = countItems(aws, source)
  const startedAt = Date.now()
  const restored = JSON.parse(
    aws([
      'dynamodb',
      'restore-table-to-point-in-time',
      '--source-table-name',
      source,
      '--target-table-name',
      drill,
      '--use-latest-restorable-time',
    ]),
  )
  const arn = restored.TableDescription.TableArn

  let result
  try {
    result = measureCopy(aws, { drill, arn, sourceCount, startedAt })
  } catch (error) {
    throw withCleanupFailure(error, () => removeDrillTable(aws, drill, source), drill)
  }
  removeDrillTable(aws, drill, source)
  return result
}

function measureCopy(aws, { drill, arn, sourceCount, startedAt }) {
  aws(['dynamodb', 'wait', 'table-exists', '--table-name', drill])
  waitUntilActive(aws, drill)
  const seconds = Math.round((Date.now() - startedAt) / 1000)
  aws(['dynamodb', 'tag-resource', '--resource-arn', arn, '--tags', ...tagArguments()])
  const restoredCount = countItems(aws, drill)
  return { sourceCount, restoredCount, seconds }
}

function withCleanupFailure(error, cleanup, drill) {
  try {
    cleanup()
  } catch (cleanupError) {
    return new AggregateError(
      [error, cleanupError],
      `${error.message}; cleanup of ${drill} failed: ${cleanupError.message}`,
    )
  }
  return error
}

function tagArguments() {
  return TAGS.map((tag) => {
    const [key, value] = tag.split('=')
    return `Key=${key},Value=${value}`
  })
}

const SOURCE_TABLE_PATTERN = /^family-hub-dev-[a-z0-9-]+$/

export function readTableArgument(argv) {
  const index = argv.indexOf('--table')
  if (index === -1) return DEFAULT_TABLE
  const name = argv[index + 1] ?? ''
  if (!SOURCE_TABLE_PATTERN.test(name) || name.startsWith(DRILL_PREFIX)) {
    throw new Error(`Refusing source table "${name}"`)
  }
  return name
}

export function formatResult({ sourceCount, restoredCount, seconds }) {
  return `source=${sourceCount} restored=${restoredCount} seconds=${seconds}`
}

async function main() {
  const { getStageConfig } = await import('../infra/config/stages.ts')
  const expectedAccount = getStageConfig('dev').account
  const run = (args) => execFileSync('aws', args, { encoding: 'utf8' })
  const source = readTableArgument(process.argv.slice(2))
  const result = runRestoreDrill(run, source, new Date(), expectedAccount)
  console.log(formatResult(result))
  if (result.sourceCount !== result.restoredCount) process.exit(1)
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main()
