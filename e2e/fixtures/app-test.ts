import { test as base } from '@playwright/test'
import {
  HOUSEHOLD_SESSION,
  installFakeBackend,
  type FakeBackend,
  type FakeSession,
  type FakeUser,
} from './fake-backend'

type AppOptions = {
  isSignedIn: boolean
  providers: string[]
  session: FakeSession
}

const USERS: Record<string, FakeUser> = {
  mia: 'ok',
  ben: 'wrong',
  locked: 'locked',
  temp: 'newPassword',
}

export const test = base.extend<AppOptions & { backend: FakeBackend }>({
  isSignedIn: [true, { option: true }],
  providers: [[], { option: true }],
  session: [HOUSEHOLD_SESSION, { option: true }],
  backend: [
    async ({ page, isSignedIn, providers, session }, use): Promise<void> => {
      const backend = await installFakeBackend(page, { providers, users: USERS, session })
      if (isSignedIn) await backend.seedSignedIn()
      await use(backend)
    },
    { auto: true },
  ],
})

export { expect } from '@playwright/test'
