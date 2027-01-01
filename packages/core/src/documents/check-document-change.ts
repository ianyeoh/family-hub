import type * as Y from 'yjs'
import { isEventId, isListItemId, type EventId, type ListItemId } from '../domain/event-id'
import { isMemberId, type MemberId } from '../domain/ids'
import { Rejected } from './document-rejection'
import type { DocumentKind } from './document-kind'
import {
  DOCUMENT_RULES,
  idKey,
  type ChangedValue,
  type DocumentPrincipal,
  type ExistingEntity,
  type IdRange,
  type OriginRange,
  type RejectReason,
  type RuleContext,
} from './document-rules'
import { buildRanges, writtenOrigins } from './origin-ranges'
import { decode, deleteRanges, externalIds, indexLocal, localItems } from './update-items'
import { fromRange, resolveAll, type Resolved } from './update-resolver'

export type {
  DocumentPrincipal,
  ExistingEntity,
  IdRange,
  OriginRange,
  RejectReason,
} from './document-rules'

export interface Reassignment {
  eventId: EventId | ListItemId
  owner: MemberId | null
}

export type CheckDocumentChangeResult =
  | { ok: true; newRanges: OriginRange[]; reassigned: Reassignment[] }
  | { ok: false; reason: RejectReason }

export interface CheckDocumentChangeInput {
  principal: DocumentPrincipal
  update: Uint8Array
  lookupOrigins: (ids: IdRange[]) => Promise<(OriginRange | null)[]>
  lookupExisting: (ids: (EventId | ListItemId)[]) => Promise<(ExistingEntity | null)[]>
}

function kindOfEntity(entityId: string): DocumentKind {
  if (isEventId(entityId)) return 'calendar'
  if (isListItemId(entityId)) return 'list'
  throw new Rejected('invalid_document')
}

function singleKind(values: ChangedValue[]): DocumentKind | null {
  const kinds = new Set(values.map((value) => kindOfEntity(value.entityId)))
  if (kinds.size > 1) throw new Rejected('invalid_document')
  return kinds.values().next().value ?? null
}

function writesDeletedFlag(item: Y.Item, resolved: Resolved): { marks: boolean; undoes: boolean } {
  if (resolved.field !== 'deleted') return { marks: false, undoes: false }
  const marks = item.content.getContent()[0] === true
  return { marks, undoes: !marks }
}

function isReassignment(item: Y.Item, value: Resolved): boolean {
  return value.field === 'memberId' && !value.entityCreated && !item.deleted
}

function changedValues(resolved: Map<Y.Item, Resolved>): ChangedValue[] {
  return [...resolved.entries()].map(([item, value]) => {
    const flag = writesDeletedFlag(item, value)
    return {
      ...value,
      marksDeleted: flag.marks,
      undeletes: flag.undoes,
      reassigns: isReassignment(item, value),
    }
  })
}

function assignedOwner(item: Y.Item): MemberId | null {
  const assigned: unknown = item.content.getContent()[0]
  if (assigned === null) return null
  if (typeof assigned === 'string' && isMemberId(assigned)) return assigned
  throw new Rejected('invalid_document')
}

function applyReassignments(resolved: Map<Y.Item, Resolved>): Reassignment[] {
  const owners = new Map<EventId | ListItemId, MemberId | null>()
  for (const [item, value] of resolved) {
    if (isReassignment(item, value)) owners.set(value.entityId, assignedOwner(item))
  }
  for (const value of resolved.values()) {
    if (owners.has(value.entityId)) value.owner = owners.get(value.entityId) ?? null
  }
  return [...owners].map(([eventId, owner]) => ({ eventId, owner }))
}

async function resolveExternal(
  input: CheckDocumentChangeInput,
  wanted: IdRange[],
): Promise<Map<string, Resolved>> {
  const found = wanted.length > 0 ? await input.lookupOrigins(wanted) : []
  const external = new Map<string, Resolved>()
  wanted.forEach((id, index) => {
    external.set(idKey(id.client, id.clock), fromRange(found[index], id))
  })
  return external
}

async function findExistingEntities(
  resolved: Map<Y.Item, Resolved>,
  lookup: CheckDocumentChangeInput['lookupExisting'],
): Promise<Map<string, ExistingEntity>> {
  const created = new Set<EventId | ListItemId>()
  for (const value of resolved.values()) if (value.entityCreated) created.add(value.entityId)
  const ids = [...created]
  const found = ids.length > 0 ? await lookup(ids) : []
  if (found.length !== ids.length) throw new Rejected('invalid_document')
  const existing = new Map<string, ExistingEntity>()
  ids.forEach((id, index) => {
    const prior = found[index]
    if (prior) existing.set(id, prior)
  })
  return existing
}

function failingRule(context: RuleContext): RejectReason | null {
  for (const rule of DOCUMENT_RULES) {
    const reason = rule(context)
    if (reason) return reason
  }
  return null
}

async function evaluate(input: CheckDocumentChangeInput): Promise<CheckDocumentChangeResult> {
  const { structs, ds } = decode(input.update)
  const items = localItems(structs)
  const local = indexLocal(items)
  const external = await resolveExternal(input, externalIds(items, local))
  const resolved = resolveAll(items, local, external, input.principal)
  const values = changedValues(resolved)
  const reason = failingRule({
    principal: input.principal,
    kind: singleKind(values),
    values,
    deleteSet: deleteRanges(ds),
    writtenOrigins: writtenOrigins(items),
    existing: await findExistingEntities(resolved, input.lookupExisting),
  })
  if (reason) throw new Rejected(reason)
  const reassigned = applyReassignments(resolved)
  return { ok: true, newRanges: buildRanges(resolved), reassigned }
}

export async function checkDocumentChange(
  input: CheckDocumentChangeInput,
): Promise<CheckDocumentChangeResult> {
  try {
    return await evaluate(input)
  } catch (error) {
    if (error instanceof Rejected) return { ok: false, reason: error.reason }
    throw error
  }
}
