import { describe, expect, it } from 'vitest'
import { ErrorResponseSchema } from './error-response'
import { HealthResponseSchema } from './health'
import { SessionResponseSchema } from './session'

describe('api schemas', () => {
  it('parses the contract error body', () => {
    const body = {
      error: {
        code: 'VALIDATION_FAILED',
        message: 'bad',
        requestId: 'r',
        details: [{ path: 'a', issue: 'b' }],
      },
    }

    expect(ErrorResponseSchema.parse(body)).toEqual(body)
    expect(
      ErrorResponseSchema.safeParse({ error: { code: 'NOPE', message: '', requestId: '' } })
        .success,
    ).toBe(false)
  })

  it('parses the health body', () => {
    expect(HealthResponseSchema.parse({ status: 'ok', stage: 'dev' })).toEqual({
      status: 'ok',
      stage: 'dev',
    })
    expect(HealthResponseSchema.safeParse({ status: 'ok', stage: 'x' }).success).toBe(false)
  })

  it('parses a session with no household', () => {
    const session = { userId: 'u', householdId: null, memberId: null, role: null, permissions: [] }

    expect(SessionResponseSchema.parse(session)).toEqual(session)
    expect(SessionResponseSchema.safeParse({ ...session, householdId: 'nope' }).success).toBe(false)
  })
})
