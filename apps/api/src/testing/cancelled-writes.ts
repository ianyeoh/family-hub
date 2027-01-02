import { DynamoDBClient, TransactionCanceledException } from '@aws-sdk/client-dynamodb'
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb'
import type { DbContext } from '@family-hub/db'

const TRANSACT_WRITE = 'TransactWriteItemsCommand'

export function cancelledWrites(ctx: DbContext): DbContext {
  const client = DynamoDBDocumentClient.from(
    new DynamoDBClient({
      region: 'us-east-1',
      endpoint: process.env['FH_DYNAMODB_ENDPOINT'] ?? 'http://127.0.0.1:8000',
      credentials: { accessKeyId: 'local', secretAccessKey: 'local' },
    }),
  )
  client.middlewareStack.add(
    (next, context) =>
      async (args): Promise<Awaited<ReturnType<typeof next>>> => {
        if (context.commandName === TRANSACT_WRITE) {
          throw new TransactionCanceledException({
            message: 'cancelled',
            $metadata: {},
            CancellationReasons: [{ Code: 'ConditionalCheckFailed' }, { Code: 'None' }],
          })
        }
        return await next(args)
      },
    { step: 'initialize', name: 'cancelledWrites' },
  )
  return { ...ctx, client }
}
