import type { Invite } from '@family-hub/core'
import type { DbContext } from '../client/db-context'
import { foundInviteKey } from '../keys/found-invite-key'
import { inviteKey } from '../keys/invite-key'
import { inviteTokenIndexPartition } from '../keys/invite-token-index-key'
import { readString } from '../mappers/item-fields'
import { GSI1_NAME } from '../table/table-definition'
import { queryAll } from '../queries/query-all'
import { readInviteByKey } from './read-invite-by-key'

export async function findInviteByToken(ctx: DbContext, tokenHash: string): Promise<Invite | null> {
  const found = await readInviteByKey(ctx, foundInviteKey(tokenHash))
  if (found !== null) return found
  const hits = await queryAll(ctx, {
    IndexName: GSI1_NAME,
    KeyConditionExpression: 'gsi1pk = :pk',
    ExpressionAttributeValues: { ':pk': inviteTokenIndexPartition(tokenHash) },
  })
  const hit = hits[0]
  if (hit === undefined) return null
  return readInviteByKey(ctx, inviteKey(readString(hit, 'hhId'), readString(hit, 'id')))
}
