import {
  AdminCreateUserCommand,
  AdminDeleteUserCommand,
  AdminGetUserCommand,
  AdminSetUserPasswordCommand,
  UserNotFoundException,
  UsernameExistsException,
  type AdminCreateUserCommandOutput,
  type AdminDeleteUserCommandOutput,
  type AdminGetUserCommandOutput,
  type AdminSetUserPasswordCommandOutput,
} from '@aws-sdk/client-cognito-identity-provider'
import { describe, expect, it } from 'vitest'
import { createCognitoIdentityProvider, type CognitoTransport } from './cognito-identity-provider'
import { UsernameTakenError } from './identity-provider'

const NOT_FOUND = new UserNotFoundException({ message: 'missing', $metadata: {} })
const EXISTS = new UsernameExistsException({ message: 'exists', $metadata: {} })

class StubTransport implements CognitoTransport {
  readonly sent: unknown[] = []

  constructor(private readonly respond: (command: unknown) => unknown) {}

  send(command: AdminCreateUserCommand): Promise<AdminCreateUserCommandOutput>
  send(command: AdminGetUserCommand): Promise<AdminGetUserCommandOutput>
  send(command: AdminSetUserPasswordCommand): Promise<AdminSetUserPasswordCommandOutput>
  send(command: AdminDeleteUserCommand): Promise<AdminDeleteUserCommandOutput>
  send(command: unknown): Promise<unknown> {
    this.sent.push(command)
    try {
      return Promise.resolve(this.respond(command))
    } catch (error) {
      return Promise.reject(error instanceof Error ? error : new Error('failed'))
    }
  }
}

function providerWith(respond: (command: unknown) => unknown): {
  sent: unknown[]
  provider: ReturnType<typeof createCognitoIdentityProvider>
} {
  const client = new StubTransport(respond)
  return {
    sent: client.sent,
    provider: createCognitoIdentityProvider({ region: 'r', userPoolId: 'pool', client }),
  }
}

describe('cognito identity provider', () => {
  it('creates a user with SUPPRESS, the temporary password and custom:inviteId, and returns the sub', async () => {
    const { sent, provider } = providerWith(() => ({
      User: { Attributes: [{ Name: 'sub', Value: 'sub-1' }] },
    }))

    expect(await provider.createUser({ username: 'maria', password: 'pw', inviteRef: 'ref' })).toBe(
      'sub-1',
    )

    expect(sent[0]).toBeInstanceOf(AdminCreateUserCommand)
    expect(sent[0]).toMatchObject({
      input: {
        UserPoolId: 'pool',
        Username: 'maria',
        MessageAction: 'SUPPRESS',
        TemporaryPassword: 'pw',
        UserAttributes: [{ Name: 'custom:inviteId', Value: 'ref' }],
      },
    })
  })

  it('maps UsernameExistsException to UsernameTakenError', async () => {
    const { provider } = providerWith(() => {
      throw EXISTS
    })

    await expect(
      provider.createUser({ username: 'maria', password: 'pw', inviteRef: 'ref' }),
    ).rejects.toBeInstanceOf(UsernameTakenError)
  })

  it('sets the password with Permanent=true', async () => {
    const { sent, provider } = providerWith(() => ({}))

    await provider.setPermanentPassword('maria', 'pw')

    expect(sent[0]).toBeInstanceOf(AdminSetUserPasswordCommand)
    expect(sent[0]).toMatchObject({
      input: { Username: 'maria', Password: 'pw', Permanent: true },
    })
  })

  it('reads the sub and custom:inviteId through AdminGetUser', async () => {
    const { sent, provider } = providerWith(() => ({
      UserAttributes: [
        { Name: 'sub', Value: 'sub-1' },
        { Name: 'custom:inviteId', Value: 'ref' },
      ],
    }))

    expect(await provider.getUser('maria')).toEqual({ sub: 'sub-1', inviteRef: 'ref' })
    expect(sent[0]).toBeInstanceOf(AdminGetUserCommand)
  })

  it('returns null when AdminGetUser finds no user', async () => {
    const { provider } = providerWith(() => {
      throw NOT_FOUND
    })

    expect(await provider.getUser('maria')).toBeNull()
  })

  it('treats UserNotFoundException on delete as success', async () => {
    const { sent, provider } = providerWith(() => {
      throw NOT_FOUND
    })

    await expect(provider.deleteUser('maria')).resolves.toBeUndefined()
    expect(sent[0]).toBeInstanceOf(AdminDeleteUserCommand)
  })

  it('rethrows any other delete failure', async () => {
    const { provider } = providerWith(() => {
      throw new Error('throttled')
    })

    await expect(provider.deleteUser('maria')).rejects.toThrow('throttled')
  })
})
