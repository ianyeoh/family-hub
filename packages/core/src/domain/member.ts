import type { IsoInstant } from './clock'
import type { HouseholdId, MemberId } from './ids'
import type { Role } from './role'

export interface Member {
  id: MemberId
  householdId: HouseholdId
  userId: string | null
  role: Role
  createdAt: IsoInstant
  removedAt: IsoInstant | null
}
