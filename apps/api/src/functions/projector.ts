import { createDbContext } from '@family-hub/db'
import { loadProjectorConfig } from '../config/load-api-config'
import { handleProjectorEvent } from '../projector/handle-projector-event'
import { createLambdaPublishers } from '../realtime/create-lambda-publishers'

const config = loadProjectorConfig(process.env)
const dbContext = createDbContext({ tableName: config.tableName, region: config.region })
const writeLog = (entry: object): void => {
  process.stdout.write(`${JSON.stringify(entry)}\n`)
}
const { publishDocUpdate, publishEntityChanged } = createLambdaPublishers({
  endpoint: config.realtimeHttpEndpoint,
  region: config.region,
  writeLog,
})
const clock = { now: (): string => new Date().toISOString() }

export async function handler(event: unknown): Promise<void> {
  await handleProjectorEvent(event, {
    db: dbContext,
    clock,
    writeLog,
    publishDocUpdate,
    publishEntityChanged,
  })
}
