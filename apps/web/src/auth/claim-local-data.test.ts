import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { beforeEach, describe, expect, it } from 'vitest'
import { createIndexedDbDocumentStorage } from '../documents/create-indexed-db-document-storage'
import { fixedClock } from '../testing/document-fixtures'
import { claimLocalData } from './claim-local-data'

const owner = { householdId: 'hh_a', memberId: 'mem_a' }
const bytes = (...values: number[]): Uint8Array => new Uint8Array(values)

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory()
})

describe('FH-48 claim local data', () => {
  it('keeps the local copy when the same member signs in again', async () => {
    const storage = createIndexedDbDocumentStorage({ clock: fixedClock() })
    await claimLocalData(owner)
    await storage.commitRemote({ docId: 'cal', state: bytes(1), seq: 1 })

    await claimLocalData(owner)

    expect(await storage.loadDocument('cal')).toEqual({ state: bytes(1), seq: 1 })
  })

  it('clears the local copy when another household signs in', async () => {
    const storage = createIndexedDbDocumentStorage({ clock: fixedClock() })
    await claimLocalData(owner)
    await storage.commitRemote({ docId: 'cal', state: bytes(1), seq: 1 })

    await claimLocalData({ householdId: 'hh_b', memberId: 'mem_a' })

    expect(await storage.loadDocument('cal')).toBeNull()
  })

  it('clears the local copy when another member of the household signs in', async () => {
    const storage = createIndexedDbDocumentStorage({ clock: fixedClock() })
    await claimLocalData(owner)
    await storage.commitRemote({ docId: 'cal', state: bytes(1), seq: 1 })

    await claimLocalData({ householdId: 'hh_a', memberId: 'mem_b' })

    expect(await storage.loadDocument('cal')).toBeNull()
  })

  it('clears a local copy that has no recorded owner', async () => {
    const storage = createIndexedDbDocumentStorage({ clock: fixedClock() })
    await storage.commitRemote({ docId: 'cal', state: bytes(1), seq: 1 })

    await claimLocalData(owner)

    expect(await storage.loadDocument('cal')).toBeNull()
  })
})
