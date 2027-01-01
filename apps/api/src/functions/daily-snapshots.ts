import { SQSClient } from '@aws-sdk/client-sqs'
import { createDbContext, listDocumentTargets } from '@family-hub/db'
import { loadDailySnapshotsConfig } from '../config/load-daily-snapshots-config'
import { enqueueDailySnapshots } from '../jobs/enqueue-daily-snapshots'
import { createJobBatchSender } from '../jobs/send-job-batch'

const config = loadDailySnapshotsConfig(process.env)
const dbContext = createDbContext({ tableName: config.tableName, region: config.region })
const sendBatch = createJobBatchSender(
  new SQSClient({ region: config.region }),
  config.jobsQueueUrl,
)

export const handler = (): Promise<void> =>
  enqueueDailySnapshots({ listDocuments: () => listDocumentTargets(dbContext), sendBatch })
