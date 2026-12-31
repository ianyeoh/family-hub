import { randomBytes } from 'node:crypto'
import {
  CreateTableCommand,
  DeleteTableCommand,
  DynamoDBClient,
  waitUntilTableExists,
} from '@aws-sdk/client-dynamodb'
import { afterAll } from 'vitest'
import { createDbContext, tableDefinition, type DbContext } from '../src/index'
import { resolveEndpoint } from './endpoint'

const DEFAULT_TABLE_NAME = 'family-hub-test-main'
const WAIT_SECONDS = 60

function localConfig(): {
  region: string
  endpoint: string
  credentials: { accessKeyId: string; secretAccessKey: string }
} {
  return {
    region: process.env['AWS_REGION'] ?? 'us-east-1',
    endpoint: resolveEndpoint(),
    credentials: { accessKeyId: 'local', secretAccessKey: 'local' },
  }
}

function toCreateTableInput(
  tableName: string,
): ConstructorParameters<typeof CreateTableCommand>[0] {
  return {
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
  }
}

export async function createTestTable(): Promise<DbContext> {
  const config = localConfig()
  const admin = new DynamoDBClient(config)
  const prefix = process.env['FH_TEST_TABLE_NAME'] ?? DEFAULT_TABLE_NAME
  const tableName = `${prefix}-${randomBytes(4).toString('hex')}`
  await admin.send(new CreateTableCommand(toCreateTableInput(tableName)))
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
