import * as Y from 'yjs'
import { isEventId, isListItemId, type EventId, type ListItemId } from '../domain/event-id'
import type { MemberId } from '../domain/ids'
import type { DocumentKind } from './document-kind'
import {
  DOCUMENT_RULES,
  idKey,
  type ChangedValue,
  type DeleteRange,
  type DocumentPrincipal,
  type ExistingEntity,
  type IdRange,
  type OriginRange,
  type RejectReason,
} from './document-rules'

export type {
  DocumentPrincipal,
  ExistingEntity,
  IdRange,
  OriginRange,
  RejectReason,
} from './document-rules'

export type CheckDocumentChangeResult =
  { ok: true; newRanges: OriginRange[] } | { ok: false; reason: RejectReason }

export interface CheckDocumentChangeInput {
  principal: DocumentPrincipal
  update: Uint8Array
  lookupOrigins: (ids: IdRange[]) => Promise<(OriginRange | null)[]>
  lookupExisting: (ids: (EventId | ListItemId)[]) => Promise<(ExistingEntity | null)[]>
}

interface Resolved {
  entityId: EventId | ListItemId
  field: string | null
  owner: MemberId | null
  entityCreated: boolean
}

class Rejected extends Error {
  constructor(readonly reason: RejectReason) {
    super(reason)
  }
}

const ROOT_KINDS: Record<string, DocumentKind> = { events: 'calendar', items: 'list' }
const MAX_DEPTH = 64
const MAX_ITEM_LENGTH = 10_000

function isId(value: unknown): value is IdRange {
  return (
    typeof value === 'object' &&
    value !== null &&
    'client' in value &&
    'clock' in value &&
    typeof value.client === 'number' &&
    typeof value.clock === 'number'
  )
}

function kindOfEntity(entityId: string): DocumentKind {
  if (isEventId(entityId)) return 'calendar'
  if (isListItemId(entityId)) return 'list'
  throw new Rejected('invalid_document')
}

function entityFromKey(kind: DocumentKind, key: unknown): EventId | ListItemId {
  if (typeof key === 'string' && kind === 'calendar' && isEventId(key)) return key
  if (typeof key === 'string' && kind === 'list' && isListItemId(key)) return key
  throw new Rejected('invalid_document')
}

function decode(update: Uint8Array): ReturnType<typeof Y.decodeUpdate> {
  try {
    return Y.decodeUpdate(update)
  } catch {
    throw new Rejected('invalid_document')
  }
}

function localItems(structs: ReturnType<typeof Y.decodeUpdate>['structs']): Y.Item[] {
  return structs.map((struct) => {
    if (!(struct instanceof Y.Item) || struct.length < 1 || struct.length > MAX_ITEM_LENGTH)
      throw new Rejected('invalid_document')
    return struct
  })
}

type LocalIndex = (ref: IdRange) => Y.Item | undefined

function indexLocal(items: Y.Item[]): LocalIndex {
  const byClient = new Map<number, Y.Item[]>()
  for (const item of items) {
    byClient.set(item.id.client, [...(byClient.get(item.id.client) ?? []), item])
  }
  for (const list of byClient.values()) list.sort((a, b) => a.id.clock - b.id.clock)
  return (ref) => {
    const list = byClient.get(ref.client) ?? []
    let low = 0
    let high = list.length - 1
    while (low <= high) {
      const mid = (low + high) >> 1
      const item = list[mid]
      if (!item) return undefined
      if (ref.clock < item.id.clock) high = mid - 1
      else if (ref.clock >= item.id.clock + item.length) low = mid + 1
      else return item
    }
    return undefined
  }
}

function externalIds(items: Y.Item[], local: LocalIndex): IdRange[] {
  const wanted = new Map<string, IdRange>()
  for (const item of items) {
    const refs = [item.origin, isId(item.parent) ? item.parent : null]
    for (const ref of refs) {
      if (ref && !local(ref)) {
        wanted.set(idKey(ref.client, ref.clock), { client: ref.client, clock: ref.clock })
      }
    }
  }
  return [...wanted.values()]
}

function fromRange(range: OriginRange | null | undefined, id: IdRange): Resolved {
  const field = range?.fields[id.clock - range.clock]
  if (!range || id.client !== range.client || field === undefined) {
    throw new Rejected('unknown_origin')
  }
  return { entityId: range.eventId, field, owner: range.owner, entityCreated: false }
}

