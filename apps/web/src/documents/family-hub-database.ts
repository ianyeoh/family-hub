import { openDB, type DBSchema, type IDBPDatabase } from 'idb'

export interface PendingRecord {
  docId: string
  update: Uint8Array
  createdAt: string
}

export interface LocalDataOwner {
  householdId: string
  memberId: string
}

export interface FamilyHubSchema extends DBSchema {
  documents: { key: string; value: { docId: string; snapshot: Uint8Array; seq: number } }
  pending: {
    key: number
    value: PendingRecord
    indexes: { docId: string }
  }
  meta: { key: string; value: { key: string; owner: LocalDataOwner } }
}

export type FamilyHubDatabase = IDBPDatabase<FamilyHubSchema>

export const DATABASE_NAME = 'family-hub'
export const OWNER_KEY = 'owner'
const DATABASE_VERSION = 2

export function openFamilyHubDatabase(onClosed: () => void): Promise<FamilyHubDatabase> {
  let connection: FamilyHubDatabase | undefined
  const opening = openDB<FamilyHubSchema>(DATABASE_NAME, DATABASE_VERSION, {
    upgrade: (db, oldVersion) => {
      if (oldVersion < 1) {
        db.createObjectStore('documents', { keyPath: 'docId' })
        db.createObjectStore('pending', { autoIncrement: true }).createIndex('docId', 'docId')
      }
      db.createObjectStore('meta', { keyPath: 'key' })
    },
    blocking: () => {
      connection?.close()
      onClosed()
    },
    terminated: onClosed,
  })
  return opening.then((db) => {
    connection = db
    return db
  })
}
