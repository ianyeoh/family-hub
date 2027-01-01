import {
  AdminCreateUserCommand,
  type AdminCreateUserCommandOutput,
  type AdminDeleteUserCommandOutput,
  type AdminGetUserCommandOutput,
  type AdminSetUserPasswordCommandOutput,
  AdminDeleteUserCommand,
  AdminGetUserCommand,
  AdminSetUserPasswordCommand,
  CognitoIdentityProviderClient,
  UserNotFoundException,
  UsernameExistsException,
} from '@aws-sdk/client-cognito-identity-provider'
import { UsernameTakenError, type IdentityProvider, type IdentityUser } from './identity-provider'

const INVITE_ATTRIBUTE = 'custom:inviteId'
const SUB_ATTRIBUTE = 'sub'

function attributeOf(
  attributes: { Name?: string | undefined; Value?: string | undefined }[] | undefined,
  name: string,
): string | null {
  return attributes?.find((attribute) => attribute.Name === name)?.Value ?? null
}

export interface CognitoTransport {
  send(command: AdminCreateUserCommand): Promise<AdminCreateUserCommandOutput>
  send(command: AdminGetUserCommand): Promise<AdminGetUserCommandOutput>
  send(command: AdminSetUserPasswordCommand): Promise<AdminSetUserPasswordCommandOutput>
  send(command: AdminDeleteUserCommand): Promise<AdminDeleteUserCommandOutput>
}

export function createCognitoIdentityProvider(config: {
  region: string
  userPoolId: string
  client?: CognitoTransport
}): IdentityProvider {
  const client: CognitoTransport =
    config.client ?? new CognitoIdentityProviderClient({ region: config.region })
  const UserPoolId = config.userPoolId
  return {
    async createUser({ username, password, inviteRef }): Promise<string> {
      const created = await client
        .send(
          new AdminCreateUserCommand({
            UserPoolId,
            Username: username,
            MessageAction: 'SUPPRESS',
            TemporaryPassword: password,
            UserAttributes: [{ Name: INVITE_ATTRIBUTE, Value: inviteRef }],
          }),
        )
        .catch((error: unknown) => {
          if (error instanceof UsernameExistsException) throw new UsernameTakenError()
          throw error
        })
      return attributeOf(created.User?.Attributes, SUB_ATTRIBUTE) ?? ''
    },
    async setPermanentPassword(username, password): Promise<void> {
      await client.send(
        new AdminSetUserPasswordCommand({
          UserPoolId,
          Username: username,
          Password: password,
          Permanent: true,
        }),
      )
    },
    async getUser(username): Promise<IdentityUser | null> {
      const user = await client
        .send(new AdminGetUserCommand({ UserPoolId, Username: username }))
        .catch((error: unknown) => {
          if (error instanceof UserNotFoundException) return null
          throw error
        })
      if (user === null) return null
      return {
        sub: attributeOf(user.UserAttributes, SUB_ATTRIBUTE) ?? '',
        inviteRef: attributeOf(user.UserAttributes, INVITE_ATTRIBUTE),
      }
    },
    async deleteUser(username): Promise<void> {
      await client
        .send(new AdminDeleteUserCommand({ UserPoolId, Username: username }))
        .catch((error: unknown) => {
          if (!(error instanceof UserNotFoundException)) throw error
        })
    },
  }
}
