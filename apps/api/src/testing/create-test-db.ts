import { randomBytes } from 'node:crypto'
import {
  CreateTableCommand,
  DeleteTableCommand,
  DynamoDBClient,
  waitUntilTableExists,
} from '@aws-sdk/client-dynamodb'
import { createDbContext, tableDefinition, type DbContext } from '@family-hub/db'
import { afterAll } from 'vitest'

const DEFAULT_ENDPOINT = 'http://127.0.0.1:8000'
const WAIT_SECONDS = 60

export async function createTestDb(): Promise<DbContext> {
  const config = {
    region: 'us-east-1',
    endpoint: process.env['FH_DYNAMODB_ENDPOINT'] ?? DEFAULT_ENDPOINT,
    credentials: { accessKeyId: 'local', secretAccessKey: 'local' },
  }
  const admin = new DynamoDBClient(config)
  const tableName = `family-hub-test-api-${randomBytes(4).toString('hex')}`
  await admin.send(
    new CreateTableCommand({
      TableName: tableName,
      BillingMode: tableDefinition.billingMode,
      AttributeDefinitions: tableDefinition.attributeDefinitions.map((attribute) => ({
        AttributeName: attribute.attributeName,
        AttributeType: attribute.attributeType,
      })),
      KeySchema: tableDefinition.keySchema.map((key) => ({
        AttributeName: key.attributeName,
        KeyType: key.keyType,
      })),
      GlobalSecondaryIndexes: tableDefinition.globalSecondaryIndexes.map((index) => ({
        IndexName: index.indexName,
        KeySchema: index.keySchema.map((key) => ({
          AttributeName: key.attributeName,
          KeyType: key.keyType,
        })),
        Projection: { ProjectionType: index.projection },
      })),
    }),
  )
  await waitUntilTableExists(
    { client: admin, maxWaitTime: WAIT_SECONDS, minDelay: 1, maxDelay: 2 },
    { TableName: tableName },
  )
  afterAll(async () => {
    await admin.send(new DeleteTableCommand({ TableName: tableName }))
    admin.destroy()
  })
  return createDbContext({ ...config, tableName })
}
