import { describe, expect, it } from 'vitest'
import { CLEANUP_NOW, PAST, runCleanup, setup } from '../testing/fake-cleanup-store'

function results(world: ReturnType<typeof setup>): unknown[] {
  return world.logs.map((entry) => entry['result'])
}

describe('deleteUnfinishedInviteUsers guards', () => {
  it('never deletes a login whose custom:inviteId does not match', async () => {
    const world = setup({ status: 'revoked' })
    const user = world.identity.users.get('claimant.one')
    if (user !== undefined) user.inviteRef = 'other/ref'

    await runCleanup(world)

    expect(world.identity.users.has('claimant.one')).toBe(true)
    expect(world.identity.calls).not.toContain('delete')
    expect(results(world)).toEqual(['skipped'])
  })

  it('never deletes a login whose custom:inviteId is absent', async () => {
    const world = setup({ status: 'revoked' })
    const user = world.identity.users.get('claimant.one')
    if (user !== undefined) user.inviteRef = null

    await runCleanup(world)

    expect(world.identity.calls).not.toContain('delete')
    expect(results(world)).toEqual(['skipped'])
  })

  it('never deletes a login whose sub does not match claimantSub', async () => {
    const world = setup({ status: 'revoked', claimantSub: 'sub-other' })
    const user = world.identity.users.get('claimant.one')
    if (user !== undefined) user.sub = 'sub-real'

    await runCleanup(world)

    expect(world.identity.calls).not.toContain('delete')
    expect(results(world)).toEqual(['skipped'])
  })

  it('removes only the keys when the login has a household', async () => {
    const world = setup({ status: 'revoked' })
    world.store.households.add('sub-claimant')

    await runCleanup(world)

    expect(world.identity.users.has('claimant.one')).toBe(true)
    expect(world.identity.calls).not.toContain('delete')
    expect(world.store.calls).toContain('clearKeys')
    expect(results(world)).toEqual(['skipped'])
  })

  it('deletes nothing when the household check fails', async () => {
    const world = setup({ status: 'revoked' })
    world.store.hasHousehold = (): Promise<boolean> => Promise.reject(new Error('read failed'))

    await runCleanup(world)

    expect(world.identity.users.has('claimant.one')).toBe(true)
    expect(results(world)).toEqual(['failed'])
  })

  it('re-reads the invite by key before AdminDeleteUser and stops when it changed', async () => {
    const world = setup({ status: 'revoked' })
    world.store.changeOnReread({ status: 'used' })

    await runCleanup(world)

    expect(world.identity.users.has('claimant.one')).toBe(true)
    expect(world.identity.calls).not.toContain('delete')
    expect(results(world)).toEqual(['skipped'])
  })

  it('stops when the invite was claimed again after it was listed', async () => {
    const world = setup({ status: 'revoked' })
    world.store.changeOnReread({ claimedAt: CLEANUP_NOW })

    await runCleanup(world)

    expect(world.identity.calls).not.toContain('delete')
  })

  it('stops when the invite is gone on the re-read', async () => {
    const world = setup({ status: 'revoked' })
    world.store.changeOnReread(null)

    await runCleanup(world)

    expect(world.identity.calls).not.toContain('delete')
  })

  it('reads the invite after the login and before the delete', async () => {
    const world = setup({ status: 'revoked' })
    const order: string[] = []
    const reread = world.store.reread.bind(world.store)
    world.store.reread = (invite): ReturnType<typeof reread> => {
      order.push(`reread after ${world.identity.calls.join(',')}`)
      return reread(invite)
    }

    await runCleanup(world)

    expect(order).toEqual(['reread after get'])
    expect(world.identity.calls).toEqual(['get', 'delete'])
  })

  it('does not release a claim that was revoked after it was read', async () => {
    const world = setup({ claimPending: true, claimantSub: null })
    world.store.changeOnReread({ status: 'revoked' })

    await runCleanup(world)

    expect(world.store.invites.get(world.invite.id)?.status).toBe('revoked')
    expect(world.store.calls).not.toContain('release')
    expect(world.store.calls).toContain('clearKeys')
  })

  it('does not release a claim whose expiry passed between the list and the re-read', async () => {
    const world = setup({ claimPending: true, claimantSub: null })
    world.store.changeOnReread({ expiresAt: PAST })

    await runCleanup(world)

    expect(world.store.calls).toContain('clearKeys')
    expect(world.store.calls).not.toContain('release')
  })
})
