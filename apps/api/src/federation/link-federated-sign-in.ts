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
}

export interface LinkDependencies {
  directory: FederatedDirectory
}

const refuse = (message: string): FederatedRefusal => new FederatedRefusal(message)

export async function linkFederatedSignIn(
  deps: LinkDependencies,
  signIn: FederatedSignIn,
): Promise<{ sub: string }> {
  const { provider, subject, email, emailVerified } = signIn
  if (!ALLOWED_PROVIDERS.includes(provider)) throw refuse(INVITE_REQUIRED_MESSAGE)
  if (email === null || !emailVerified) throw refuse(VERIFIED_EMAIL_REQUIRED_MESSAGE)
  const matches = (await deps.directory.findLoginsByEmail(email)).filter(
    (login) => login.emailVerified,
  )
  const [match] = matches
  if (matches.length !== 1 || match === undefined) throw refuse(INVITE_REQUIRED_MESSAGE)
  await deps.directory.linkProvider({ username: match.username, provider, subject })
  return { sub: match.sub }
}
