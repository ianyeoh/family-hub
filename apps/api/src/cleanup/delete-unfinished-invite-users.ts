import { inviteRef, isInviteExpired, type Invite, type IsoInstant } from '@family-hub/core'
import type { IdentityProvider, IdentityUser } from '../invites/identity-provider'
import { FOUND_SCOPE, type CleanupStore } from './cleanup-store'

const MIN_CLAIM_AGE_MS = 5 * 60 * 1000

export type CleanupResult = 'deleted' | 'released' | 'skipped' | 'failed'
export type CleanupSummary = Record<CleanupResult, number>

export interface CleanupLogEntry {
  level: 'info' | 'error'
  code: 'INVITE_CLEANUP'
  inviteId: string | null
  result: CleanupResult
  errorClass: string | null
}

export interface CleanupDeps {
  store: CleanupStore
  identity: IdentityProvider
  writeLog: (entry: CleanupLogEntry) => void
}

type Action = 'clear' | 'release' | 'leave'

function decide(invite: Invite, now: IsoInstant): Action {
  const claimed = invite.status === 'claimed'
  if (invite.status === 'revoked' || (claimed && isInviteExpired(invite.expiresAt, now))) {
    return 'clear'
  }
  return claimed && invite.claimPending ? 'release' : 'leave'
}

function ownsLogin(user: IdentityUser, invite: Invite): boolean {
  return (
    user.inviteRef === inviteRef(invite) &&
    (invite.claimantSub === null || user.sub === invite.claimantSub)
  )
}

function isDue(invite: Invite, now: IsoInstant): invite is Invite & { claimedAt: string } {
  return (
    invite.claimedAt !== null && Date.parse(now) - Date.parse(invite.claimedAt) >= MIN_CLAIM_AGE_MS
  )
}

async function finish(
  store: CleanupStore,
  invite: Invite,
  action: 'clear' | 'release',
  household: boolean,
): Promise<CleanupResult> {
  const claimedAt = invite.claimedAt ?? ''
  if (action === 'release' && !household) {
    return (await store.release(invite, claimedAt)) ? 'released' : 'deleted'
  }
  await store.clearKeys(invite, invite.status === 'revoked' ? 'revoked' : 'claimed', claimedAt)
  return household ? 'skipped' : 'deleted'
}

async function processClaim(
  deps: CleanupDeps,
  listed: Invite,
  now: IsoInstant,
): Promise<CleanupResult | null> {
  if (!isDue(listed, now)) return null
  const { store, identity } = deps
  const username = listed.claimedUsername
  const user = username === null ? null : await identity.getUser(username)
  const household = user !== null && (await store.hasHousehold(user.sub))
  const fresh = await store.reread(listed)
  if (fresh?.claimedAt !== listed.claimedAt || fresh.claimedUsername !== username) return 'skipped'
  const action = decide(fresh, now)
  if (action === 'leave') return 'skipped'
  if (user !== null) {
    if (!ownsLogin(user, fresh)) return 'skipped'
    if (!household && username !== null) await identity.deleteUser(username)
  }
  return finish(store, fresh, action, household)
}

function errorClassOf(cause: unknown): string {
  return cause instanceof Error ? cause.constructor.name : typeof cause
}

function emptySummary(): CleanupSummary {
  return { deleted: 0, released: 0, skipped: 0, failed: 0 }
}

export async function deleteUnfinishedInviteUsers(
  deps: CleanupDeps,
  now: IsoInstant,
): Promise<CleanupSummary> {
  const summary = emptySummary()
  const record = (inviteId: string | null, result: CleanupResult, cause?: unknown): void => {
    summary[result] += 1
    deps.writeLog({
      level: result === 'failed' ? 'error' : 'info',
      code: 'INVITE_CLEANUP',
      inviteId,
      result,
      errorClass: cause === undefined ? null : errorClassOf(cause),
    })
  }
  const households = await deps.store.listHouseholdIds().catch((cause: unknown) => {
    record(null, 'failed', cause)
    return []
  })
  for (const scope of [...households, FOUND_SCOPE]) {
    const claims = await deps.store.listClaims(scope).catch((cause: unknown) => {
      record(null, 'failed', cause)
      return []
    })
    for (const claim of claims) {
      let failure: unknown
      const result = await processClaim(deps, claim, now).catch((cause: unknown): CleanupResult => {
        failure = cause
        return 'failed'
      })
      if (result !== null) record(claim.id, result, failure)
    }
  }
  return summary
}
