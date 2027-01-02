import { z } from 'zod'
import { createSharedDocument } from './create-shared-document'
import { documentKindOf } from './document-kind'
import type { SharedDocument } from './shared-document'

const AuditValueSchema = z.json()

export type AuditValue = z.infer<typeof AuditValueSchema>

export interface FieldChange {
  entityId: string
  field: string
  oldValue: AuditValue
  newValue: AuditValue
}

const MAX_VALUE_LENGTH = 200
const IGNORED_FIELDS = new Set([
  'id',
  'createdAt',
  'createdBy',
  'lastChangedAt',
  'lastChangedBy',
  'deletedAt',
])
const REMOVED_FIELD = 'removed'
const EPOCH = new Date(0).toISOString()

type Entity = Record<string, unknown>

function copyOf(document: SharedDocument): SharedDocument {
  return createSharedDocument({
    docId: document.docId,
    clock: { now: () => EPOCH },
    actor: { memberId: null, clientId: 'audit' },
    state: document.encodeState(),
  })
}

function idOf(entity: object): string {
  return 'id' in entity ? String(entity.id) : ''
}

function entitiesOf(document: SharedDocument): Map<string, Entity> {
  const entities: object[] =
    documentKindOf(document.docId) === 'calendar'
      ? document.readCalendarEvents()
      : document.readListItems()
  return new Map(
    entities.map((entity) => [idOf(entity), Object.fromEntries(Object.entries(entity))]),
  )
}

function jsonOf(value: unknown): string {
  return JSON.stringify(value ?? null)
}

function cut(value: unknown): AuditValue {
  if (typeof value === 'string') return value.slice(0, MAX_VALUE_LENGTH)
  const json = jsonOf(value)
  if (json.length <= MAX_VALUE_LENGTH) return AuditValueSchema.parse(JSON.parse(json))
  return json.slice(0, MAX_VALUE_LENGTH)
}

function changesOf(entityId: string, before: Entity, after: Entity): FieldChange[] {
  return Object.keys(after)
    .filter((field) => !IGNORED_FIELDS.has(field))
    .filter((field) => jsonOf(before[field]) !== jsonOf(after[field]))
    .map((field) => ({
      entityId,
      field,
      oldValue: cut(before[field]),
      newValue: cut(after[field]),
    }))
}

function removalOf(entityId: string, last: Entity): FieldChange {
  const kept = Object.fromEntries(
    Object.entries(last).filter(([field]) => !IGNORED_FIELDS.has(field)),
  )
  return { entityId, field: REMOVED_FIELD, oldValue: cut(jsonOf(kept)), newValue: null }
}

function byEntityThenField(left: FieldChange, right: FieldChange): number {
  return left.entityId.localeCompare(right.entityId) || left.field.localeCompare(right.field)
}

export function describeDocumentChanges(input: {
  before: SharedDocument
  update: Uint8Array
}): FieldChange[] {
  const { before, update } = input
  const after = copyOf(before)
  after.applyRemoteUpdate(update)
  const previous = entitiesOf(before)
  const current = entitiesOf(after)
  const removals = [...previous]
    .filter(([entityId]) => !current.has(entityId))
    .map(([entityId, last]) => removalOf(entityId, last))
  return [...current]
    .flatMap(([entityId, entity]) => changesOf(entityId, previous.get(entityId) ?? {}, entity))
    .concat(removals)
    .sort(byEntityThenField)
}
