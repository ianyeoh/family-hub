import { vi } from 'vitest'
import { createFakeCognito, type FakeCognito } from './fake-cognito'
import { createTokenStore, type RestoreOutcome, type TokenStore } from '../auth/token-store'

export const PASSWORD = 'correct horse battery'

export type Harness = { fake: FakeCognito; store: TokenStore }

export const created: TokenStore[] = []

export function harness(
  users: Parameters<typeof createFakeCognito>[0],
  shared?: FakeCognito,
): Harness {
  const fake = shared ?? createFakeCognito(users, () => Math.floor(Date.now() / 1000))
  const store = createTokenStore({
    userPoolId: 'us-east-1_test',
    clientId: 'client',
    fetch: fake.fetch,
    persistentStorage: window.localStorage,
  })
  created.push(store)
  return { fake, store }
}

export function persistedText(): string {
  const entries = Array.from({ length: window.localStorage.length }, (_, index) => {
    const key = window.localStorage.key(index) ?? ''
    return [key, window.localStorage.getItem(key)]
  })
  return JSON.stringify(entries)
}

const RETRY_STEP_MS = 5_000

export async function throughRetries<T>(run: () => Promise<T>): Promise<T> {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  try {
    const state = { settled: false }
    const pending = run().finally(() => {
      state.settled = true
    })
    while (!state.settled) await vi.advanceTimersByTimeAsync(RETRY_STEP_MS)
    return await pending
  } finally {
    vi.useRealTimers()
  }
}

export function restoreThroughRetries(store: TokenStore): Promise<RestoreOutcome> {
  return throughRetries(() => store.restore())
}
