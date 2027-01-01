import { GetCommand, QueryCommand } from '@aws-sdk/lib-dynamodb'
import { ErrorResponseSchema } from '@family-hub/core'
import { documentKey, householdPartition, type DbContext } from '@family-hub/db'
import { readJson } from './read-json'
import { CLIENT_ID, type createTestApp } from './test-app'

type TestApp = ReturnType<typeof createTestApp>['app']

export async function postDoc(
  app: TestApp,
  docId: string,
  token: string | undefined,
  body: unknown,
): Promise<Response> {
  const headers: Record<string, string> = {
    'X-Client-Id': CLIENT_ID,
    'Content-Type': 'application/json',
  }
  if (token !== undefined) headers['Authorization'] = `Bearer ${token}`
  return await app.request(`/api/docs/${docId}/updates`, {
    method: 'POST',
    headers,
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

export async function itemsWithPrefix(
  db: DbContext,
  householdId: string,
  prefix: string,
): Promise<unknown[]> {
  const result = await db.client.send(
    new QueryCommand({
      TableName: db.tableName,
      KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
      ExpressionAttributeValues: { ':pk': householdPartition(householdId), ':prefix': prefix },
    }),
  )
  return result.Items ?? []
}

export async function seqOf(db: DbContext, householdId: string, docId: string): Promise<number> {
  const meta = await db.client.send(
    new GetCommand({ TableName: db.tableName, Key: documentKey(householdId, docId) }),
  )
  const seq: unknown = meta.Item?.['seq']
  return typeof seq === 'number' ? seq : 0
}

export async function errorOf(response: Response): Promise<{ code: string; details: unknown }> {
  const parsed = ErrorResponseSchema.parse(await readJson(response))
  return { code: parsed.error.code, details: parsed.error.details }
}
