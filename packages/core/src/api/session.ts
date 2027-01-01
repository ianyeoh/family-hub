import { z } from 'zod'
import { isHouseholdId, isMemberId, type HouseholdId, type MemberId } from '../domain/ids'
import { ROLES } from '../domain/role'
import type { Session } from '../domain/session'
import { PERMISSIONS } from '../permissions/permission'

const HouseholdIdSchema = z.custom<HouseholdId>(
  (value) => typeof value === 'string' && isHouseholdId(value),
)
const MemberIdSchema = z.custom<MemberId>((value) => typeof value === 'string' && isMemberId(value))

export const SessionResponseSchema = z.object({
  userId: z.string(),
  householdId: HouseholdIdSchema.nullable(),
  memberId: MemberIdSchema.nullable(),
  role: z.enum(ROLES).nullable(),
  permissions: z.array(z.enum(PERMISSIONS)),
})

export type SessionResponse = Session
