import { DynamoDBClient } from '@aws-sdk/client-dynamodb'
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb'
import type { DbContext } from './db-context'

export interface DbConfig {
  tableName: string
  region?: string
  endpoint?: string
  credentials?: { accessKeyId: string; secretAccessKey: string }
}

export function createDbContext(config: DbConfig): DbContext {
  const { tableName, ...clientConfig } = config
  const client = DynamoDBDocumentClient.from(new DynamoDBClient(clientConfig))
  return { client, tableName }
}
