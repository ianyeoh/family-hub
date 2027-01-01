import { createSharedDocument, toEventId, type DocumentChange } from '@family-hub/core'
import { buildCalendarEvent } from '@family-hub/core/testing'
import { expect, it } from 'vitest'
import { mergeDocumentState } from './merge-document-state'

const RUNS = 100
const MAX_OPS = 30
const SUFFIXES = ['A', 'B', 'C', 'D']

function seeded(seed: number): () => number {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}

function pick<T>(random: () => number, values: T[]): T {
  const value = values[Math.floor(random() * values.length)]
  if (value === undefined) throw new Error('empty choice')
  return value
}

function changeFor(random: () => number): DocumentChange {
  const eventId = toEventId(`evt_01HZX3K9M2Q7R8S5T6V0W1XY2${pick(random, SUFFIXES)}`)
  const text = String(Math.floor(random() * 1000))
  const verb = pick(random, ['create', 'edit', 'edit', 'delete'])
  if (verb === 'create') {
    return { kind: 'event.create', event: buildCalendarEvent({ id: eventId, title: text }) }
  }
  if (verb === 'delete') return { kind: 'event.delete', eventId }
  return { kind: 'event.edit', eventId, fields: { title: text } }
}

function history(random: () => number): Uint8Array[] {
  const document = createSharedDocument({
    docId: 'cal',
    clock: { now: () => '2026-01-01T00:00:00.000Z' },
    actor: { memberId: null, clientId: 'cli_property' },
  })
  const updates: Uint8Array[] = []
  const count = Math.floor(random() * MAX_OPS)
  for (let index = 0; index < count; index += 1) {
    try {
      updates.push(document.applyLocalChange(changeFor(random)))
    } catch {
      continue
    }
  }
  return updates
}

function eventsOf(state: Uint8Array): unknown {
  return createSharedDocument({
    docId: 'cal',
    clock: { now: () => '2026-01-01T00:00:00.000Z' },
    actor: { memberId: null, clientId: 'cli_reader' },
    state,
  }).readCalendarEvents()
}

it('restores equal state from snapshot plus tail for random edit histories', () => {
  for (let run = 0; run < RUNS; run += 1) {
    const random = seeded(20270101 + run)
    const updates = history(random)
    const split = Math.floor(random() * (updates.length + 1))

    const snapshot = mergeDocumentState({
      docId: 'cal',
      snapshot: null,
      updates: updates.slice(0, split),
    })
    const restored = mergeDocumentState({ docId: 'cal', snapshot, updates: updates.slice(split) })
    const whole = mergeDocumentState({ docId: 'cal', snapshot: null, updates })

    expect(eventsOf(restored)).toEqual(eventsOf(whole))
  }
})
