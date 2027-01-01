import type { IsoInstant } from './clock'
import type { HouseholdId, InviteId, MemberId } from './ids'

export type StoredInviteStatus = 'open' | 'claimed' | 'used' | 'revoked'
export type InviteStatus = StoredInviteStatus | 'expired'
export type InviteKind = 'member' | 'found'

export interface Invite {
  id: InviteId
  kind: InviteKind
  householdId: HouseholdId | null
  tokenHash: string
  status: StoredInviteStatus
  expiresAt: IsoInstant
  createdBy: MemberId | null
  createdAt: IsoInstant
  claimedUsername: string | null
  claimantSub: string | null
  claimPending: boolean
  claimedAt: IsoInstant | null
  usedBy: MemberId | null
}

export function isInviteExpired(expiresAt: IsoInstant, now: IsoInstant): boolean {
  return Date.parse(expiresAt) <= Date.parse(now)
}

export function getInviteStatus(
  invite: Pick<Invite, 'status' | 'expiresAt'>,
  now: IsoInstant,
): InviteStatus {
  const live = invite.status === 'open' || invite.status === 'claimed'
  return live && isInviteExpired(invite.expiresAt, now) ? 'expired' : invite.status
}

export function inviteRef(
  invite: Pick<Invite, 'kind' | 'householdId' | 'id' | 'tokenHash'>,
): string {
  return invite.kind === 'found'
    ? `found/${invite.tokenHash}`
    : `${invite.householdId ?? ''}/${invite.id}`
}
