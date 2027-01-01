import {
  INVITE_EXPIRES_HOURS_DEFAULT,
  INVITE_EXPIRES_HOURS_MAX,
  INVITE_EXPIRES_HOURS_MIN,
  createIdGenerator,
  toInviteId,
  type Invite,
} from '@family-hub/core'
import { hashInviteToken, newInviteToken } from './invite-secrets'

const MILLISECONDS_PER_HOUR = 3_600_000
const RANDOM_RANGE = 2 ** 32

function randomUnit(): number {
  return (crypto.getRandomValues(new Uint32Array(1))[0] ?? 0) / RANDOM_RANGE
}

export function parseHours(value: string | undefined): number {
  if (value === undefined) return INVITE_EXPIRES_HOURS_DEFAULT
  const hours = Number(value)
  const valid =
    Number.isInteger(hours) &&
    hours >= INVITE_EXPIRES_HOURS_MIN &&
    hours <= INVITE_EXPIRES_HOURS_MAX
  if (!valid) {
    throw new Error(
      `--hours must be a whole number from ${String(INVITE_EXPIRES_HOURS_MIN)} to ${String(INVITE_EXPIRES_HOURS_MAX)}`,
    )
  }
  return hours
}

export function createFoundingInvite(
  now: string,
  hours: number,
): { token: string; invite: Invite } {
  const token = newInviteToken()
  const expiresAt = new Date(Date.parse(now) + hours * MILLISECONDS_PER_HOUR).toISOString()
  return {
    token,
    invite: {
      id: toInviteId(createIdGenerator({ now: () => now }, randomUnit).newId('inv')),
      kind: 'found',
      householdId: null,
      tokenHash: hashInviteToken(token),
      status: 'open',
      expiresAt,
      createdBy: null,
      createdAt: now,
      claimedUsername: null,
      claimantSub: null,
      claimPending: false,
      claimedAt: null,
      usedBy: null,
    },
  }
}
