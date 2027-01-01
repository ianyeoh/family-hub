import type { ItemKey } from './household-key'
import { requireTokenHash, requireUsername } from './require-key-part'
import type { UserIndexKey } from './user-index-key'

export function foundInviteKey(tokenHash: string): ItemKey {
  return { pk: `INVITE#${requireTokenHash(tokenHash)}`, sk: 'INVITE#found' }
}

export function foundInviteClaimantIndexKey(username: string): UserIndexKey {
  return { gsi1pk: `USER#${requireUsername(username)}`, gsi1sk: 'INVITE#found' }
}