function resolveAll(
  items: Y.Item[],
  local: LocalIndex,
  external: Map<string, Resolved>,
  principal: DocumentPrincipal,
): Map<Y.Item, Resolved> {
  const done = new Map<Y.Item, Resolved>()

  const reference = (ref: IdRange, depth: number): Resolved => {
    const item = local(ref)
    if (item) return resolveItem(item, depth + 1)
    const found = external.get(idKey(ref.client, ref.clock))
    if (!found) throw new Rejected('unknown_origin')
    return found
  }

  const resolveItem = (item: Y.Item, depth: number): Resolved => {
    const known = done.get(item)
    if (known) return known
    if (depth > MAX_DEPTH) throw new Rejected('invalid_document')
    const resolved = resolveFresh(item, depth)
    done.set(item, resolved)
    return resolved
  }

  const resolveFresh = (item: Y.Item, depth: number): Resolved => {
    if (item.origin) return reference(item.origin, depth)
    const parent: unknown = item.parent
    if (typeof parent === 'string') {
      const kind = ROOT_KINDS[parent]
      if (!kind) throw new Rejected('invalid_document')
      const entityId = entityFromKey(kind, item.parentSub)
      return { entityId, field: null, owner: principal.memberId, entityCreated: true }
    }
    if (!isId(parent)) throw new Rejected('invalid_document')
    const holder = reference(parent, depth)
    if (holder.field !== null) return holder
    if (item.parentSub === null) throw new Rejected('invalid_document')
    return { ...holder, field: item.parentSub }
  }

  for (const item of items) resolveItem(item, 0)
  return done
}

function writesDeletedFlag(item: Y.Item, resolved: Resolved): { marks: boolean; undoes: boolean } {
  if (resolved.field !== 'deleted') return { marks: false, undoes: false }
  const marks = item.content.getContent()[0] === true
  return { marks, undoes: !marks }
}

function buildRanges(resolved: Map<Y.Item, Resolved>): OriginRange[] {
  const ordered = [...resolved.entries()].sort(
    ([a], [b]) => a.id.client - b.id.client || a.id.clock - b.id.clock,
  )
  const ranges: OriginRange[] = []
  for (const [item, value] of ordered) {
    const last = ranges.at(-1)
    const fields = Array.from({ length: item.length }, () => value.field)
    if (
      last &&
      last.client === item.id.client &&
      last.clock + last.length === item.id.clock &&
      last.eventId === value.entityId &&
      last.owner === value.owner
    ) {
      last.length += item.length
      last.fields.push(...fields)
    } else {
      ranges.push({
        client: item.id.client,
        clock: item.id.clock,
        length: item.length,
        fields,
        eventId: value.entityId,
        owner: value.owner,
      })
    }
  }
  return ranges
}

function writtenOrigins(items: Y.Item[]): Set<string> {
  const written = new Set<string>()
  for (const item of items) {
    if (item.origin) written.add(idKey(item.origin.client, item.origin.clock))
    for (let offset = 1; offset < item.length; offset += 1) {
      written.add(idKey(item.id.client, item.id.clock + offset - 1))
    }
  }
  return written
}

function deleteRanges(ds: ReturnType<typeof Y.decodeUpdate>['ds']): DeleteRange[] {
  return [...ds.clients.entries()].flatMap(([client, entries]) =>
    entries.map((entry) => ({ client, clock: entry.clock, length: entry.len })),
  )
}

function singleKind(values: ChangedValue[]): DocumentKind | null {
  const kinds = new Set(values.map((value) => kindOfEntity(value.entityId)))
  if (kinds.size > 1) throw new Rejected('invalid_document')
  return kinds.values().next().value ?? null
}

async function lookupExisting(
  resolved: Map<Y.Item, Resolved>,
  lookup: CheckDocumentChangeInput['lookupExisting'],
): Promise<Map<string, ExistingEntity>> {
  const created = new Set<EventId | ListItemId>()
  for (const value of resolved.values()) if (value.entityCreated) created.add(value.entityId)
  const ids = [...created]
  const found = ids.length > 0 ? await lookup(ids) : []
  const existing = new Map<string, ExistingEntity>()
  ids.forEach((id, index) => {
    const prior = found[index]
    if (prior) existing.set(id, prior)
  })
  return existing
}

async function evaluate(input: CheckDocumentChangeInput): Promise<OriginRange[]> {
  const { structs, ds } = decode(input.update)
  const items = localItems(structs)
  const local = indexLocal(items)
  const wanted = externalIds(items, local)
  const found = wanted.length > 0 ? await input.lookupOrigins(wanted) : []
  const external = new Map<string, Resolved>()
  wanted.forEach((id, index) => {
    external.set(idKey(id.client, id.clock), fromRange(found[index], id))
  })
  const resolved = resolveAll(items, local, external, input.principal)
  const existing = await lookupExisting(resolved, input.lookupExisting)
  const values = [...resolved.entries()].map(([item, value]) => {
    const flag = writesDeletedFlag(item, value)
    return { ...value, marksDeleted: flag.marks, undeletes: flag.undoes }
  })
  const context = {
    principal: input.principal,
    kind: singleKind(values),
    values,
    deleteSet: deleteRanges(ds),
    writtenOrigins: writtenOrigins(items),
    existing,
  }
  for (const rule of DOCUMENT_RULES) {
    const reason = rule(context)
    if (reason) throw new Rejected(reason)
  }
  return buildRanges(resolved)
}

export async function checkDocumentChange(
  input: CheckDocumentChangeInput,
): Promise<CheckDocumentChangeResult> {
  try {
    return { ok: true, newRanges: await evaluate(input) }
  } catch (error) {
    if (error instanceof Rejected) return { ok: false, reason: error.reason }
    throw error
  }
}
