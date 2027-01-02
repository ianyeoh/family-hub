import { describe, expect, it } from 'vitest'
import {
  AcceptInviteRequestSchema,
  CreateInviteRequestSchema,
  JoinInviteRequestSchema,
} from './invites'

describe('invite request schemas', () => {
  it('defaults expiresInHours to 72 and bounds it to 1..168', () => {
    expect(CreateInviteRequestSchema.parse({}).expiresInHours).toBe(72)
    expect(CreateInviteRequestSchema.safeParse({ expiresInHours: 0 }).success).toBe(false)
    expect(CreateInviteRequestSchema.safeParse({ expiresInHours: 169 }).success).toBe(false)
    expect(CreateInviteRequestSchema.safeParse({ expiresInHours: 1 }).success).toBe(true)
    expect(CreateInviteRequestSchema.safeParse({ expiresInHours: 168 }).success).toBe(true)
  })

  it('refuses unknown keys', () => {
    expect(CreateInviteRequestSchema.safeParse({ extra: 1 }).success).toBe(false)
    expect(JoinInviteRequestSchema.safeParse({ username: 'abc', extra: 1 }).success).toBe(false)
  })

  it('requires a profile with a name and a known colour', () => {
    const valid = { profile: { displayName: 'Sam', colour: '#2967bd' } }
    expect(AcceptInviteRequestSchema.safeParse(valid).success).toBe(true)
    expect(
      AcceptInviteRequestSchema.safeParse({ profile: { displayName: ' ', colour: '#2967bd' } })
        .success,
    ).toBe(false)
    expect(
      AcceptInviteRequestSchema.safeParse({ profile: { displayName: 'Sam', colour: '#000000' } })
        .success,
    ).toBe(false)
    expect(AcceptInviteRequestSchema.safeParse({}).success).toBe(false)
  })
})
