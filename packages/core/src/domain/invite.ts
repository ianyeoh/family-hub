import type { IsoInstant } from './clock'
import type { HouseholdId, InviteId, MemberId } from './ids'

export interface Invite {
  id: InviteId
  householdId: HouseholdId
  status: 'open' | 'used' | 'revoked'
  expiresAt: IsoInstant
  createdBy: MemberId
  createdAt: IsoInstant
  usedBy: MemberId | null
}
