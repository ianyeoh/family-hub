import { createDbContext } from '@family-hub/db'
import { handleAuditEvent } from '../audit/handle-audit-event'
import { loadAuditConfig } from '../config/load-audit-config'

const config = loadAuditConfig(process.env)
const dbContext = createDbContext({ tableName: config.tableName, region: config.region })
const writeLog = (entry: object): void => {
  process.stdout.write(`${JSON.stringify(entry)}\n`)
}

export async function handler(event: unknown): Promise<void> {
  await handleAuditEvent(event, { db: dbContext, writeLog })
}
