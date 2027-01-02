import type { JobMessage } from '@family-hub/core'
import { createDbContext, type DbContext } from '@family-hub/db'
import { createApp } from '../app'
import type { PublishDocUpdate } from '../realtime/doc-update-message'
import type { LogEntry } from '../middleware/request-context'
import { createFakeIdentityProvider, type FakeIdentityProvider } from './fake-identity-provider'
import { createFakeTokenVerifier } from './fake-token-verifier'

export const TEST_CONFIG = {
  stage: 'dev',
  region: 'us-east-1',
  tableName: 'unused',
  documentsBucket: 'unused',
  userPoolId: 'unused',
  userPoolClientId: 'unused',
  webOrigin: '',
  logLevel: 'info',
  jobsQueueUrl: 'unused',
  realtimeHttpEndpoint: 'unused',
  connectionParamPrefix: '/unused',
} as const

export const CLIENT_ID = 'cli_01HZX3K8M5N7P9Q2R4S6T8V0WA'

export function unreachableDb(): DbContext {
  return createDbContext({
    tableName: 'unused',
    region: 'us-east-1',
    endpoint: 'http://127.0.0.1:1',
    credentials: { accessKeyId: 'local', secretAccessKey: 'local' },
  })
}

export interface TestAppOptions {
  publishDocUpdate?: PublishDocUpdate
  enqueueJob?: (message: JobMessage) => Promise<void>
  identity?: FakeIdentityProvider
  clock?: { now: () => string }
}

export function createTestApp(
  dbContext: DbContext = unreachableDb(),
  options: TestAppOptions = {},
): {
  app: ReturnType<typeof createApp>
  logs: LogEntry[]
  identity: FakeIdentityProvider
} {
  const logs: LogEntry[] = []
  const identity = options.identity ?? createFakeIdentityProvider()
  const app = createApp({
    config: TEST_CONFIG,
    tokenVerifier: createFakeTokenVerifier(),
    dbContext,
    clock: options.clock ?? { now: (): string => '2026-01-01T00:00:00.000Z' },
    identity,
    writeLog: (entry) => logs.push(entry),
    publishDocUpdate: options.publishDocUpdate ?? ((): Promise<void> => Promise.resolve()),
    enqueueJob: options.enqueueJob ?? ((): Promise<void> => Promise.resolve()),
  })
  return { app, logs, identity }
}
