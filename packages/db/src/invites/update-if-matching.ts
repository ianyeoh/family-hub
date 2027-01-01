import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb'
import { UpdateCommand } from '@aws-sdk/lib-dynamodb'
import type { DbContext } from '../client/db-context'

export async function updateIfMatching(
  ctx: DbContext,
  input: ConstructorParameters<typeof UpdateCommand>[0],
): Promise<boolean> {
  return ctx.client
    .send(new UpdateCommand(input))
    .then(() => true)
    .catch((error: unknown) => {
      if (error instanceof ConditionalCheckFailedException) return false
      throw error
    })
}
