import { describe, expect, it } from 'vitest'
import {
  buildClaim,
  FUTURE,
  PAST,
  runCleanup,
  setup,
  YOUNG_CLAIM,
} from '../testing/fake-cleanup-store'

describe('deleteUnfinishedInviteUsers cases', () => {
  it('deletes the login of a claimed invite that expired and removes the keys', async () => {
    const world = setup({ expiresAt: PAST })

    await runCleanup(world)

    expect(world.identity.users.has('claimant.one')).toBe(false)
    expect(world.store.calls).toContain('clearKeys')
    expect(world.logs).toEqual([
      expect.objectContaining({ inviteId: world.invite.id, result: 'deleted' }),
    ])
  })

  it('deletes the login of a revoked invite and removes the keys', async () => {
    const world = setup({ status: 'revoked' })

    await runCleanup(world)

    expect(world.identity.users.has('claimant.one')).toBe(false)
    expect(world.store.calls).toContain('clearKeys')
  })

  it('releases a claimPending claim older than 5 minutes after deleting the login', async () => {
    const world = setup({ claimPending: true, claimantSub: null })

    await runCleanup(world)

    expect(world.identity.calls.at(-1)).toBe('delete')
    expect(world.store.invites.get(world.invite.id)?.status).toBe('open')
    expect(world.logs).toEqual([expect.objectContaining({ result: 'released' })])
  })

  it('leaves a claimed unexpired invite without claimPending', async () => {
    const world = setup()

    await runCleanup(world)

    expect(world.identity.users.has('claimant.one')).toBe(true)
    expect(world.store.calls).not.toContain('clearKeys')
    expect(world.store.calls).not.toContain('release')
    expect(world.logs).toEqual([expect.objectContaining({ result: 'skipped' })])
  })

  it('leaves a claim younger than 5 minutes', async () => {
    const world = setup({ claimedAt: YOUNG_CLAIM, claimPending: true, expiresAt: PAST })

    await runCleanup(world)

    expect(world.identity.users.has('claimant.one')).toBe(true)
    expect(world.identity.calls).toEqual([])
    expect(world.logs).toEqual([])
  })

  it('treats a missing login as deleted', async () => {
    const world = setup({ status: 'revoked' })
    world.identity.users.clear()

    await runCleanup(world)

    expect(world.identity.calls).not.toContain('delete')
    expect(world.store.calls).toContain('clearKeys')
    expect(world.logs).toEqual([expect.objectContaining({ result: 'deleted' })])
  })

  it('releases a claimPending claim whose login is missing', async () => {
    const world = setup({ claimPending: true, claimantSub: null })
    world.identity.users.clear()

    await runCleanup(world)

    expect(world.store.invites.get(world.invite.id)?.status).toBe('open')
  })

  it('cleans a claim of a found invite through the found partition', async () => {
    const world = setup({ kind: 'found', householdId: null, status: 'revoked' })

    await runCleanup(world)

    expect(world.store.calls).toContain('listClaims:found')
    expect(world.identity.users.has('claimant.one')).toBe(false)
  })

  it('reads the households through listHouseholdIds and CLEANUP#found', async () => {
    const world = setup({ status: 'revoked' })

    await runCleanup(world)

    expect(world.store.calls.filter((call) => call.startsWith('list'))).toEqual([
      'listHouseholdIds',
      'listClaims:household',
      'listClaims:found',
    ])
  })

  it('makes a username usable again after its user is deleted', async () => {
    const world = setup({ status: 'revoked' })

    await runCleanup(world)

    await expect(
      world.identity.createUser({ username: 'claimant.one', password: 'p', inviteRef: 'x' }),
    ).resolves.toBeTypeOf('string')
  })

  it('leaves an open invite and a used invite alone', async () => {
    const world = setup({ status: 'used', expiresAt: FUTURE })
    const other = buildClaim({ status: 'open', claimedAt: PAST })
    world.store.invites.set(other.id, other)

    await runCleanup(world)

    expect(world.identity.users.has('claimant.one')).toBe(true)
  })
})
