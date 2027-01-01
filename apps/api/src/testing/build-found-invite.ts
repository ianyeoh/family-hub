import { toInviteId, type Invite } from '@family-hub/core'
import { hashInviteToken, newInviteToken } from '../invites/invite-secrets'
import { FUTURE, NOW } from './invite-request'
import { newId } from './new-id'

export function buildFoundInvite(): { token: string; invite: Invite } {
  const token = newInviteToken()
  return {
    token,
    invite: {
      id: toInviteId(newId('inv')),
      kind: 'found',
      householdId: null,
      tokenHash: hashInviteToken(token),
      status: 'open',
      expiresAt: FUTURE,
      createdBy: null,
      createdAt: NOW,
      claimedUsername: null,
      claimantSub: null,
      claimPending: false,
      claimedAt: null,
      usedBy: null,
    },
  }
}
