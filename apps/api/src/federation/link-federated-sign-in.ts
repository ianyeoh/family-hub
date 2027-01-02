import { AppError, getInviteStatus, type Clock } from '@family-hub/core'
import type { DbContext } from '@family-hub/db'
import { loadInvite } from '../invites/load-invite'
import type { FederatedDirectory } from './federated-directory'

export const INVITE_REQUIRED_MESSAGE = 'Ask an admin to invite you.'
export const VERIFIED_EMAIL_REQUIRED_MESSAGE = 'Add a verified email to your login first.'

const ALLOWED_PROVIDERS: readonly string[] = ['Google']

export class FederatedRefusal extends Error {}

export interface FederatedSignIn {
  provider: string
  subject: string
  email: string | null
  emailVerified: boolean
  inviteToken: string | null
}

export interface LinkDependencies {
  directory: FederatedDirectory
  dbContext: DbContext
  clock: Clock
}

const refuse = (message: string): FederatedRefusal => new FederatedRefusal(message)

async function joinedLogin(
  deps: LinkDependencies,
  token: string,
): Promise<{ username: string; sub: string } | null> {
  const invite = await loadInvite(deps.dbContext, token).catch((error: unknown) => {
    if (error instanceof AppError) return null
    throw error
  })
  if (invite === null || invite.claimPending) return null
  const { claimedUsername, claimantSub } = invite
  const joined = getInviteStatus(invite, deps.clock.now()) === 'claimed'
  return joined && claimedUsername !== null && claimantSub !== null
    ? { username: claimedUsername, sub: claimantSub }
    : null
}

export async function linkFederatedSignIn(
  deps: LinkDependencies,
  signIn: FederatedSignIn,
): Promise<{ sub: string }> {
  const { provider, subject, email, emailVerified, inviteToken } = signIn
  if (!ALLOWED_PROVIDERS.includes(provider)) throw refuse(INVITE_REQUIRED_MESSAGE)
  if (email === null || !emailVerified) throw refuse(VERIFIED_EMAIL_REQUIRED_MESSAGE)
  const matches = (await deps.directory.findLoginsByEmail(email.toLowerCase())).filter(
    (login) => login.emailVerified,
  )
  const [match] = matches
  if (matches.length === 1 && match !== undefined) {
    await deps.directory.linkProvider({ username: match.username, provider, subject })
    return { sub: match.sub }
  }
  const joined =
    matches.length === 0 && inviteToken !== null ? await joinedLogin(deps, inviteToken) : null
  if (joined === null) throw refuse(INVITE_REQUIRED_MESSAGE)
  await deps.directory.linkProvider({ username: joined.username, provider, subject })
  return { sub: joined.sub }
}
