import { toEventId } from '@family-hub/core'
import { buildCalendarEvent, openCopy } from '@family-hub/core/testing'
import { describe, expect, it } from 'vitest'
import { ACTOR, fixedClock } from '../testing/document-fixtures'
import type { DocumentStorage } from './document-storage'
import { createDocumentStore } from './document-store'
import { createInMemoryDocumentStorage } from './in-memory-document-storage'

const clock = fixedClock()

describe('createDocumentStore when a write fails', () => {
  it('forgets an edit that was not stored when the write fails', async () => {
    const storage = createInMemoryDocumentStorage({ clock })
    let isFailing = true
    const flaky: DocumentStorage = {
      ...storage,
      commitLocalChange: (commit) =>
        isFailing ? Promise.reject(new Error('disk full')) : storage.commitLocalChange(commit),
    }
    const store = createDocumentStore({ docId: 'cal', storage: flaky, clock, actor: ACTOR })
    await store.open()
    const lost = buildCalendarEvent({ id: toEventId('evt_01HZX3K9M2Q7R8S5T6V0W1XY2Z') })

    await expect(store.edit({ kind: 'event.create', event: lost })).rejects.toThrow('disk full')
    isFailing = false
    await store.edit({ kind: 'event.create', event: buildCalendarEvent() })

    expect(store.getSnapshot().events.map((event) => event.id)).toEqual([buildCalendarEvent().id])
    expect(store.getSnapshot().pendingCount).toBe(1)
  })

  it('forgets a remote update that was not stored when the write fails', async () => {
    const storage = createInMemoryDocumentStorage({ clock })
    let isFailing = true
    const flaky: DocumentStorage = {
      ...storage,
      commitRemote: (commit) =>
        isFailing ? Promise.reject(new Error('disk full')) : storage.commitRemote(commit),
    }
    const store = createDocumentStore({ docId: 'cal', storage: flaky, clock, actor: ACTOR })
    await store.open()
    const remote = openCopy('cal', 'cli_remote')
    const update = remote.applyLocalChange({ kind: 'event.create', event: buildCalendarEvent() })

    await expect(store.applyRemote({ update, seq: 2 })).rejects.toThrow('disk full')
    isFailing = false
    await store.applyRemote({ update: openCopy('cal', 'cli_empty').encodeState(), seq: 3 })

    expect(store.getSnapshot()).toMatchObject({ events: [], lastSeq: 3 })
  })
})
