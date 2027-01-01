import { z } from 'zod'
import {
  INVITE_EXPIRES_HOURS_DEFAULT,
  INVITE_EXPIRES_HOURS_MAX,
  INVITE_EXPIRES_HOURS_MIN,
} from '../config/invite'
import { MEMBER_COLOURS } from '../domain/colour'

export const CreateInviteRequestSchema = z.strictObject({
  expiresInHours: z
    .number()
    .int()
    .min(INVITE_EXPIRES_HOURS_MIN)
    .max(INVITE_EXPIRES_HOURS_MAX)
    .default(INVITE_EXPIRES_HOURS_DEFAULT),
})

export const InviteResponseSchema = z.object({
  inviteId: z.string(),
  url: z.string(),
  expiresAt: z.string(),
})

export const InvitePreviewResponseSchema = z.object({
  kind: z.enum(['member', 'found']),
  householdName: z.string().nullable(),
  status: z.enum(['open', 'claimed', 'used', 'revoked', 'expired']),
  expiresAt: z.string(),
})

export const JoinInviteRequestSchema = z.strictObject({ username: z.string() })

export const JoinInviteResponseSchema = z.object({ temporaryPassword: z.string() })

export const AcceptInviteRequestSchema = z.strictObject({
  profile: z.strictObject({
    displayName: z.string().trim().min(1).max(40),
    colour: z.enum(MEMBER_COLOURS),
  }),
})

export type CreateInviteRequest = z.infer<typeof CreateInviteRequestSchema>
export type InviteResponse = z.infer<typeof InviteResponseSchema>
export type InvitePreviewResponse = z.infer<typeof InvitePreviewResponseSchema>
export type JoinInviteRequest = z.infer<typeof JoinInviteRequestSchema>
export type JoinInviteResponse = z.infer<typeof JoinInviteResponseSchema>
export type AcceptInviteRequest = z.infer<typeof AcceptInviteRequestSchema>
