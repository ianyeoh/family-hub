import type { EventId, ListItemId } from '../domain/event-id'
import type { MemberId } from '../domain/ids'
import type { Permission } from '../permissions/permission'
import type { DocumentKind } from './document-kind'

export type RejectReason =
  'not_permitted' | 'protected_field' | 'delete_not_allowed' | 'unknown_origin' | 'invalid_document'

export interface DocumentPrincipal {
  permissions: Permission[]
  memberId: MemberId | null
  kind: 'member' | 'device'
}

export interface IdRange {
  client: number
  clock: number
}

export interface OriginRange {
  client: number
  clock: number
  length: number
  fields: (string | null)[]
  eventId: EventId | ListItemId
  owner: MemberId | null
}

export interface ChangedValue {
  entityId: EventId | ListItemId
  field: string | null
  owner: MemberId | null
  entityCreated: boolean
  marksDeleted: boolean
  undeletes: boolean
  reassigns: boolean
}

export interface DeleteRange {
  client: number
  clock: number
  length: number
}

export interface RuleContext {
  principal: DocumentPrincipal
  kind: DocumentKind | null
  values: ChangedValue[]
  deleteSet: DeleteRange[]
  writtenOrigins: Set<string>
  existing: Set<string>
}

export type DocumentRule = (context: RuleContext) => RejectReason | null

const PROTECTED_FIELDS: ReadonlySet<string> = new Set(['id', 'createdBy', 'createdAt'])

export function idKey(client: number, clock: number): string {
  return `${String(client)}:${String(clock)}`
}

function holds(principal: DocumentPrincipal, permission: Permission): boolean {
  return principal.permissions.includes(permission)
}

function ownsAll(principal: DocumentPrincipal, values: ChangedValue[]): boolean {
  return principal.memberId !== null && values.every((value) => value.owner === principal.memberId)
}

function groupByEntity(values: ChangedValue[]): ChangedValue[][] {
  const groups = new Map<string, ChangedValue[]>()
  for (const value of values) {
    groups.set(value.entityId, [...(groups.get(value.entityId) ?? []), value])
  }
  return [...groups.values()]
}

function needsOf(group: ChangedValue[]): { any: Permission; own: Permission } | 'create' {
  if (group.some((value) => value.entityCreated)) return 'create'
  return group.some((value) => value.marksDeleted)
    ? { any: 'event:delete:any', own: 'event:delete:own' }
    : { any: 'event:edit:any', own: 'event:edit:own' }
}

const protectedFieldRule: DocumentRule = ({ values }) =>
  values.some(
    (value) => !value.entityCreated && (value.field === null || PROTECTED_FIELDS.has(value.field)),
  )
    ? 'protected_field'
    : null

const deleteSetRule: DocumentRule = ({ deleteSet, writtenOrigins }) => {
  const total = deleteSet.reduce((sum, range) => sum + range.length, 0)
  if (total > writtenOrigins.size) return 'delete_not_allowed'
  const covered = deleteSet.every((range) =>
    Array.from({ length: range.length }, (_, offset) => range.clock + offset).every((clock) =>
      writtenOrigins.has(idKey(range.client, clock)),
    ),
  )
  return covered ? null : 'delete_not_allowed'
}

const reassignRule: DocumentRule = ({ principal, values }) =>
  values.some((value) => value.reassigns) && !holds(principal, 'event:edit:any')
    ? 'not_permitted'
    : null

const repeatedDeleteFlagRule: DocumentRule = ({ values }) => {
  const seen = new Set<string>()
  for (const value of values) {
    if (value.field !== 'deleted') continue
    if (seen.has(value.entityId)) return 'invalid_document'
    seen.add(value.entityId)
  }
  return null
}

const undeleteRule: DocumentRule = ({ values }) =>
  values.some((value) => !value.entityCreated && value.undeletes) ? 'delete_not_allowed' : null

const createOverExistingRule: DocumentRule = ({ values, existing }) =>
  values.some((value) => value.entityCreated && existing.has(value.entityId))
    ? 'not_permitted'
    : null

const calendarRule: DocumentRule = ({ kind, principal, values }) => {
  if (kind !== 'calendar') return null
  const allowed = groupByEntity(values).every((group) => {
    const needs = needsOf(group)
    if (needs === 'create') {
      return holds(principal, 'event:create')
    }
    return holds(principal, needs.any) || (holds(principal, needs.own) && ownsAll(principal, group))
  })
  return allowed ? null : 'not_permitted'
}

const listRule: DocumentRule = ({ kind, principal, values }) =>
  kind === 'list' && values.length > 0 && !holds(principal, 'list:edit') ? 'not_permitted' : null

export const DOCUMENT_RULES: DocumentRule[] = [
  protectedFieldRule,
  deleteSetRule,
  repeatedDeleteFlagRule,
  undeleteRule,
  reassignRule,
  createOverExistingRule,
  calendarRule,
  listRule,
]
