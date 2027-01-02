import type { Clock } from '@family-hub/core'
import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { DocumentStorage, PendingUpdate, StoredDocument } from './document-storage'

interface PendingRecord {
  docId: string
  update: Uint8Array
  createdAt: string
}

interface FamilyHubSchema extends DBSchema {
  documents: { key: string; value: { docId: string; snapshot: Uint8Array; seq: number } }
  pending: {
    key: number
    value: PendingRecord
    indexes: { docId: string }
  }
}

const DATABASE_NAME = 'family-hub'
const DATABASE_VERSION = 1

function openDatabase(): Promise<IDBPDatabase<FamilyHubSchema>> {
  return openDB<FamilyHubSchema>(DATABASE_NAME, DATABASE_VERSION, {
    upgrade: (db) => {
      db.createObjectStore('documents', { keyPath: 'docId' })
      db.createObjectStore('pending', { autoIncrement: true }).createIndex('docId', 'docId')
    },
  })
}

export function createIndexedDbDocumentStorage(options: { clock: Clock }): DocumentStorage {
  let opened: Promise<IDBPDatabase<FamilyHubSchema>> | null = null
  const database = (): Promise<IDBPDatabase<FamilyHubSchema>> => (opened ??= openDatabase())

  return {
    loadDocument: async (docId): Promise<StoredDocument | null> => {
      const record = await (await database()).get('documents', docId)
      return record ? { state: new Uint8Array(record.snapshot), seq: record.seq } : null
    },
    commitLocalChange: async ({ docId, state, seq, update }): Promise<number> => {
      const tx = (await database()).transaction(['documents', 'pending'], 'readwrite')
      try {
        await tx.objectStore('documents').put({ docId, snapshot: state, seq })
        const key = await tx
          .objectStore('pending')
          .add({ docId, update, createdAt: options.clock.now() })
        await tx.done
        return key
      } catch (error) {
        tx.abort()
        await tx.done.catch(() => undefined)
        throw error
      }
    },
    commitRemote: async ({ docId, state, seq, dropPending }): Promise<void> => {
      const tx = (await database()).transaction(['documents', 'pending'], 'readwrite')
      await tx.objectStore('documents').put({ docId, snapshot: state, seq })
      if (dropPending === true) {
        const keys = await tx.objectStore('pending').index('docId').getAllKeys(docId)
        await Promise.all(keys.map((key) => tx.objectStore('pending').delete(key)))
      }
      await tx.done
    },
    listPending: async (docId): Promise<PendingUpdate[]> => {
      const tx = (await database()).transaction('pending')
      const index = tx.objectStore('pending').index('docId')
      const [keys, records] = await Promise.all([index.getAllKeys(docId), index.getAll(docId)])
      return records.map((record, position) => ({
        ...record,
        update: new Uint8Array(record.update),
        key: keys[position] ?? 0,
      }))
    },
    removePending: async (key): Promise<void> => {
      await (await database()).delete('pending', key)
    },
  }
}
