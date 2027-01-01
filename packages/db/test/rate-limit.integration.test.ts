import { describe, expect, it } from 'vitest'
import { AppError } from '@family-hub/core'
import { enforceRateLimit } from '../src/index'
import { createTestTable } from './create-test-table'
import { newHouseholdId, newMemberId } from './test-ids'

const ctx = await createTestTable()
const NOW = '2026-01-01T12:30:15.000Z'

describe('enforceRateLimit', () => {
  it('allows the limit and refuses the next update in the same minute', async () => {
    const householdId = newHouseholdId()
    const principalId = newMemberId()
    for (let count = 0; count < 3; count += 1) {
      await enforceRateLimit(ctx, householdId, { principalId, now: NOW, limit: 3 })
    }

    const failure = await enforceRateLimit(ctx, householdId, {
      principalId,
      now: NOW,
      limit: 3,
    }).catch((error: unknown) => error)

    expect(failure).toBeInstanceOf(AppError)
    expect(failure).toMatchObject({ code: 'RATE_LIMITED' })
  })

  it('starts a new count in the next minute', async () => {
    const householdId = newHouseholdId()
    const principalId = newMemberId()
    await enforceRateLimit(ctx, householdId, { principalId, now: NOW, limit: 1 })

    await expect(
      enforceRateLimit(ctx, householdId, {
        principalId,
        now: '2026-01-01T12:31:00.000Z',
        limit: 1,
      }),
    ).resolves.toBeUndefined()
  })

  it('counts each principal on its own', async () => {
    const householdId = newHouseholdId()
    await enforceRateLimit(ctx, householdId, { principalId: newMemberId(), now: NOW, limit: 1 })

    await expect(
      enforceRateLimit(ctx, householdId, { principalId: newMemberId(), now: NOW, limit: 1 }),
    ).resolves.toBeUndefined()
  })
})
