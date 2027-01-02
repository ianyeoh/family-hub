import {
  AdminLinkProviderForUserCommand,
  ListUsersCommand,
  type UserType,
} from '@aws-sdk/client-cognito-identity-provider'
import { describe, expect, it } from 'vitest'
import { createCognitoFederatedDirectory } from './cognito-federated-directory'

type Sent = ListUsersCommand | AdminLinkProviderForUserCommand

function directoryWith(
  users: UserType[] = [],
  usersFor: (filter: string) => UserType[] = () => users,
): {
  directory: ReturnType<typeof createCognitoFederatedDirectory>
  sent: Sent[]
} {
  const sent: Sent[] = []
  const directory = createCognitoFederatedDirectory({
    userPoolId: 'pool-1',
    client: {
      send: (command: Sent) => {
        sent.push(command)
        const filter = command instanceof ListUsersCommand ? (command.input.Filter ?? '') : ''
        return Promise.resolve({ $metadata: {}, Users: usersFor(filter) })
      },
    },
  })
  return { directory, sent }
}

describe('cognito federated directory', () => {
  it('lists users by exact email and maps username, sub and verification', async () => {
    const { directory, sent } = directoryWith([
      {
        Username: 'maria',
        UserStatus: 'CONFIRMED',
        Attributes: [
          { Name: 'sub', Value: 'sub-1' },
          { Name: 'email_verified', Value: 'true' },
        ],
      },
      {
        Username: 'Google_9',
        UserStatus: 'EXTERNAL_PROVIDER',
        Attributes: [
          { Name: 'sub', Value: 'sub-9' },
          { Name: 'email_verified', Value: 'true' },
        ],
      },
      { Username: 'pat', UserStatus: 'CONFIRMED', Attributes: [{ Name: 'sub', Value: 'sub-2' }] },
    ])

    const logins = await directory.findLoginsByEmail('maria@example.com')

    expect(logins).toEqual([
      { username: 'maria', sub: 'sub-1', emailVerified: true },
      { username: 'pat', sub: 'sub-2', emailVerified: false },
    ])
    expect(sent[0]).toBeInstanceOf(ListUsersCommand)
    expect(sent[0]?.input).toMatchObject({
      UserPoolId: 'pool-1',
      Filter: 'email = "maria@example.com"',
    })
  })

  it('limits each lookup to three users', async () => {
    const { directory, sent } = directoryWith()

    await directory.findLoginsByEmail('maria@example.com')

    expect(sent[0]?.input).toMatchObject({ Limit: 3 })
  })

  it('finds a login stored with upper case letters when the provider sends the same case', async () => {
    const stored: UserType = {
      Username: 'maria',
      UserStatus: 'CONFIRMED',
      Attributes: [
        { Name: 'sub', Value: 'sub-1' },
        { Name: 'email_verified', Value: 'true' },
      ],
    }
    const { directory } = directoryWith([], (filter) =>
      filter === 'email = "Maria@Example.com"' ? [stored] : [],
    )

    const logins = await directory.findLoginsByEmail('Maria@Example.com')

    expect(logins).toEqual([{ username: 'maria', sub: 'sub-1', emailVerified: true }])
  })

  it('finds a login stored in lower case when the provider sends upper case letters', async () => {
    const stored: UserType = {
      Username: 'maria',
      UserStatus: 'CONFIRMED',
      Attributes: [
        { Name: 'sub', Value: 'sub-1' },
        { Name: 'email_verified', Value: 'true' },
      ],
    }
    const { directory, sent } = directoryWith([], (filter) =>
      filter === 'email = "maria@example.com"' ? [stored] : [],
    )

    const logins = await directory.findLoginsByEmail('Maria@Example.com')

    expect(logins).toEqual([{ username: 'maria', sub: 'sub-1', emailVerified: true }])
    expect(sent.map((command) => command.input)).toContainEqual(
      expect.objectContaining({ Filter: 'email = "maria@example.com"' }),
    )
  })

  it('returns one entry for a login that both spellings find', async () => {
    const stored: UserType = { Username: 'maria', Attributes: [{ Name: 'sub', Value: 'sub-1' }] }
    const { directory } = directoryWith([stored])

    const logins = await directory.findLoginsByEmail('Maria@Example.com')

    expect(logins).toHaveLength(1)
  })

  it.each(['a"b@example.com', 'a\\b@example.com', 'no at sign', 'a b@example.com'])(
    'sends no request for the unsafe email %s',
    async (email) => {
      const { directory, sent } = directoryWith()

      expect(await directory.findLoginsByEmail(email)).toEqual([])
      expect(sent).toEqual([])
    },
  )

  it('links by the Cognito_Subject of the provider to the destination username', async () => {
    const { directory, sent } = directoryWith()

    await directory.linkProvider({ username: 'maria', provider: 'Google', subject: 'g-1' })

    expect(sent[0]).toBeInstanceOf(AdminLinkProviderForUserCommand)
    expect(sent[0]?.input).toEqual({
      UserPoolId: 'pool-1',
      DestinationUser: { ProviderName: 'Cognito', ProviderAttributeValue: 'maria' },
      SourceUser: {
        ProviderName: 'Google',
        ProviderAttributeName: 'Cognito_Subject',
        ProviderAttributeValue: 'g-1',
      },
    })
  })
})
