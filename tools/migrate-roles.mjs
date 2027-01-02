import { pathToFileURL } from 'node:url'

const RENAMES = new Map([
  ['adult', 'admin'],
  ['child', 'member'],
])
const CURRENT = new Set(['admin', 'member'])

export function planMigration(rows) {
  const updates = []
  const blocked = []
  const admins = new Map()
  for (const row of rows) {
    const next = RENAMES.get(row.role) ?? (CURRENT.has(row.role) ? row.role : null)
    if (next === null) {
      blocked.push({ reason: row.role === 'guest' ? 'guest' : 'unknown_role', ...ref(row) })
      continue
    }
    if (next !== row.role) updates.push({ ...ref(row), from: row.role, to: next })
    if (row.removedAt === null && next === 'admin') {
      admins.set(row.householdId, (admins.get(row.householdId) ?? 0) + 1)
    }
  }
  for (const householdId of new Set(rows.map((row) => row.householdId))) {
    if (!admins.has(householdId)) blocked.push({ reason: 'no_admin', householdId })
  }
  return { updates, blocked }
}

const ref = (row) => ({ householdId: row.householdId, memberId: row.memberId })

export function describePlan(plan, apply) {
  const counts = new Map()
  for (const { from, to } of plan.updates) {
    counts.set(`${from} -> ${to}`, (counts.get(`${from} -> ${to}`) ?? 0) + 1)
  }
  const lines = [...counts].map(([change, count]) => `${change}: ${String(count)}`)
  if (plan.updates.length === 0) lines.push('nothing to change')
  for (const item of plan.blocked) {
    lines.push(`blocked ${item.reason}: ${item.householdId} ${item.memberId ?? ''}`.trimEnd())
  }
  lines.push(apply ? 'mode: apply' : 'mode: dry run')
  return lines
}

export async function readMemberRows(client, tableName, scan) {
  const rows = []
  let startKey
  do {
    const page = await client.send(
      new scan({
        TableName: tableName,
        FilterExpression: 'entity = :member',
        ExpressionAttributeValues: { ':member': 'member' },
        ConsistentRead: true,
        ExclusiveStartKey: startKey,
      }),
    )
    for (const item of page.Items ?? []) {
      rows.push({
        key: { pk: item.pk, sk: item.sk },
        householdId: item.hhId,
        memberId: item.memberId,
        role: item.role,
        removedAt: item.removedAt ?? null,
      })
    }
    startKey = page.LastEvaluatedKey
  } while (startKey !== undefined)
  return rows
}

export async function runMigration({ client, tableName, apply, commands }) {
  const rows = await readMemberRows(client, tableName, commands.Scan)
  const plan = planMigration(rows)
  const keys = new Map(rows.map((row) => [`${row.householdId}/${row.memberId}`, row.key]))
  if (apply && plan.blocked.length === 0) {
    for (const update of plan.updates) {
      await client.send(
        new commands.Update({
          TableName: tableName,
          Key: keys.get(`${update.householdId}/${update.memberId}`),
          UpdateExpression: 'SET #role = :to',
          ConditionExpression: '#role = :from',
          ExpressionAttributeNames: { '#role': 'role' },
          ExpressionAttributeValues: { ':from': update.from, ':to': update.to },
        }),
      )
    }
  }
  return plan
}

async function main(env, argv) {
  const tableName = env.FH_TABLE_NAME
  const region = env.FH_REGION ?? env.AWS_REGION
  if (tableName === undefined || region === undefined) {
    throw new Error('Set FH_TABLE_NAME and FH_REGION')
  }
  const apply = argv.includes('--apply')
  const { DynamoDBClient } = await import('@aws-sdk/client-dynamodb')
  const { DynamoDBDocumentClient, ScanCommand, UpdateCommand } =
    await import('@aws-sdk/lib-dynamodb')
  const endpoint = env.FH_DYNAMODB_ENDPOINT
  const client = DynamoDBDocumentClient.from(
    new DynamoDBClient({ region, ...(endpoint === undefined ? {} : { endpoint }) }),
  )
  const plan = await runMigration({
    client,
    tableName,
    apply,
    commands: { Scan: ScanCommand, Update: UpdateCommand },
  })
  process.stdout.write(`${describePlan(plan, apply).join('\n')}\n`)
  if (plan.blocked.length > 0) process.exitCode = 1
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  await main(process.env, process.argv.slice(2))
}
