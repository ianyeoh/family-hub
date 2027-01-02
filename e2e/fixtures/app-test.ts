import { test as base } from '@playwright/test'
import {
  HOUSEHOLD_SESSION,
  installFakeBackend,
  type FakeBackend,
  type FakeSession,
  type FakeUser,
} from './fake-backend'
import type { CreateOutcome } from './fake-household'

type AppOptions = {
  isSignedIn: boolean
  providers: string[]
  session: FakeSession
  createOutcome: CreateOutcome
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
  createOutcome: ['ok', { option: true }],
  backend: [
    async ({ page, isSignedIn, providers, session, createOutcome }, use): Promise<void> => {
      const backend = await installFakeBackend(page, {
        providers,
        users: USERS,
        session,
        createOutcome,
      })
      if (isSignedIn) await backend.seedSignedIn()
      await use(backend)
    },
    { auto: true },
  ],
})

export { expect } from '@playwright/test'
