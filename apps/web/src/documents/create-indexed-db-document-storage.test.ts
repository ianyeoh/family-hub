import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { beforeEach, describe, expect, it } from 'vitest'
import { fixedClock } from '../testing/document-fixtures'
import type { DocumentStorage } from './document-storage'
import { clearLocalData } from '../auth/clear-local-data'
import { createIndexedDbDocumentStorage } from './create-indexed-db-document-storage'

const bytes = (...values: number[]): Uint8Array => new Uint8Array(values)

function storage(): DocumentStorage {
  return createIndexedDbDocumentStorage({ clock: fixedClock() })
}

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory()
})

describe('createIndexedDbDocumentStorage', () => {
  it('saves and loads a document', async () => {
    const db = storage()

    await db.commitRemote({ docId: 'cal', state: bytes(1, 2), seq: 4 })

    expect(await db.loadDocument('cal')).toEqual({ state: bytes(1, 2), seq: 4 })
    expect(await db.loadDocument('other')).toBeNull()
  })

  it('commitLocalChange writes state and one pending update together', async () => {
    const db = storage()

    const key = await db.commitLocalChange({
      docId: 'cal',
      state: bytes(1),
      seq: 2,
      update: bytes(9),
    })

    expect(await db.loadDocument('cal')).toEqual({ state: bytes(1), seq: 2 })
    expect(await db.listPending('cal')).toEqual([
      { key, docId: 'cal', update: bytes(9), createdAt: '2026-02-01T00:00:00.000Z' },
    ])
  })

  it('commitLocalChange stores neither when the pending write fails', async () => {
    const db = storage()
    const update = bytes(9)
    structuredClone(update, { transfer: [update.buffer] })

    await expect(
      db.commitLocalChange({
        docId: 'cal',
        state: bytes(1),
        seq: 2,
        update,
      }),
    ).rejects.toThrow()

    expect(await db.loadDocument('cal')).toBeNull()
    expect(await db.listPending('cal')).toEqual([])
  })

  it('lists pending updates in creation order', async () => {
    const db = storage()
    const first = await db.commitLocalChange({
      docId: 'cal',
      state: bytes(1),
      seq: 0,
      update: bytes(1),
    })
    const second = await db.commitLocalChange({
      docId: 'cal',
      state: bytes(2),
      seq: 0,
      update: bytes(2),
    })

    expect((await db.listPending('cal')).map((pending) => pending.key)).toEqual([first, second])
  })

  it('removes only the acknowledged pending update', async () => {
    const db = storage()
    const first = await db.commitLocalChange({
      docId: 'cal',
      state: bytes(1),
      seq: 0,
      update: bytes(1),
    })
    const second = await db.commitLocalChange({
      docId: 'cal',
      state: bytes(2),
      seq: 0,
      update: bytes(2),
    })

    await db.removePending(first)

    expect((await db.listPending('cal')).map((pending) => pending.key)).toEqual([second])
  })

  it('keeps documents of different docIds apart', async () => {
    const db = storage()
    await db.commitLocalChange({ docId: 'cal', state: bytes(1), seq: 1, update: bytes(1) })
    await db.commitLocalChange({ docId: 'lst_a', state: bytes(2), seq: 2, update: bytes(2) })

    expect(await db.loadDocument('cal')).toEqual({ state: bytes(1), seq: 1 })
    expect(await db.loadDocument('lst_a')).toEqual({ state: bytes(2), seq: 2 })
    expect(await db.listPending('lst_a')).toHaveLength(1)
  })

  it('drops pending updates of the document when dropPending is set', async () => {
    const db = storage()
    await db.commitLocalChange({ docId: 'cal', state: bytes(1), seq: 1, update: bytes(1) })
    await db.commitLocalChange({ docId: 'lst_a', state: bytes(2), seq: 2, update: bytes(2) })

    await db.commitRemote({ docId: 'cal', state: bytes(3), seq: 3, dropPending: true })

    expect(await db.listPending('cal')).toEqual([])
    expect(await db.listPending('lst_a')).toHaveLength(1)
  })

  it('creates only the documents, meta and pending stores', async () => {
    const db = storage()
    await db.loadDocument('cal')

    const opened = await new Promise<IDBDatabase>((resolve) => {
      const request = indexedDB.open('family-hub')
      request.onsuccess = (): void => {
        resolve(request.result)
      }
    })

    expect([...opened.objectStoreNames].sort()).toEqual(['documents', 'meta', 'pending'])
    opened.close()
  })

  it('loads nothing after the local data is cleared while the store is open', async () => {
    const db = storage()
    await db.commitRemote({ docId: 'cal', state: bytes(1), seq: 1 })

    await clearLocalData()

    expect(await db.loadDocument('cal')).toBeNull()
  })
})
