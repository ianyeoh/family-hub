import * as Y from 'yjs'
import { describe, expect, it } from 'vitest'
import { buildCalendarEvent } from '../testing/build-calendar-event'
import { adult, create, eventId, indexOf, noExisting } from '../testing/check-fixtures'
import { MEMBER_A, openCopy } from '../testing/document-copies'
import {
  checkDocumentChange,
  type CheckDocumentChangeResult,
  type DocumentPrincipal,
  type OriginRange,
} from './check-document-change'
import { eventEntry, rawChange } from './raw-document-edit'
import type { SharedDocument } from './shared-document'

function check(
  who: DocumentPrincipal,
  update: Uint8Array,
  ranges: OriginRange[],
): Promise<CheckDocumentChangeResult> {
  return checkDocumentChange({
    principal: who,
    update,
    lookupOrigins: indexOf(ranges),
    lookupExisting: noExisting,
  })
}

async function seeded(who: DocumentPrincipal = adult): Promise<{
  doc: SharedDocument
  ranges: OriginRange[]
}> {
  const doc = openCopy('cal', 'cli_a', MEMBER_A)
  const ranges = await create(doc, who, { kind: 'event.create', event: buildCalendarEvent() })
  return { doc, ranges }
}

function varUint(value: number): number[] {
  const bytes: number[] = []
  let rest = value
  while (rest >= 128) {
    bytes.push((rest % 128) + 128)
    rest = Math.floor(rest / 128)
  }
  return [...bytes, rest]
}

function text(value: string): number[] {
  const encoded = Array.from(value, (character) => character.charCodeAt(0))
  return [...varUint(encoded.length), ...encoded]
}

describe('F6 document change check: deletions', () => {
  async function withTwoTags(): Promise<{ doc: SharedDocument; ranges: OriginRange[] }> {
    const { doc, ranges } = await seeded()
    const steps = [
      (raw: Y.Doc): void => {
        eventEntry(raw).set('tags', new Y.Array<unknown>())
      },
      (raw: Y.Doc): void => {
        tags(raw).push(['a'])
      },
      (raw: Y.Doc): void => {
        tags(raw).push(['c'])
      },
    ]
    let known = ranges
    for (const step of steps) {
      const update = rawChange(doc, step)
      const result = await check(adult, update, known)
      if (!result.ok) throw new Error(`setup refused: ${result.reason}`)
      known = [...known, ...result.newRanges]
      doc.applyRemoteUpdate(update)
    }
    return { doc, ranges: known }
  }

  function tags(raw: Y.Doc): Y.Array<unknown> {
    const found = eventEntry(raw).get('tags')
    if (!(found instanceof Y.Array)) throw new Error('missing tags')
    return found
  }

  it('refuses a delete set that names other ids than the ones written over', async () => {
    const { doc, ranges } = await withTwoTags()
    const update = rawChange(doc, (raw) => {
      raw.transact(() => {
        tags(raw).push(['b'])
        tags(raw).delete(0, 1)
      })
    })

    const result = await check(adult, update, ranges)

    expect(result).toEqual({ ok: false, reason: 'delete_not_allowed' })
  })

  it('refuses a delete range far longer than the writes without expanding it', async () => {
    const update = new Uint8Array([0, 1, 77, 1, 0, ...varUint(2 ** 33)])

    const result = await check(adult, update, [])

    expect(result).toEqual({ ok: false, reason: 'delete_not_allowed' })
  })

  it('refuses setting deleted back to false on a deleted event', async () => {
    const { doc, ranges } = await seeded()
    const deletion = doc.applyLocalChange({ kind: 'event.delete', eventId })
    const deleted = await check(adult, deletion, ranges)
    if (!deleted.ok) throw new Error('setup refused')
    const update = rawChange(doc, (raw) => {
      eventEntry(raw).set('deleted', false)
    })

    const result = await check(adult, update, [...ranges, ...deleted.newRanges])

    expect(result).toEqual({ ok: false, reason: 'delete_not_allowed' })
  })
})

describe('F6 document change check: malformed updates', () => {
  it('refuses an origin chain across more clients than the depth limit', async () => {
    const { doc, ranges } = await seeded()
    const base = doc.encodeState()
    let state = base
    const steps: Uint8Array[] = []
    for (let client = 1; client <= 70; client += 1) {
      const raw = new Y.Doc()
      raw.clientID = client
      Y.applyUpdate(raw, state)
      raw.on('update', (update: Uint8Array) => steps.push(update))
      eventEntry(raw).set('title', `t${String(client)}`)
      state = Y.encodeStateAsUpdate(raw)
    }

    const result = await check(adult, Y.mergeUpdates(steps), ranges)

    expect(result).toEqual({ ok: false, reason: 'invalid_document' })
  })

  it('refuses one item that carries more values than the item limit', async () => {
    const { doc, ranges } = await seeded()
    const update = rawChange(doc, (raw) => {
      raw.transact(() => {
        const list = new Y.Array<number>()
        eventEntry(raw).set('tags', list)
        list.push(Array.from({ length: 10_001 }, () => 1))
      })
    })

    const result = await check(adult, update, ranges)

    expect(result).toEqual({ ok: false, reason: 'invalid_document' })
  })

  it('refuses an item that carries no values', async () => {
    const item = [8 + 32, 1, ...text('events'), ...text(eventId), 0]
    const update = new Uint8Array([1, 1, 77, 0, ...item, 0])

    const result = await check(adult, update, [])

    expect(result).toEqual({ ok: false, reason: 'invalid_document' })
  })

  it('refuses an origin range that belongs to another client', async () => {
    const { doc, ranges } = await seeded()
    const otherClient = ranges.map((range) => ({ ...range, client: range.client + 1 }))

    const result = await checkDocumentChange({
      principal: adult,
      update: doc.applyLocalChange({ kind: 'event.edit', eventId, fields: { title: 'x' } }),
      lookupOrigins: (ids) => Promise.resolve(ids.map(() => otherClient[0] ?? null)),
      lookupExisting: noExisting,
    })

    expect(result).toEqual({ ok: false, reason: 'unknown_origin' })
  })
})
