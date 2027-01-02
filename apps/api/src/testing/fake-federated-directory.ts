import type { DirectoryLogin, FederatedDirectory } from '../federation/federated-directory'

export interface FakeLogin extends DirectoryLogin {
  email: string
  links: { provider: string; subject: string }[]
}

export interface FakeFederatedDirectory extends FederatedDirectory {
  logins: FakeLogin[]
  calls: string[]
}

export function createFakeFederatedDirectory(logins: FakeLogin[]): FakeFederatedDirectory {
  const calls: string[] = []
  return {
    logins,
    calls,
    findLoginsByEmail(email): Promise<DirectoryLogin[]> {
      calls.push('find')
      return Promise.resolve(
        logins.filter((login) => login.email.toLowerCase() === email.toLowerCase()),
      )
    },
    linkProvider({ username, provider, subject }): Promise<void> {
      calls.push('link')
      const login = logins.find((candidate) => candidate.username === username)
      if (login === undefined) return Promise.reject(new Error('no such login'))
      const linked = login.links.some(
        (link) => link.provider === provider && link.subject === subject,
      )
      if (!linked) login.links.push({ provider, subject })
      return Promise.resolve()
    },
  }
}
