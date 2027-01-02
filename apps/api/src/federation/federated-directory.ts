export interface DirectoryLogin {
  username: string
  sub: string
  emailVerified: boolean
}

export interface FederatedDirectory {
  findLoginsByEmail(email: string): Promise<DirectoryLogin[]>
  linkProvider(input: { username: string; provider: string; subject: string }): Promise<void>
}
