import {
  isHouseholdId,
  isInviteId,
  isMemberId,
  type Invite,
  type InviteKind,
  type StoredInviteStatus,
} from '@family-hub/core'
import { foundInviteKey } from '../keys/found-invite-key'
import type { ItemKey } from '../keys/household-key'
import { inviteKey } from '../keys/invite-key'
import { inviteTokenIndexKey } from '../keys/invite-token-index-key'
import { readNullableString, readOf, readString, type Item } from '../mappers/item-fields'

const TTL_GRACE_SECONDS = 7 * 24 * 3600
const MILLISECONDS = 1000

function isKind(value: string): value is InviteKind {
  return value === 'member' || value === 'found'
}

function isStatus(value: string): value is StoredInviteStatus {
  return ['open', 'claimed', 'used', 'revoked'].includes(value)
}

export function inviteItemKey(invite: {
  kind: InviteKind
  householdId: string | null
  id: string
  tokenHash: string
}): ItemKey {
  return invite.kind === 'found' || invite.householdId === null
    ? foundInviteKey(invite.tokenHash)
    : inviteKey(invite.householdId, invite.id)
}

export function toInviteItem(invite: Invite): Item {
  const index =
    invite.kind === 'member' && invite.householdId !== null
      ? inviteTokenIndexKey(invite.tokenHash, invite.householdId)
      : {}
  return {
    ...inviteItemKey(invite),
    ...index,
    entity: 'invite',
    id: invite.id,
    kind: invite.kind,
    ...(invite.householdId === null ? {} : { hhId: invite.householdId }),
    tokenHash: invite.tokenHash,
    status: invite.status,
    expiresAt: invite.expiresAt,
    createdBy: invite.createdBy,
    createdAt: invite.createdAt,
    updatedAt: invite.createdAt,
    ttl: Math.floor(Date.parse(invite.expiresAt) / MILLISECONDS) + TTL_GRACE_SECONDS,
  }
}

export function mapInvite(item: Item): Invite {
  const hhId = readNullableString(item, 'hhId')
  const createdBy = readNullableString(item, 'createdBy')
  const usedBy = readNullableString(item, 'usedBy')
  return {
    id: readOf(item, 'id', isInviteId),
    kind: readOf(item, 'kind', isKind),
    householdId: hhId === null ? null : readOf(item, 'hhId', isHouseholdId),
    tokenHash: readString(item, 'tokenHash'),
    status: readOf(item, 'status', isStatus),
    expiresAt: readString(item, 'expiresAt'),
    createdBy: createdBy === null ? null : readOf(item, 'createdBy', isMemberId),
    createdAt: readString(item, 'createdAt'),
    claimedUsername: readNullableString(item, 'claimedUsername'),
    claimantSub: readNullableString(item, 'claimantSub'),
    claimPending: item.claimPending === true,
    claimedAt: readNullableString(item, 'claimedAt'),
    usedBy: usedBy === null ? null : readOf(item, 'usedBy', isMemberId),
  }
}
