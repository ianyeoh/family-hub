import { describe, expect, it } from 'vitest'
import { createFakeFederatedDirectory } from '../testing/fake-federated-directory'
import { createPreSignUpHandler, type PreSignUpEvent } from './create-pre-sign-up-handler'
import {
  FederatedRefusal,
  INVITE_REQUIRED_MESSAGE,
  linkFederatedSignIn,
  type FederatedSignIn,
} from './link-federated-sign-in'

function event(overrides: Partial<PreSignUpEvent> = {}): PreSignUpEvent {
  return {
    triggerSource: 'PreSignUp_ExternalProvider',
    userPoolId: 'pool-1',
    userName: 'Google_1001',
    request: {
      userAttributes: { email: 'Maria@Example.com', email_verified: 'true' },
      clientMetadata: {},
    },
    response: { autoConfirmUser: false, autoVerifyEmail: false, autoVerifyPhone: false },
    ...overrides,
  }
}

function harness(result: { sub: string } | Error = { sub: 'sub-1' }): {
  handler: ReturnType<typeof createPreSignUpHandler>
  seen: FederatedSignIn[]
  pools: string[]
  logs: object[]
} {
  const seen: FederatedSignIn[] = []
  const pools: string[] = []
  const logs: object[] = []
  const handler = createPreSignUpHandler({
    link: (signIn, userPoolId) => {
      seen.push(signIn)
      pools.push(userPoolId)
      return result instanceof Error ? Promise.reject(result) : Promise.resolve(result)
    },
    writeLog: (entry) => logs.push(entry),
  })
  return { handler, seen, pools, logs }
}

describe('pre sign-up handler', () => {
  it.each(['PreSignUp_SignUp', 'PreSignUp_AdminCreateUser'])(
    'passes %s through untouched',
    async (triggerSource) => {
      const { handler, seen } = harness()
      const input = event({ triggerSource })

      const output = await handler(input)

      expect(output).toBe(input)
      expect(seen).toEqual([])
    },
  )

  it('passes the provider, subject, email as sent and verification to the linker', async () => {
    const { handler, seen } = harness()

    const output = await handler(event())

    expect(seen).toEqual([
      {
        provider: 'Google',
        subject: '1001',
        email: 'Maria@Example.com',
        emailVerified: true,
      },
    ])
    expect(output.response.autoConfirmUser).toBe(false)
  })

  it('links inside the pool named by the event', async () => {
    const { handler, pools } = harness()

    await handler(event())

    expect(pools).toEqual(['pool-1'])
  })

  it('treats a missing email and a non-true verification as unverified', async () => {
    const { handler, seen } = harness()
    const noEmail = event()
    noEmail.request = { userAttributes: {} }
    const unverified = event()
    unverified.request = { userAttributes: { email: 'a@b.co', email_verified: 'false' } }

    await handler(noEmail)
    await handler(unverified)

    expect(seen.map((signIn) => [signIn.email, signIn.emailVerified])).toEqual([
      [null, false],
      ['a@b.co', false],
    ])
  })

  it('refuses a user name without a provider prefix', async () => {
    const { handler, seen } = harness()

    await expect(handler(event({ userName: 'nounderscore' }))).rejects.toThrow(
      INVITE_REQUIRED_MESSAGE,
    )

    expect(seen).toEqual([])
  })

  it.each(['_1001', '_'])(
    'refuses the user name %s that has no provider before the underscore',
    async (userName) => {
      const { handler, seen } = harness()

      await expect(handler(event({ userName }))).rejects.toThrow(INVITE_REQUIRED_MESSAGE)

      expect(seen).toEqual([])
    },
  )

  it('throws the refusal message to Cognito and logs the code without the email', async () => {
    const { handler, logs } = harness(new FederatedRefusal(INVITE_REQUIRED_MESSAGE))

    await expect(handler(event())).rejects.toThrow('Ask an admin to invite you.')

    expect(JSON.stringify(logs)).not.toContain('example.com')
    expect(logs).toEqual([{ level: 'info', code: 'FEDERATED_LINK', result: 'refused' }])
  })

  it('hides the detail of an unexpected failure', async () => {
    const { handler, logs } = harness(new Error('secret detail'))

    await expect(handler(event())).rejects.toThrow('Sign-in failed. Try again.')

    expect(logs).toEqual([{ level: 'error', code: 'FEDERATED_LINK', result: 'failed' }])
  })

  it('logs a linked sign-in', async () => {
    const { handler, logs } = harness()

    await handler(event())

    expect(logs).toEqual([{ level: 'info', code: 'FEDERATED_LINK', result: 'linked' }])
  })
})

describe('FH-162 invite token on a federated sign-in', () => {
  it('refuses a sign-in that matches no login even when an invite token is sent', async () => {
    const directory = createFakeFederatedDirectory([
      {
        username: 'newcomer',
        sub: 'sub-n',
        email: 'other@example.com',
        emailVerified: true,
        links: [],
      },
    ])
    const handler = createPreSignUpHandler({
      link: (signIn) => linkFederatedSignIn({ directory }, signIn),
      writeLog: () => undefined,
    })
    const input = event()
    input.request.clientMetadata = { inviteToken: 'a'.repeat(43) }

    await expect(handler(input)).rejects.toThrow(INVITE_REQUIRED_MESSAGE)

    expect(directory.logins[0]?.links).toEqual([])
    expect(directory.calls).not.toContain('link')
  })
})
