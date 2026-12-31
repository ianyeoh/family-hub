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

function removeDrillTable(aws, drill, source) {
  const table = waitUntilActive(aws, drill)
  assertDrillTableName(drill, source)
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

  try {
    aws(['dynamodb', 'wait', 'table-exists', '--table-name', drill])
    waitUntilActive(aws, drill)
    const seconds = Math.round((Date.now() - startedAt) / 1000)
    aws(['dynamodb', 'tag-resource', '--resource-arn', arn, '--tags', ...tagArguments()])
    const restoredCount = countItems(aws, drill)
    return { sourceCount, restoredCount, seconds }
  } finally {
    removeDrillTable(aws, drill, source)
  }
}

function tagArguments() {
  return TAGS.map((tag) => {
    const [key, value] = tag.split('=')
    return `Key=${key},Value=${value}`
  })
}

function readTableArgument(argv) {
  const index = argv.indexOf('--table')
  return index === -1 ? DEFAULT_TABLE : (argv[index + 1] ?? DEFAULT_TABLE)
}

async function main() {
  const { getStageConfig } = await import('../infra/config/stages.ts')
  const expectedAccount = getStageConfig('dev').account
  const run = (args) => execFileSync('aws', args, { encoding: 'utf8' })
  const source = readTableArgument(process.argv.slice(2))
  const { sourceCount, restoredCount, seconds } = runRestoreDrill(
    run,
    source,
    new Date(),
    expectedAccount,
  )
  console.log(`source=${sourceCount} restored=${restoredCount} seconds=${seconds}`)
  if (sourceCount !== restoredCount) process.exit(1)
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main()
