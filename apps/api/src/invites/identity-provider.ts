export class UsernameTakenError extends Error {}

export interface IdentityUser {
  sub: string
  inviteRef: string | null
}

export interface IdentityProvider {
  createUser(input: { username: string; password: string; inviteRef: string }): Promise<string>
  setPermanentPassword(username: string, password: string): Promise<void>
  getUser(username: string): Promise<IdentityUser | null>
  deleteUser(username: string): Promise<void>
}
