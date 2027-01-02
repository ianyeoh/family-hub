import { describe, expect, it } from 'vitest'
import { CreateHouseholdRequestSchema } from './household'

const valid = {
  name: 'Smith home',
  homeTz: 'Australia/Sydney',
  profile: { displayName: 'Ana', colour: '#2967bd' },
}

function failure(body: unknown): { code: string; path: string }[] {
  const result = CreateHouseholdRequestSchema.safeParse(body)
  return result.success
    ? []
    : result.error.issues.map((issue) => ({
        code: issue.code === 'custom' ? issue.message : issue.code,
        path: issue.path.join('.'),
      }))
}

describe('CreateHouseholdRequestSchema', () => {
  it('accepts a valid request', () => {
    expect(CreateHouseholdRequestSchema.safeParse(valid).success).toBe(true)
  })

  it('rejects a name over 40 characters', () => {
    expect(failure({ ...valid, name: 'x'.repeat(41) })).toHaveLength(1)
  })

  it('rejects an empty name after trimming', () => {
    expect(failure({ ...valid, name: '   ' })).toHaveLength(1)
  })

  it('rejects a display name over 30 characters', () => {
    const profile = { ...valid.profile, displayName: 'x'.repeat(31) }
    expect(failure({ ...valid, profile })).toHaveLength(1)
  })

  it('rejects an unknown time zone', () => {
    expect(failure({ ...valid, homeTz: 'Mars/Base' })).toHaveLength(1)
  })

  it('accepts UTC', () => {
    expect(CreateHouseholdRequestSchema.safeParse({ ...valid, homeTz: 'UTC' }).success).toBe(true)
  })

  it('rejects an uppercase hex colour', () => {
    const profile = { ...valid.profile, colour: '#2967BD' }
    expect(failure({ ...valid, profile })).toEqual([
      { code: 'invalid_format', path: 'profile.colour' },
    ])
  })

  it('rejects a colour under 3:1 with low_contrast', () => {
    const profile = { ...valid.profile, colour: '#f2d94e' }
    expect(failure({ ...valid, profile })).toEqual([
      { code: 'low_contrast', path: 'profile.colour' },
    ])
  })

  it('rejects unknown keys', () => {
    expect(failure({ ...valid, extra: 1 })).toHaveLength(1)
  })
})
