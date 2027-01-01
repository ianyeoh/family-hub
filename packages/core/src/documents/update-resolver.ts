import type * as Y from 'yjs'
import { isEventId, isListItemId, type EventId, type ListItemId } from '../domain/event-id'
import type { MemberId } from '../domain/ids'
import { Rejected } from './document-rejection'
import type { DocumentKind } from './document-kind'
import { idKey, type DocumentPrincipal, type IdRange, type OriginRange } from './document-rules'
import { isId, type LocalIndex } from './update-items'

export interface Resolved {
  entityId: EventId | ListItemId
  field: string | null
  owner: MemberId | null
  entityCreated: boolean
}

interface ResolveContext {
  local: LocalIndex
  external: Map<string, Resolved>
  principal: DocumentPrincipal
  done: Map<Y.Item, Resolved>
}

const ROOT_KINDS: Record<string, DocumentKind> = { events: 'calendar', items: 'list' }
const MAX_DEPTH = 64

function entityFromKey(kind: DocumentKind, key: unknown): EventId | ListItemId {
  if (typeof key === 'string' && kind === 'calendar' && isEventId(key)) return key
  if (typeof key === 'string' && kind === 'list' && isListItemId(key)) return key
  throw new Rejected('invalid_document')
}

export function fromRange(range: OriginRange | null | undefined, id: IdRange): Resolved {
  const field = range?.fields[id.clock - range.clock]
  if (!range || id.client !== range.client || field === undefined) {
    throw new Rejected('unknown_origin')
  }
  return { entityId: range.eventId, field, owner: range.owner, entityCreated: false }
}

function resolveReference(context: ResolveContext, ref: IdRange, depth: number): Resolved {
  const item = context.local(ref)
  if (item) return resolveItem(context, item, depth + 1)
  const found = context.external.get(idKey(ref.client, ref.clock))
  if (!found) throw new Rejected('unknown_origin')
  return found
}

function resolveRoot(context: ResolveContext, root: string, key: unknown): Resolved {
  const kind = ROOT_KINDS[root]
  if (!kind) throw new Rejected('invalid_document')
  const entityId = entityFromKey(kind, key)
  return { entityId, field: null, owner: context.principal.memberId, entityCreated: true }
}

function resolveNested(context: ResolveContext, item: Y.Item, depth: number): Resolved {
  if (!isId(item.parent)) throw new Rejected('invalid_document')
  const holder = resolveReference(context, item.parent, depth)
  if (holder.field !== null) return holder
  if (item.parentSub === null) throw new Rejected('invalid_document')
  return { ...holder, field: item.parentSub }
}

function resolveFresh(context: ResolveContext, item: Y.Item, depth: number): Resolved {
  if (item.origin) return resolveReference(context, item.origin, depth)
  const parent: unknown = item.parent
  if (typeof parent === 'string') return resolveRoot(context, parent, item.parentSub)
  return resolveNested(context, item, depth)
}

function checkNeighbour(
  context: ResolveContext,
  item: Y.Item,
  resolved: Resolved,
  depth: number,
): void {
  if (!item.rightOrigin) return
  const neighbour = resolveReference(context, item.rightOrigin, depth)
  if (neighbour.entityId !== resolved.entityId) throw new Rejected('not_permitted')
  if (neighbour.field !== resolved.field) throw new Rejected('invalid_document')
}

function resolveItem(context: ResolveContext, item: Y.Item, depth: number): Resolved {
  const known = context.done.get(item)
  if (known) return known
  if (depth > MAX_DEPTH) throw new Rejected('invalid_document')
  const resolved = resolveFresh(context, item, depth)
  checkNeighbour(context, item, resolved, depth)
  context.done.set(item, resolved)
  return resolved
}

export function resolveAll(
  items: Y.Item[],
  local: LocalIndex,
  external: Map<string, Resolved>,
  principal: DocumentPrincipal,
): Map<Y.Item, Resolved> {
  const context: ResolveContext = { local, external, principal, done: new Map() }
  for (const item of items) resolveItem(context, item, 0)
  return context.done
}
