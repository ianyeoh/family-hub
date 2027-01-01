import { createDbContext, compactDocument } from '@family-hub/db'
import { loadWorkerConfig } from '../config/load-api-config'
import { handleDocCompactJob } from '../jobs/doc-compact'
import { createWorkerHandler } from '../jobs/worker'

const config = loadWorkerConfig(process.env)
const dbContext = createDbContext({ tableName: config.tableName, region: config.region })
const clock = { now: (): string => new Date().toISOString() }

export const handler = createWorkerHandler({
  writeLog: (entry) => process.stdout.write(`${JSON.stringify(entry)}\n`),
  docCompact: (message) =>
    handleDocCompactJob(message, {
      compact: (target) => compactDocument(target, { ctx: dbContext, clock }),
      publishDocCompacted: () => Promise.resolve(),
    }),
})
