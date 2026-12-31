import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  assertDrillTableName,
  buildDrillTableName,
  formatResult,
  readTableArgument,
  removeDrillTable,
  runRestoreDrill,
} from './restore-drill.mjs'

const SOURCE = 'family-hub-dev-main'
const ACCOUNT = '072583796945'
const NOW = new Date('2026-01-05T09:07:00.000Z')
const DRILL = 'family-hub-dev-restore-drill-202601050907'
const DRILL_ARN = `arn:aws:dynamodb:us-east-1:${ACCOUNT}:table/${DRILL}`

function tableNameOf(args) {
  return args[args.indexOf('--table-name') + 1]
}

function makeRun({ account = ACCOUNT, failOn, counts = [3, 3], protectedTable = false } = {}) {
  const calls = []
  let scans = 0
  const run = (args) => {
    calls.push(args)
    const key = args.slice(0, 2).join(' ')
    if (key === 'sts get-caller-identity') return `${account}\n`
    if (key === 'dynamodb describe-continuous-backups') {
      return JSON.stringify({
        ContinuousBackupsDescription: {
          PointInTimeRecoveryDescription: { PointInTimeRecoveryStatus: 'ENABLED' },
        },
      })
    }
    if (key === 'dynamodb scan') {
      scans += 1
      if (failOn === `scan${scans}`) throw new Error('scan failed')
      return JSON.stringify({ Count: counts[scans - 1] })
    }
    if (key === failOn) throw new Error(`${key} failed`)
    if (key === 'dynamodb restore-table-to-point-in-time') {
      return JSON.stringify({ TableDescription: { TableArn: DRILL_ARN } })
    }
    if (key === 'dynamodb describe-table') {
      return JSON.stringify({
        Table: { TableStatus: 'ACTIVE', DeletionProtectionEnabled: protectedTable },
      })
    }
    return ''
  }
  return { run, calls }
}

function callsTo(calls, subcommand) {
  return calls.filter((args) => args[0] === 'dynamodb' && args[1] === subcommand)
}

describe('FH-76 restore drill table names', () => {
  it('builds the drill table name from the UTC minute', () => {
    assert.equal(buildDrillTableName(NOW), DRILL)
  })

  it('rejects the source table as the drill table', () => {
    assert.throws(() => assertDrillTableName(SOURCE, SOURCE))
  })

  it('rejects a prefixed name that equals the source', () => {
    assert.throws(() => assertDrillTableName(DRILL, DRILL), /Refusing/)
  })

  it('rejects a name without the drill prefix', () => {
    assert.throws(() => assertDrillTableName('other-table', SOURCE))
  })

  it('accepts a drill name that differs from the source', () => {
    assert.doesNotThrow(() => assertDrillTableName(DRILL, SOURCE))
  })
})

