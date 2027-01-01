import type { Invite } from '@family-hub/core'
import type { DbContext } from '../client/db-context'
import { foundInviteClaimantIndexKey, foundInviteKey } from '../keys/found-invite-key'
import { readString } from '../mappers/item-fields'
import { GSI1_NAME } from '../table/table-definition'
import { queryAll } from '../queries/query-all'
import { readInviteByKey } from './read-invite-by-key'

export async function findFoundInviteByUsername(
  ctx: DbContext,
  username: string,
): Promise<Invite | null> {
  const key = foundInviteClaimantIndexKey(username)
  const hits = await queryAll(ctx, {
    IndexName: GSI1_NAME,
    KeyConditionExpression: 'gsi1pk = :pk AND gsi1sk = :sk',
    ExpressionAttributeValues: { ':pk': key.gsi1pk, ':sk': key.gsi1sk },
  })
  const hit = hits[0]
  return hit === undefined
    ? null
    : readInviteByKey(ctx, foundInviteKey(readString(hit, 'tokenHash')))
}
