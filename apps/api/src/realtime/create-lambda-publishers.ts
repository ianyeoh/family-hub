import { createRealtimePublishers, type RealtimePublishers } from './create-realtime-publishers'
import {
  createPublishDependencies,
  publishRealtimeMessage,
  type PublishDependencies,
} from './publish-realtime-message'

export interface LambdaPublisherOptions {
  endpoint: string
  region: string
  writeLog: PublishDependencies['writeLog']
}

export function createLambdaPublishers(options: LambdaPublisherOptions): RealtimePublishers {
  const { endpoint, region, writeLog } = options
  const dependencies = createPublishDependencies(writeLog)
  return createRealtimePublishers({
    publish: (request) => publishRealtimeMessage({ endpoint, region, ...request }, dependencies),
    clock: { now: () => new Date().toISOString() },
    newMessageId: () => crypto.randomUUID(),
  })
}
