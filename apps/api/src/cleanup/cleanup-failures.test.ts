import { describe, expect, it } from 'vitest'
import { buildClaim, runCleanup, setup } from '../testing/fake-cleanup-store'

function results(world: ReturnType<typeof setup>): unknown[] {
  return world.logs.map((entry) => entry['result'])
}

describe('deleteUnfinishedInviteUsers failures', () => {
  it('keeps the keys when the login delete fails', async () => {
    const world = setup({ status: 'revoked' })
    world.identity.failNext.delete = true

    await runCleanup(world)

    expect(world.store.calls).not.toContain('clearKeys')
    expect(results(world)).toEqual(['failed'])
  })

  it('deletes nothing when the login lookup fails', async () => {
    const world = setup({ status: 'revoked' })
    world.identity.failNext.get = true

    await runCleanup(world)

    expect(world.identity.calls).toEqual(['get'])
    expect(world.store.calls).not.toContain('clearKeys')
    expect(results(world)).toEqual(['failed'])
  })

  it('deletes nothing when the re-read fails', async () => {
    const world = setup({ status: 'revoked' })
    world.store.failNext.reread = true

    await runCleanup(world)

    expect(world.identity.calls).not.toContain('delete')
    expect(results(world)).toEqual(['failed'])
  })

  it('continues with the next claim after a Cognito failure', async () => {
    const world = setup({ status: 'revoked' })
    const second = buildClaim({ status: 'revoked', claimedUsername: 'claimant.two' })
    world.store.invites.set(second.id, second)
    world.identity.users.set('claimant.two', {
      sub: 'sub-claimant',
      inviteRef: `${second.householdId ?? ''}/${second.id}`,
      password: 'x',
      permanent: true,
    })
    const get = world.identity.getUser.bind(world.identity)
    world.identity.getUser = (): ReturnType<typeof get> => {
      world.identity.getUser = get
      return Promise.reject(new Error('get failed'))
    }

    await runCleanup(world)

    expect(results(world).sort()).toEqual(['deleted', 'failed'])
  })

  it('logs a failed key removal as failed and keeps going', async () => {
    const world = setup({ status: 'revoked' })
    world.store.failNext.clear = true

    await runCleanup(world)

    expect(results(world)).toEqual(['failed'])
  })

  it('logs a failed listing and still lists the found partition', async () => {
    const world = setup({ status: 'revoked' })
    world.store.failNext.list = true

    await runCleanup(world)

    expect(world.store.calls).toContain('listClaims:found')
    expect(results(world)).toEqual(['failed', 'failed'])
  })

  it('writes no username or token to the log', async () => {
    const world = setup({ status: 'revoked', tokenHash: 'c'.repeat(64) })

    await runCleanup(world)

    const text = JSON.stringify(world.logs)
    expect(text).not.toContain('claimant.one')
    expect(text).not.toContain('c'.repeat(64))
    expect(world.logs).toHaveLength(1)
  })

  it('writes no username to the log of a failure', async () => {
    const world = setup({ status: 'revoked' })
    world.identity.failNext.delete = true

    await runCleanup(world)

    expect(JSON.stringify(world.logs)).not.toContain('claimant.one')
  })

  it('returns the counts of each result', async () => {
    const world = setup({ status: 'revoked' })

    const summary = await runCleanup(world)

    expect(summary).toEqual({ deleted: 1, released: 0, skipped: 0, failed: 0 })
  })
})
