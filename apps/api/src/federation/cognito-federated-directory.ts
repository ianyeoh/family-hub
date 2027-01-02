import {
  AdminLinkProviderForUserCommand,
  type AdminLinkProviderForUserCommandOutput,
  CognitoIdentityProviderClient,
  ListUsersCommand,
  type ListUsersCommandOutput,
} from '@aws-sdk/client-cognito-identity-provider'
import type { DirectoryLogin, FederatedDirectory } from './federated-directory'

const EXTERNAL_PROVIDER_STATUS = 'EXTERNAL_PROVIDER'
const SAFE_EMAIL = /^[^\s"\\]+@[^\s"\\]+$/
const MATCH_LIMIT = 3

export interface FederatedTransport {
  send(command: ListUsersCommand): Promise<ListUsersCommandOutput>
  send(command: AdminLinkProviderForUserCommand): Promise<AdminLinkProviderForUserCommandOutput>
}

function attributeOf(
  attributes: { Name?: string | undefined; Value?: string | undefined }[] | undefined,
  name: string,
): string | undefined {
  return attributes?.find((attribute) => attribute.Name === name)?.Value
}

export function createCognitoFederatedDirectory(config: {
  userPoolId: string
  client?: FederatedTransport
}): FederatedDirectory {
  const client: FederatedTransport = config.client ?? new CognitoIdentityProviderClient({})
  const UserPoolId = config.userPoolId
  async function listLogins(email: string): Promise<DirectoryLogin[]> {
    const found = await client.send(
      new ListUsersCommand({ UserPoolId, Filter: `email = "${email}"`, Limit: MATCH_LIMIT }),
    )
    return (found.Users ?? [])
      .filter((user) => user.UserStatus !== EXTERNAL_PROVIDER_STATUS)
      .map((user) => ({
        username: user.Username ?? '',
        sub: attributeOf(user.Attributes, 'sub') ?? '',
        emailVerified: attributeOf(user.Attributes, 'email_verified') === 'true',
      }))
  }

  return {
    async findLoginsByEmail(email): Promise<DirectoryLogin[]> {
      if (!SAFE_EMAIL.test(email)) return []
      const candidates = [...new Set([email.toLowerCase(), email])]
      const found = (await Promise.all(candidates.map(listLogins))).flat()
      return [...new Map(found.map((login) => [login.username, login])).values()]
    },
    async linkProvider({ username, provider, subject }): Promise<void> {
      await client.send(
        new AdminLinkProviderForUserCommand({
          UserPoolId,
          DestinationUser: { ProviderName: 'Cognito', ProviderAttributeValue: username },
          SourceUser: {
            ProviderName: provider,
            ProviderAttributeName: 'Cognito_Subject',
            ProviderAttributeValue: subject,
          },
        }),
      )
    },
  }
}
