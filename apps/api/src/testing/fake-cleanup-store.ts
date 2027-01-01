import {
  inviteRef,
  toHouseholdId,
  toInviteId,
  type Invite,
  type InviteKind,
} from '@family-hub/core'
import { deleteUnfinishedInviteUsers } from '../cleanup/delete-unfinished-invite-users'
import type { CleanupStore } from '../cleanup/cleanup-store'
import { createFakeIdentityProvider } from './fake-identity-provider'
import { newId } from './new-id'

export const CLEANUP_NOW = '2026-01-02T12:00:00.000Z'
export const OLD_CLAIM = '2026-01-02T11:00:00.000Z'
export const YOUNG_CLAIM = '2026-01-02T11:58:00.000Z'
export const PAST = '2026-01-02T10:00:00.000Z'
export const FUTURE = '2026-01-09T10:00:00.000Z'

export function buildClaim(overrides: Partial<Invite> = {}): Invite {
  const kind: InviteKind = overrides.kind ?? 'member'
  return {
    id: toInviteId(newId('inv')),
    kind,
    householdId: kind === 'found' ? null : toHouseholdId(newId('hh')),
    tokenHash: 'a'.repeat(64),
    status: 'claimed',
    expiresAt: FUTURE,
    createdBy: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    claimedUsername: 'claimant.one',
    claimantSub: 'sub-claimant',
    claimPending: false,
    claimedAt: OLD_CLAIM,
    usedBy: null,
    ...overrides,
  }
}

export interface FakeCleanupStore extends CleanupStore {
  invites: Map<string, Invite>
  households: Set<string>
  calls: string[]
  failNext: { list?: boolean; reread?: boolean; clear?: boolean; release?: boolean }
  changeOnReread(change: Partial<Invite> | null): void
}

export function createFakeCleanupStore(): FakeCleanupStore {
  const invites = new Map<string, Invite>()
  const households = new Set<string>()
  const calls: string[] = []
  let pending: Partial<Invite> | null = null
  let armed = false
  const store: FakeCleanupStore = {
    invites,
    households,
    calls,
    failNext: {},
    changeOnReread(change) {
      pending = change
      armed = true
    },
    listHouseholdIds() {
      calls.push('listHouseholdIds')
      return Promise.resolve([
        ...new Set([...invites.values()].flatMap((item) => item.householdId ?? [])),
      ])
    },
    listClaims(scope) {
      calls.push(`listClaims:${scope === 'found' ? 'found' : 'household'}`)
      if (store.failNext.list === true) return Promise.reject(new Error('list failed'))
      return Promise.resolve(
        [...invites.values()].filter(
          (item) => item.claimedAt !== null && (item.householdId ?? 'found') === scope,
        ),
      )
    },
    reread(invite) {
      calls.push('reread')
      if (store.failNext.reread === true) return Promise.reject(new Error('reread failed'))
      if (armed) {
        const stored = invites.get(invite.id)
        if (pending === null) invites.delete(invite.id)
        else if (stored !== undefined) invites.set(invite.id, { ...stored, ...pending })
      }
      return Promise.resolve(invites.get(invite.id) ?? null)
    },
    hasHousehold(sub) {
      calls.push('hasHousehold')
      return Promise.resolve(households.has(sub))
    },
    clearKeys(invite, status, claimedAt) {
      calls.push('clearKeys')
      if (store.failNext.clear === true) return Promise.reject(new Error('clear failed'))
      const stored = invites.get(invite.id)
      return Promise.resolve(stored?.status === status && stored.claimedAt === claimedAt)
    },
    release(invite, claimedAt) {
      calls.push('release')
      if (store.failNext.release === true) return Promise.reject(new Error('release failed'))
      const stored = invites.get(invite.id)
      const held = stored?.status === 'claimed' && stored.claimPending
      if (stored === undefined || !held || stored.claimedAt !== claimedAt) {
        return Promise.resolve(false)
      }
      invites.set(invite.id, { ...stored, status: 'open', claimedAt: null, claimedUsername: null })
      return Promise.resolve(true)
    },
  }
  return store
}

export function setup(overrides: Partial<Invite> = {}): {
  store: FakeCleanupStore
  identity: ReturnType<typeof createFakeIdentityProvider>
  invite: Invite
  logs: Record<string, unknown>[]
} {
  const store = createFakeCleanupStore()
  const identity = createFakeIdentityProvider()
  const invite = buildClaim(overrides)
  store.invites.set(invite.id, invite)
  if (invite.claimedUsername !== null) {
    identity.users.set(invite.claimedUsername, {
      sub: invite.claimantSub ?? 'sub-claimant',
      inviteRef: inviteRef(invite),
      password: 'x',
      permanent: true,
    })
  }
  return { store, identity, invite, logs: [] }
}

export function runCleanup(
  world: ReturnType<typeof setup>,
): ReturnType<typeof deleteUnfinishedInviteUsers> {
  return deleteUnfinishedInviteUsers(
    {
      store: world.store,
      identity: world.identity,
      writeLog: (entry) => world.logs.push({ ...entry }),
    },
    CLEANUP_NOW,
  )
}
