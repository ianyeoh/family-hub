import { createDbContext } from '@family-hub/db'
import { handle } from '@hono/aws-lambda'
import { createApp } from '../app'
import { createCognitoTokenVerifier } from '../auth/token-verifier'
import { createCognitoIdentityProvider } from '../invites/cognito-identity-provider'
import { loadApiConfig } from '../config/load-api-config'
import { createJobSender } from '../jobs/send-job'
import { createLambdaPublishers } from '../realtime/create-lambda-publishers'

const config = loadApiConfig(process.env)
const writeLog = (entry: object): void => {
  process.stdout.write(`${JSON.stringify(entry)}\n`)
}
const { publishDocUpdate } = createLambdaPublishers({
  endpoint: config.realtimeHttpEndpoint,
  region: config.region,
  writeLog,
})

export const handler = handle(
  createApp({
    config,
    tokenVerifier: createCognitoTokenVerifier(config),
    dbContext: createDbContext({ tableName: config.tableName, region: config.region }),
    clock: { now: () => new Date().toISOString() },
    publishDocUpdate,
    enqueueJob: createJobSender({ region: config.region, jobsQueueUrl: config.jobsQueueUrl }),
    identity: createCognitoIdentityProvider({
      region: config.region,
      userPoolId: config.userPoolId,
    }),
    writeLog,
  }),
)
