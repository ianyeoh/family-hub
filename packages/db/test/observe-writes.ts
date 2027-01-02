import { DynamoDBClient } from '@aws-sdk/client-dynamodb'
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb'
import type { DbContext } from '../src/index'
import { resolveEndpoint } from './endpoint'

const TRANSACT_WRITE = 'TransactWriteItemsCommand'

export function observeWrites(
  ctx: DbContext,
  beforeWrite: (write: number) => Promise<void> = () => Promise.resolve(),
): { observed: DbContext; writes: () => number } {
  let writes = 0
  const client = DynamoDBDocumentClient.from(
    new DynamoDBClient({
      region: process.env['AWS_REGION'] ?? 'us-east-1',
      endpoint: resolveEndpoint(),
      credentials: { accessKeyId: 'local', secretAccessKey: 'local' },
    }),
  )
  client.middlewareStack.add(
    (next, context) =>
      async (args): Promise<Awaited<ReturnType<typeof next>>> => {
        if (context.commandName === TRANSACT_WRITE) {
          writes += 1
          await beforeWrite(writes)
        }
        return await next(args)
      },
    { step: 'initialize', name: 'observeWrites' },
  )
  return { observed: { ...ctx, client }, writes: () => writes }
}
