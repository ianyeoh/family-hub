import { createDbContext } from '@family-hub/db'
import { handle } from '@hono/aws-lambda'
import { createApp } from '../app'
import { createCognitoTokenVerifier } from '../auth/token-verifier'
import { loadApiConfig } from '../config/load-api-config'

const config = loadApiConfig(process.env)

export const handler = handle(
  createApp({
    config,
    tokenVerifier: createCognitoTokenVerifier(config),
    dbContext: createDbContext({ tableName: config.tableName, region: config.region }),
    clock: { now: () => new Date().toISOString() },
    publishDocUpdate: () => Promise.resolve(),
    writeLog: (entry) => process.stdout.write(`${JSON.stringify(entry)}\n`),
  }),
)
