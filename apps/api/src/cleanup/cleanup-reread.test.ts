import { describe, expect, it } from 'vitest'
import { runCleanup, setup } from '../testing/fake-cleanup-store'

describe('deleteUnfinishedInviteUsers re-read and failure log', () => {
  it('never deletes a login when the invite claimedUsername changed on the re-read', async () => {
    const world = setup({ status: 'revoked' })
    world.store.changeOnReread({ claimedUsername: 'claimant.two' })

    await runCleanup(world)

    expect(world.identity.users.has('claimant.one')).toBe(true)
    expect(world.identity.calls).not.toContain('delete')
    expect(world.logs).toEqual([expect.objectContaining({ result: 'skipped' })])
  })

  it('logs the error class of a failed delete and no message', async () => {
    const world = setup({ status: 'revoked' })
    world.identity.failNext.delete = true

    await runCleanup(world)

    expect(world.logs).toEqual([
      expect.objectContaining({ result: 'failed', level: 'error', errorClass: 'Error' }),
    ])
    expect(JSON.stringify(world.logs)).not.toContain('delete failed')
  })

  it('logs the error class of a failed listing', async () => {
    const world = setup({ status: 'revoked' })
    world.store.listClaims = (): Promise<never> => Promise.reject(new RangeError('list failed'))

    await runCleanup(world)

    expect(world.logs).toEqual([
      expect.objectContaining({ inviteId: null, result: 'failed', errorClass: 'RangeError' }),
      expect.objectContaining({ inviteId: null, result: 'failed', errorClass: 'RangeError' }),
    ])
  })

  it('logs no error class for a result that is not a failure', async () => {
    const world = setup({ status: 'revoked' })

    await runCleanup(world)

    expect(world.logs).toEqual([expect.objectContaining({ result: 'deleted', errorClass: null })])
  })
})
