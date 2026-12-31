import type { HouseholdId, MemberId } from './ids'
import type { Role } from './role'
import type { Permission } from '../permissions/permission'

export interface Session {
  userId: string
  householdId: HouseholdId | null
  memberId: MemberId | null
  role: Role | null
  permissions: Permission[]
}
