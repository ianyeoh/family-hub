import {
  createSharedDocument,
  type CalendarEvent,
  type Clock,
  type DocumentActor,
  type DocumentChange,
  type ListItem,
  type SharedDocument,
} from '@family-hub/core'
import type { DocumentStorage } from './document-storage'

export interface DocumentSnapshot {
  events: CalendarEvent[]
  items: ListItem[]
  lastSeq: number
  pendingCount: number
}

export interface EditResult {
  update: Uint8Array
  key: number
}

export interface DocumentStore {
  open(): Promise<void>
  edit(change: DocumentChange): Promise<EditResult>
  applyRemote(input: { update: Uint8Array; seq: number }): Promise<void>
  replaceState(input: { state: Uint8Array; seq: number }): Promise<void>
  acknowledge(key: number): Promise<void>
  getSnapshot(): DocumentSnapshot
  subscribe(listener: () => void): () => void
}

export interface CreateDocumentStoreOptions {
  docId: string
  storage: DocumentStorage
  clock: Clock
  actor: DocumentActor
}

const EMPTY_SNAPSHOT: DocumentSnapshot = { events: [], items: [], lastSeq: 0, pendingCount: 0 }

export function createDocumentStore(options: CreateDocumentStoreOptions): DocumentStore {
  const { docId, storage, clock, actor } = options
  const listeners = new Set<() => void>()
  let doc: SharedDocument | null = null
  let lastSeq = 0
  let pendingCount = 0
  let snapshot = EMPTY_SNAPSHOT

  const openDocument = (state?: Uint8Array): SharedDocument =>
    createSharedDocument({ docId, clock, actor, ...(state ? { state } : {}) })

  const requireDocument = (): SharedDocument => {
    if (!doc) throw new Error('document store is not open')
    return doc
  }

  const publish = (current: SharedDocument): void => {
    snapshot = {
      events: current.readCalendarEvents().filter((event) => !event.deleted),
      items: current.readListItems().filter((item) => !item.deleted),
      lastSeq,
      pendingCount,
    }
    for (const listener of listeners) listener()
  }

  const reload = async (): Promise<void> => {
    const stored = await storage.loadDocument(docId)
    const opened = openDocument(stored?.state)
    const pending = await storage.listPending(docId)
    for (const entry of pending) opened.applyRemoteUpdate(entry.update)
    doc = opened
    lastSeq = stored?.seq ?? 0
    pendingCount = pending.length
    publish(opened)
  }

  const reloadThenThrow = async (error: unknown): Promise<never> => {
    await reload().catch(() => undefined)
    throw error
  }

  return {
    open: reload,
    edit: async (change): Promise<EditResult> => {
      const current = requireDocument()
      const update = current.applyLocalChange(change)
      const key = await storage
        .commitLocalChange({ docId, state: current.encodeState(), seq: lastSeq, update })
        .catch(reloadThenThrow)
      pendingCount += 1
      publish(current)
      return { update, key }
    },
    applyRemote: async ({ update, seq }): Promise<void> => {
      const current = requireDocument()
      current.applyRemoteUpdate(update)
      const nextSeq = Math.max(lastSeq, seq)
      await storage
        .commitRemote({ docId, state: current.encodeState(), seq: nextSeq })
        .catch(reloadThenThrow)
      lastSeq = nextSeq
      publish(current)
    },
    replaceState: async ({ state, seq }): Promise<void> => {
      const replaced = openDocument(state)
      await storage.commitRemote({ docId, state: replaced.encodeState(), seq, dropPending: true })
      doc = replaced
      lastSeq = seq
      pendingCount = 0
      publish(replaced)
    },
    acknowledge: async (key): Promise<void> => {
      const current = requireDocument()
      await storage.removePending(key)
      pendingCount = (await storage.listPending(docId)).length
      publish(current)
    },
    getSnapshot: (): DocumentSnapshot => snapshot,
    subscribe: (listener): (() => void) => {
      listeners.add(listener)
      return (): void => {
        listeners.delete(listener)
      }
    },
  }
}
