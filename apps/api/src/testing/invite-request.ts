import { toHouseholdId, toInviteId, toMemberId, type Invite } from '@family-hub/core'
import { createInvite, type DbContext } from '@family-hub/db'
import { hashInviteToken, newInviteToken } from '../invites/invite-secrets'
import { newId } from './new-id'
import { CLIENT_ID, type createTestApp } from './test-app'

type TestApp = ReturnType<typeof createTestApp>['app']

export const NOW = '2026-01-01T00:00:00.000Z'
export const FUTURE = '2026-01-04T00:00:00.000Z'

export function send(
  app: TestApp,
  method: string,
  path: string,
  options: { token?: string | undefined; body?: unknown } = {},
): Promise<Response> | Response {
  const headers: Record<string, string> = { 'X-Client-Id': CLIENT_ID }
  if (options.token !== undefined) headers['Authorization'] = `Bearer ${options.token}`
  const init: RequestInit = { method, headers }
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json'
    init.body = JSON.stringify(options.body)
  }
  return app.request(path, init)
}

export async function seedOpenInvite(
  db: DbContext,
  householdId: string,
  memberId: string,
  overrides: Partial<Invite> = {},
): Promise<{ token: string; invite: Invite }> {
  const token = newInviteToken()
  const invite: Invite = {
    id: toInviteId(newId('inv')),
    kind: 'member',
    householdId: toHouseholdId(householdId),
    tokenHash: hashInviteToken(token),
    status: 'open',
    expiresAt: FUTURE,
    createdBy: toMemberId(memberId),
    createdAt: NOW,
    claimedUsername: null,
    claimantSub: null,
    claimPending: false,
    claimedAt: null,
    usedBy: null,
    ...overrides,
  }
  await createInvite(db, householdId, { invite, now: NOW })
  return { token, invite }
}
