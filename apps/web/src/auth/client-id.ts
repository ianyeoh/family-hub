import { createIdGenerator } from '@family-hub/core'

const CLIENT_ID_KEY = 'family-hub.client-id'

const UINT32_RANGE = 2 ** 32

function randomFraction(): number {
  const [value = 0] = crypto.getRandomValues(new Uint32Array(1))
  return value / UINT32_RANGE
}

export function readClientId(storage: Storage): string {
  const stored = storage.getItem(CLIENT_ID_KEY)
  if (stored !== null) return stored
  const created = createIdGenerator({ now: () => new Date().toISOString() }, randomFraction).newId(
    'cli',
  )
  storage.setItem(CLIENT_ID_KEY, created)
  return created
}
