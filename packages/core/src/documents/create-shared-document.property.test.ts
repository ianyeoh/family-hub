import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { toEventId, toListItemId } from '../domain/event-id'
import { buildCalendarEvent } from '../testing/build-calendar-event'
import { buildListItem } from '../testing/build-list-item'
import { LIST_DOC_ID, MEMBER_A, MEMBER_B, deliver, openCopy } from '../testing/document-copies'
import { createSharedDocument } from './create-shared-document'
import type { DocumentChange } from './document-change'
import type { SharedDocument } from './shared-document'

const SEED = 20261231
const RUNS = 100
const SUFFIXES = ['A', 'B', 'C']
const COPY_COUNT = 3
const MAX_OPS = 20

type Kind = 'cal' | 'list'

interface Op {
  copy: number
  slot: number
  verb: 'edit' | 'delete' | 'create'
  text: string
}

const opArb = fc.record({
  copy: fc.integer({ min: 0, max: COPY_COUNT - 1 }),
  slot: fc.integer({ min: 0, max: SUFFIXES.length - 1 }),
  verb: fc.constantFrom('edit' as const, 'edit' as const, 'delete' as const, 'create' as const),
  text: fc.string({ maxLength: 8 }),
})
const opsArb = fc.array(opArb, { maxLength: MAX_OPS })
const kindArb = fc.constantFrom<Kind>('cal', 'list')

function eventChange(op: Op): DocumentChange {
  const eventId = toEventId(`evt_01HZX3K9M2Q7R8S5T6V0W1XY2${SUFFIXES[op.slot] ?? 'A'}`)
  if (op.verb === 'create') {
    return { kind: 'event.create', event: buildCalendarEvent({ id: eventId, title: op.text }) }
  }
  if (op.verb === 'delete') return { kind: 'event.delete', eventId }
  const fields = op.slot === 1 ? { location: op.text } : { title: op.text }
  return { kind: 'event.edit', eventId, fields }
}

function itemChange(op: Op): DocumentChange {
  const itemId = toListItemId(`itm_01HZX3K9M2Q7R8S5T6V0W1XY2${SUFFIXES[op.slot] ?? 'A'}`)
  if (op.verb === 'create') {
    return { kind: 'item.create', item: buildListItem({ id: itemId, title: op.text }) }
  }
  if (op.verb === 'delete') return { kind: 'item.delete', itemId }
  const fields = op.slot === 1 ? { order: op.text } : { title: op.text }
  return { kind: 'item.edit', itemId, fields }
}

function changeFor(kind: Kind, op: Op): DocumentChange {
  return kind === 'cal' ? eventChange(op) : itemChange(op)
}

function docIdFor(kind: Kind): string {
  return kind === 'cal' ? 'cal' : LIST_DOC_ID
}

function read(doc: SharedDocument): unknown {
  return [doc.readCalendarEvents(), doc.readListItems()]
}

function baseUpdates(kind: Kind): Uint8Array[] {
  const origin = openCopy(docIdFor(kind), 'cli_base', MEMBER_A)
  return [0, 1].map((slot) =>
    origin.applyLocalChange(changeFor(kind, { copy: 0, slot, verb: 'create', text: 'base' })),
  )
}

function openCopies(kind: Kind, base: Uint8Array[]): SharedDocument[] {
  return SUFFIXES.map((suffix, index) => {
    const doc = openCopy(docIdFor(kind), `cli_${suffix}`, index === 0 ? MEMBER_A : MEMBER_B)
    deliver(doc, base)
    return doc
  })
}

function edit(
  kind: Kind,
  ops: Op[],
): { base: Uint8Array[]; copies: SharedDocument[]; sent: Uint8Array[] } {
  const base = baseUpdates(kind)
  const copies = openCopies(kind, base)
  const sent = ops.map(
    (op) => copies[op.copy]?.applyLocalChange(changeFor(kind, op)) ?? new Uint8Array(),
  )
  return { base, copies, sent }
}

function sync(copies: SharedDocument[], sent: Uint8Array[]): void {
  for (const doc of copies) deliver(doc, sent)
}

describe(`shared document properties (seed ${String(SEED)}, ${String(RUNS)} runs)`, () => {
  const params = { seed: SEED, numRuns: RUNS }

  it('ends equal on three copies after random concurrent edits', async () => {
    await fc.assert(
      fc.property(kindArb, opsArb, (kind, ops) => {
        const { copies, sent } = edit(kind, ops)
        sync(copies, sent)
        const [first, ...rest] = copies.map(read)
        for (const state of rest) expect(state).toEqual(first)
      }),
      params,
    )
  })

  it('ends equal when the same updates are applied twice', async () => {
    await fc.assert(
      fc.property(kindArb, opsArb, (kind, ops) => {
        const { copies, sent } = edit(kind, ops)
        const [once, twice] = copies
        if (!once || !twice) throw new Error('missing copy')
        deliver(once, sent)
        deliver(twice, sent)
        deliver(twice, sent)
        expect(read(twice)).toEqual(read(once))
      }),
      params,
    )
  })

  it('ends equal when the same updates are applied in any order', async () => {
    const keysArb = fc.array(fc.double({ noNaN: true }), { minLength: MAX_OPS, maxLength: MAX_OPS })
    await fc.assert(
      fc.property(kindArb, opsArb, keysArb, (kind, ops, keys) => {
        const { copies, sent } = edit(kind, ops)
        const [ordered, shuffled] = copies
        if (!ordered || !shuffled) throw new Error('missing copy')
        const permutation = sent
          .map((update, index) => ({ update, key: keys[index] ?? 0 }))
          .sort((left, right) => left.key - right.key)
          .map((entry) => entry.update)
        deliver(ordered, sent)
        deliver(shuffled, permutation)
        expect(read(shuffled)).toEqual(read(ordered))
      }),
      params,
    )
  })

  it('loads the same state from encodeState as from the full update history', async () => {
    await fc.assert(
      fc.property(kindArb, opsArb, (kind, ops) => {
        const { base, copies, sent } = edit(kind, ops)
        sync(copies, sent)
        const replayed = openCopy(docIdFor(kind), 'cli_replay', MEMBER_B)
        deliver(replayed, [...base, ...sent])
        const state = copies[0]?.encodeState()
        if (!state) throw new Error('missing copy')
        const loaded = createSharedDocument({
          docId: docIdFor(kind),
          clock: { now: () => '2026-03-01T00:00:00.000Z' },
          actor: { memberId: MEMBER_B, clientId: 'cli_loaded' },
          state,
        })
        expect(read(loaded)).toEqual(read(replayed))
      }),
      params,
    )
  })
})
