import { buildCalendarEvent, buildListItem, openCopy } from '@family-hub/core/testing'
import { describe, expect, it } from 'vitest'
import { ACTOR, fixedClock, LIST_DOC_ID } from '../testing/document-fixtures'
import type { DocumentStorage } from './document-storage'
import { createDocumentStore, type DocumentStore } from './document-store'
import { createInMemoryDocumentStorage } from './in-memory-document-storage'

const clock = fixedClock()

function setup(docId = 'cal'): {
  storage: DocumentStorage
  open: () => Promise<DocumentStore>
} {
  const storage = createInMemoryDocumentStorage({ clock })
  const open = async (): Promise<DocumentStore> => {
    const store = createDocumentStore({ docId, storage, clock, actor: ACTOR })
    await store.open()
    return store
  }
  return { storage, open }
}

describe('createDocumentStore', () => {
  it('opens an empty document when nothing is stored', async () => {
    const store = await setup().open()

    expect(store.getSnapshot()).toEqual({ events: [], items: [], lastSeq: 0, pendingCount: 0 })
  })

  it('keeps a local edit after reopening the store', async () => {
    const { open } = setup()
    const first = await open()
    await first.edit({ kind: 'event.create', event: buildCalendarEvent() })

    const second = await open()

    expect(second.getSnapshot().events.map((event) => event.id)).toEqual([buildCalendarEvent().id])
  })

  it('keeps a pending update until it is acknowledged', async () => {
    const { open, storage } = setup()
    const first = await open()
    const { key } = await first.edit({ kind: 'event.create', event: buildCalendarEvent() })

    expect((await open()).getSnapshot().pendingCount).toBe(1)
    await first.acknowledge(key)

    expect(await storage.listPending('cal')).toEqual([])
    expect(first.getSnapshot().pendingCount).toBe(0)
  })

  it('re-applies pending updates on open without duplicating the event', async () => {
    const { open, storage } = setup()
    const first = await open()
    await first.edit({ kind: 'event.create', event: buildCalendarEvent() })
    await storage.commitRemote({
      docId: 'cal',
      state: openCopy('cal', 'cli_empty').encodeState(),
      seq: 0,
    })

    const second = await open()

    expect(second.getSnapshot().events).toHaveLength(1)
    expect(second.getSnapshot().pendingCount).toBe(1)
  })

  it('hides deleted events and items from the snapshot', async () => {
    const calendar = await setup().open()
    await calendar.edit({ kind: 'event.create', event: buildCalendarEvent() })
    await calendar.edit({ kind: 'event.delete', eventId: buildCalendarEvent().id })
    const list = await setup(LIST_DOC_ID).open()
    await list.edit({ kind: 'item.create', item: buildListItem() })
    await list.edit({ kind: 'item.delete', itemId: buildListItem().id })

    expect(calendar.getSnapshot().events).toEqual([])
    expect(list.getSnapshot().items).toEqual([])
  })

  it('replaces state and drops pending updates on replaceState', async () => {
    const { open, storage } = setup()
    const store = await open()
    await store.edit({ kind: 'event.create', event: buildCalendarEvent() })
    const server = openCopy('cal', 'cli_server')
    server.applyLocalChange({
      kind: 'event.create',
      event: buildCalendarEvent({ title: 'Server' }),
    })

    await store.replaceState({ state: server.encodeState(), seq: 7 })

    expect(store.getSnapshot()).toMatchObject({ lastSeq: 7, pendingCount: 0 })
    expect(store.getSnapshot().events.map((event) => event.title)).toEqual(['Server'])
    expect(await storage.listPending('cal')).toEqual([])
    expect((await open()).getSnapshot().events.map((event) => event.title)).toEqual(['Server'])
  })

  it('ignores a remote update that is already applied', async () => {
    const store = await setup().open()
    const remote = openCopy('cal', 'cli_remote')
    const update = remote.applyLocalChange({ kind: 'event.create', event: buildCalendarEvent() })

    await store.applyRemote({ update, seq: 1 })
    await store.applyRemote({ update, seq: 1 })

    expect(store.getSnapshot().events).toHaveLength(1)
  })

  it('keeps the highest seq when a lower seq arrives later', async () => {
    const { open } = setup()
    const store = await open()
    const empty = openCopy('cal', 'cli_empty').encodeState()

    await store.applyRemote({ update: empty, seq: 5 })
    await store.applyRemote({ update: empty, seq: 3 })

    expect(store.getSnapshot().lastSeq).toBe(5)
    expect((await open()).getSnapshot().lastSeq).toBe(5)
  })

  it('counts one pending update after one edit', async () => {
    const store = await setup().open()

    await store.edit({ kind: 'event.create', event: buildCalendarEvent() })

    expect(store.getSnapshot().pendingCount).toBe(1)
  })

  it('stores the last remote seq with a local edit', async () => {
    const { open, storage } = setup()
    const store = await open()
    const empty = openCopy('cal', 'cli_empty').encodeState()

    await store.applyRemote({ update: empty, seq: 6 })
    await store.edit({ kind: 'event.create', event: buildCalendarEvent() })

    expect((await storage.loadDocument('cal'))?.seq).toBe(6)
  })

  it('notifies subscribers until they unsubscribe', async () => {
    const store = await setup().open()
    let calls = 0
    const unsubscribe = store.subscribe(() => {
      calls += 1
    })

    await store.edit({ kind: 'event.create', event: buildCalendarEvent() })
    unsubscribe()
    await store.edit({ kind: 'event.delete', eventId: buildCalendarEvent().id })

    expect(calls).toBe(1)
  })

  it('rejects an edit before the store is open', async () => {
    const { storage } = setup()
    const store = createDocumentStore({ docId: 'cal', storage, clock, actor: ACTOR })

    await expect(store.edit({ kind: 'event.create', event: buildCalendarEvent() })).rejects.toThrow(
      'document store is not open',
    )
  })
})
