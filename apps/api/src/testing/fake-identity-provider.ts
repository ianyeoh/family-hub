import {
  UsernameTakenError,
  type IdentityProvider,
  type IdentityUser,
} from '../invites/identity-provider'

export interface FakeIdentityProvider extends IdentityProvider {
  users: Map<string, IdentityUser & { password: string; permanent: boolean }>
  calls: string[]
  afterCreate: (() => Promise<void>) | null
  failNext: { setPassword?: boolean; create?: boolean; delete?: boolean; get?: boolean }
}

export function createFakeIdentityProvider(): FakeIdentityProvider {
  const users: FakeIdentityProvider['users'] = new Map()
  const calls: string[] = []
  const fake: FakeIdentityProvider = {
    users,
    calls,
    afterCreate: null,
    failNext: {},
    async createUser({ username, password, inviteRef }) {
      calls.push('create')
      if (fake.failNext.create === true) throw new Error('create failed')
      if (users.has(username)) throw new UsernameTakenError()
      const sub = `sub-${username.replaceAll('.', '_')}`
      users.set(username, { sub, inviteRef, password, permanent: false })
      await fake.afterCreate?.()
      return sub
    },
    setPermanentPassword(username, password) {
      calls.push('setPassword')
      const user = users.get(username)
      if (fake.failNext.setPassword === true || user === undefined) {
        return Promise.reject(new Error('set failed'))
      }
      users.set(username, { ...user, password, permanent: true })
      return Promise.resolve()
    },
    getUser(username) {
      calls.push('get')
      if (fake.failNext.get === true) return Promise.reject(new Error('get failed'))
      const user = users.get(username)
      return Promise.resolve(
        user === undefined ? null : { sub: user.sub, inviteRef: user.inviteRef },
      )
    },
    deleteUser(username) {
      calls.push('delete')
      if (fake.failNext.delete === true) return Promise.reject(new Error('delete failed'))
      users.delete(username)
      return Promise.resolve()
    },
  }
  return fake
}
