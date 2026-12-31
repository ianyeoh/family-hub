import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearLocalData } from './clear-local-data'

type FakeRequest = {
  onsuccess: () => void
  onerror: () => void
  onblocked: () => void
  error: null
}

function stubIndexedDb(names: string[], deleted: string[]): void {
  vi.stubGlobal('indexedDB', {
    databases: () => Promise.resolve(names.map((name) => ({ name }))),
    deleteDatabase: (name: string): FakeRequest => {
      deleted.push(name)
      const request: FakeRequest = {
        onsuccess: () => undefined,
        onerror: () => undefined,
        onblocked: () => undefined,
        error: null,
      }
      queueMicrotask(() => {
        request.onsuccess()
      })
      return request
    },
  })
}

describe('FH-41 clear local data', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('deletes the family-hub database when it exists', async () => {
    const deleted: string[] = []
    stubIndexedDb(['family-hub', 'other'], deleted)

    await clearLocalData()

    expect(deleted).toEqual(['family-hub'])
  })

  it('deletes nothing when the database does not exist', async () => {
    const deleted: string[] = []
    stubIndexedDb(['other'], deleted)

    await clearLocalData()

    expect(deleted).toEqual([])
  })
})