describe('FH-76 restore drill run', () => {
  it('returns equal counts, tags the copy and deletes only the copy', () => {
    const { run, calls } = makeRun()

    const result = runRestoreDrill(run, SOURCE, NOW, ACCOUNT)

    assert.equal(result.sourceCount, 3)
    assert.equal(result.restoredCount, 3)
    assert.ok(Number.isInteger(result.seconds))
    assert.deepEqual(callsTo(calls, 'delete-table').map(tableNameOf), [DRILL])
    const tagCall = callsTo(calls, 'tag-resource')[0]
    assert.equal(tagCall[tagCall.indexOf('--resource-arn') + 1], DRILL_ARN)
    assert.ok(tagCall.includes('Key=owner,Value=dr-eggbot'))
    assert.equal(tagCall.filter((part) => part.startsWith('Key=')).length, 5)
  })

  it('passes the region on every call and never a profile', () => {
    const { run, calls } = makeRun()

    runRestoreDrill(run, SOURCE, NOW, ACCOUNT)

    for (const args of calls) {
      assert.equal(args[args.indexOf('--region') + 1], 'us-east-1')
      assert.ok(!args.includes('--profile'))
    }
  })

  it('deletes the drill table and never the source when the second scan fails', () => {
    const { run, calls } = makeRun({ failOn: 'scan2' })

    assert.throws(() => runRestoreDrill(run, SOURCE, NOW, ACCOUNT), /scan failed/)

    assert.deepEqual(callsTo(calls, 'delete-table').map(tableNameOf), [DRILL])
  })

  it('switches off deletion protection before it deletes the copy', () => {
    const { run, calls } = makeRun({ protectedTable: true })

    runRestoreDrill(run, SOURCE, NOW, ACCOUNT)

    const order = calls.map((args) => args[1])
    assert.ok(order.indexOf('update-table') < order.indexOf('delete-table'))
    assert.ok(callsTo(calls, 'update-table')[0].includes('--no-deletion-protection-enabled'))
  })

  it('makes no update call when the copy has no deletion protection', () => {
    const { run, calls } = makeRun()

    runRestoreDrill(run, SOURCE, NOW, ACCOUNT)

    assert.equal(callsTo(calls, 'update-table').length, 0)
  })

  it('names only the drill table in every call that changes a table', () => {
    const { run, calls } = makeRun({ protectedTable: true })

    runRestoreDrill(run, SOURCE, NOW, ACCOUNT)

    assert.deepEqual(callsTo(calls, 'update-table').map(tableNameOf), [DRILL])
    assert.deepEqual(callsTo(calls, 'delete-table').map(tableNameOf), [DRILL])
    const tagCalls = callsTo(calls, 'tag-resource')
    assert.deepEqual(
      tagCalls.map((args) => args[args.indexOf('--resource-arn') + 1]),
      [DRILL_ARN],
    )
    const restoreCall = callsTo(calls, 'restore-table-to-point-in-time')[0]
    assert.equal(restoreCall[restoreCall.indexOf('--target-table-name') + 1], DRILL)
    assert.equal(restoreCall[restoreCall.indexOf('--source-table-name') + 1], SOURCE)
  })

  it('refuses to remove a table that equals the source before any call', () => {
    const { run, calls } = makeRun()

    assert.throws(() => removeDrillTable(run, DRILL, DRILL), /Refusing/)

    assert.equal(calls.length, 0)
  })

  it('reports both errors when the cleanup also fails', () => {
    const { run } = makeRun({ failOn: 'dynamodb delete-table' })
    const failing = (args) => {
      if (args[1] === 'scan' && args.includes(DRILL)) throw new Error('scan failed')
      return run(args)
    }

    assert.throws(
      () => runRestoreDrill(failing, SOURCE, NOW, ACCOUNT),
      (error) =>
        error instanceof AggregateError &&
        /scan failed/.test(error.message) &&
        /cleanup of family-hub-dev-restore-drill-202601050907 failed: dynamodb delete-table failed/.test(
          error.message,
        ),
    )
  })

  it('makes no delete call when the restore itself fails', () => {
    const { run, calls } = makeRun({ failOn: 'dynamodb restore-table-to-point-in-time' })

    assert.throws(() => runRestoreDrill(run, SOURCE, NOW, ACCOUNT))

    assert.equal(callsTo(calls, 'delete-table').length, 0)
  })

  it('makes no dynamodb call when the account differs', () => {
    const { run, calls } = makeRun({ account: '111111111111' })

    assert.throws(() => runRestoreDrill(run, SOURCE, NOW, ACCOUNT))

    assert.equal(calls.filter((args) => args[0] === 'dynamodb').length, 0)
  })

  it('stops before the restore when point-in-time recovery is off', () => {
    const calls = []
    const run = (args) => {
      calls.push(args)
      if (args[0] === 'sts') return `${ACCOUNT}\n`
      return JSON.stringify({
        ContinuousBackupsDescription: {
          PointInTimeRecoveryDescription: { PointInTimeRecoveryStatus: 'DISABLED' },
        },
      })
    }

    assert.throws(() => runRestoreDrill(run, SOURCE, NOW, ACCOUNT), /point-in-time/i)

    assert.equal(callsTo(calls, 'restore-table-to-point-in-time').length, 0)
  })

  it('reports different counts without hiding them', () => {
    const { run } = makeRun({ counts: [3, 2] })

    const result = runRestoreDrill(run, SOURCE, NOW, ACCOUNT)

    assert.equal(result.sourceCount, 3)
    assert.equal(result.restoredCount, 2)
  })
})

describe('FH-76 restore drill arguments', () => {
  it('uses the default source table when no argument is given', () => {
    assert.equal(readTableArgument([]), SOURCE)
  })

  it('accepts a dev table name', () => {
    assert.equal(readTableArgument(['--table', 'family-hub-dev-other']), 'family-hub-dev-other')
  })

  it('rejects a table outside the dev prefix', () => {
    assert.throws(() => readTableArgument(['--table', 'prod-main']), /Refusing/)
  })

  it('rejects a drill table as the source', () => {
    assert.throws(() => readTableArgument(['--table', DRILL]), /Refusing/)
  })

  it('rejects a flag in place of the table name', () => {
    assert.throws(() => readTableArgument(['--table', '--foo']), /Refusing/)
  })

  it('rejects a missing table name', () => {
    assert.throws(() => readTableArgument(['--table']), /Refusing/)
  })

  it('formats the result line', () => {
    assert.equal(
      formatResult({ sourceCount: 3, restoredCount: 2, seconds: 41 }),
      'source=3 restored=2 seconds=41',
    )
  })
})
