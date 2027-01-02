import { z } from 'zod'
import { isHouseholdId, isMemberId, type HouseholdId, type MemberId } from '../domain/ids'
import { ROLES } from '../domain/role'
import { MEMBER_COLOUR_PATTERN, passesMemberContrast } from '../domain/member-colour'

export const HOUSEHOLD_NAME_MAX = 40
export const DISPLAY_NAME_MAX = 30

export function isTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat('en-AU', { timeZone: value })
    return true
  } catch {
    return false
  }
}

export const MemberColourSchema = z
  .string()
  .regex(MEMBER_COLOUR_PATTERN)
  .superRefine((value, context) => {
    if (!passesMemberContrast(value)) context.addIssue({ code: 'custom', message: 'low_contrast' })
  })

export const CreateHouseholdRequestSchema = z.strictObject({
  name: z.string().trim().min(1).max(HOUSEHOLD_NAME_MAX),
  homeTz: z.string().refine(isTimeZone),
  profile: z.strictObject({
    displayName: z.string().trim().min(1).max(DISPLAY_NAME_MAX),
    colour: MemberColourSchema,
  }),
})

export type CreateHouseholdRequest = z.infer<typeof CreateHouseholdRequestSchema>

const HouseholdIdSchema = z.custom<HouseholdId>(
  (value) => typeof value === 'string' && isHouseholdId(value),
)
const MemberIdSchema = z.custom<MemberId>((value) => typeof value === 'string' && isMemberId(value))

export const HouseholdResponseSchema = z.object({
  household: z.object({
    id: HouseholdIdSchema,
    name: z.string(),
    homeTz: z.string(),
    weekStartsOn: z.union([z.literal(0), z.literal(1)]),
    createdAt: z.string(),
    deleteRequestedAt: z.string().nullable(),
    purgeAt: z.string().nullable(),
  }),
  members: z.array(
    z.object({
      member: z.object({
        id: MemberIdSchema,
        householdId: HouseholdIdSchema,
        userId: z.string().nullable(),
        role: z.enum(ROLES),
        createdAt: z.string(),
        removedAt: z.string().nullable(),
      }),
      profile: z.object({
        memberId: MemberIdSchema,
        displayName: z.string(),
        colour: z.string(),
        avatarKey: z.string().nullable(),
        hasPin: z.boolean(),
      }),
    }),
  ),
})

export type HouseholdResponse = z.infer<typeof HouseholdResponseSchema>
