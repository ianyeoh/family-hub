import { createDbContext, compactDocument, copyDailySnapshot } from '@family-hub/db'
import { loadWorkerConfig } from '../config/load-api-config'
import { createObjectWriter } from '../jobs/create-object-writer'
import { handleDocCompactJob } from '../jobs/doc-compact'
import { createWorkerHandler } from '../jobs/worker'
import { createLambdaPublishers } from '../realtime/create-lambda-publishers'

const config = loadWorkerConfig(process.env)
const dbContext = createDbContext({ tableName: config.tableName, region: config.region })
const writeLog = (entry: object): void => {
  process.stdout.write(`${JSON.stringify(entry)}\n`)
}
const { publishDocCompacted } = createLambdaPublishers({
  endpoint: config.realtimeHttpEndpoint,
  region: config.region,
  writeLog,
})
const clock = { now: (): string => new Date().toISOString() }
const putObject = createObjectWriter({ region: config.region, bucket: config.documentsBucket })

export const handler = createWorkerHandler({
  writeLog,
  docCompact: (message) =>
    handleDocCompactJob(message, {
      compact: (target) => compactDocument(target, { ctx: dbContext, clock, writeLog }),
      publishDocCompacted,
      copyDailySnapshot: (target) => copyDailySnapshot(target, { ctx: dbContext, putObject }),
      clock,
    }),
})
