import {
  FederatedRefusal,
  INVITE_REQUIRED_MESSAGE,
  type FederatedSignIn,
} from './link-federated-sign-in'

const EXTERNAL_SOURCE = 'PreSignUp_ExternalProvider'
const FAILURE_MESSAGE = 'Sign-in failed. Try again.'

export interface PreSignUpEvent {
  triggerSource: string
  userPoolId: string
  userName: string
  request: {
    userAttributes: Record<string, string | undefined>
    clientMetadata?: Record<string, string | undefined>
  }
  response: { autoConfirmUser: boolean; autoVerifyEmail: boolean; autoVerifyPhone: boolean }
}

export interface PreSignUpLogEntry {
  level: 'info' | 'error'
  code: 'FEDERATED_LINK'
  result: 'linked' | 'refused' | 'failed'
}

export interface PreSignUpDependencies {
  link: (signIn: FederatedSignIn, userPoolId: string) => Promise<{ sub: string }>
  writeLog: (entry: PreSignUpLogEntry) => void
}

function signInOf(event: PreSignUpEvent): FederatedSignIn {
  const separator = event.userName.indexOf('_')
  if (separator < 1) throw new FederatedRefusal(INVITE_REQUIRED_MESSAGE)
  const { userAttributes, clientMetadata } = event.request
  const email = userAttributes['email']
  return {
    provider: event.userName.slice(0, separator),
    subject: event.userName.slice(separator + 1),
    email: email === undefined || email === '' ? null : email.toLowerCase(),
    emailVerified: userAttributes['email_verified'] === 'true',
    inviteToken: clientMetadata?.['inviteToken'] ?? null,
  }
}

export function createPreSignUpHandler(
  deps: PreSignUpDependencies,
): (event: PreSignUpEvent) => Promise<PreSignUpEvent> {
  return async (event) => {
    if (event.triggerSource !== EXTERNAL_SOURCE) return event
    try {
      await deps.link(signInOf(event), event.userPoolId)
    } catch (error) {
      const refused = error instanceof FederatedRefusal
      deps.writeLog({
        level: refused ? 'info' : 'error',
        code: 'FEDERATED_LINK',
        result: refused ? 'refused' : 'failed',
      })
      throw new Error(refused ? error.message : FAILURE_MESSAGE, { cause: error })
    }
    deps.writeLog({ level: 'info', code: 'FEDERATED_LINK', result: 'linked' })
    return event
  }
}
