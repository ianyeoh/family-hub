import type { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb'

export interface DbContext {
  client: DynamoDBDocumentClient
  tableName: string
}
