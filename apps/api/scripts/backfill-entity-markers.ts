import { backfillEntityMarkers, createDbContext } from '@family-hub/db'

const tableName = process.env['FH_TABLE_NAME']
const region = process.env['FH_REGION'] ?? process.env['AWS_REGION']
const endpoint = process.env['FH_DYNAMODB_ENDPOINT']
if (!tableName || !region) {
  throw new Error('Set FH_TABLE_NAME and FH_REGION (or AWS_REGION)')
}
const apply = process.argv.slice(2).includes('--apply')
const ctx = createDbContext({ tableName, region, ...(endpoint ? { endpoint } : {}) })
const report = await backfillEntityMarkers(ctx, { apply })
const lines = report.documents
  .filter((entry) => entry.missing.length > 0)
  .map(
    (entry) =>
      `${apply ? 'wrote' : 'would write'} ${entry.householdId} ${entry.docId}: ${entry.missing.join(' ')}`,
  )
lines.push(
  `documents: ${String(report.documents.length)}`,
  `entities: ${String(report.entities)}`,
  `existing: ${String(report.existing)}`,
  `missing: ${String(report.missing)}`,
  `written: ${String(report.written)}`,
  apply ? 'mode: apply' : 'mode: dry run',
)
process.stdout.write(`${lines.join('\n')}\n`)
