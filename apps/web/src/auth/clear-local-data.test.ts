import { AppError } from '@family-hub/core'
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

describe('FH-48 clear local data when the delete is blocked', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('rejects with an AppError when the delete stays blocked', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('indexedDB', {
      databases: () => Promise.resolve([{ name: 'family-hub' }]),
      deleteDatabase: (): FakeRequest => {
        const request: FakeRequest = {
          onsuccess: () => undefined,
          onerror: () => undefined,
          onblocked: () => undefined,
          error: null,
        }
        queueMicrotask(() => {
          request.onblocked()
        })
        return request
      },
    })

    const outcome = clearLocalData().catch((error: unknown) => error)
    await vi.advanceTimersByTimeAsync(6000)

    expect(await outcome).toBeInstanceOf(AppError)
  })

  it('arms a single timeout for repeated blocked events and clears it on success', async () => {
    vi.useFakeTimers()
    let request: FakeRequest | undefined
    vi.stubGlobal('indexedDB', {
      databases: () => Promise.resolve([{ name: 'family-hub' }]),
      deleteDatabase: (): FakeRequest => {
        const created: FakeRequest = {
          onsuccess: () => undefined,
          onerror: () => undefined,
          onblocked: () => undefined,
          error: null,
        }
        request = created
        return created
      },
    })
    const done = clearLocalData()
    await vi.advanceTimersByTimeAsync(0)

    request?.onblocked()
    await vi.advanceTimersByTimeAsync(3000)
    request?.onblocked()
    expect(vi.getTimerCount()).toBe(1)
    request?.onsuccess()

    await expect(done).resolves.toBeUndefined()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('resolves when the delete succeeds after being blocked', async () => {
    const requests: FakeRequest[] = []
    vi.stubGlobal('indexedDB', {
      databases: () => Promise.resolve([{ name: 'family-hub' }]),
      deleteDatabase: (): FakeRequest => {
        const request: FakeRequest = {
          onsuccess: () => undefined,
          onerror: () => undefined,
          onblocked: () => undefined,
          error: null,
        }
        requests.push(request)
        return request
      },
    })

    const done = clearLocalData()
    await vi.waitFor(() => {
      expect(requests).toHaveLength(1)
    })
    requests[0]?.onblocked()
    requests[0]?.onsuccess()

    await expect(done).resolves.toBeUndefined()
  })
})
