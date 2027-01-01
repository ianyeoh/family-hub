import * as Y from 'yjs'
import { AppError } from '../errors/app-error'
import type { IsoInstant } from '../domain/clock'

export type Stamper = (entry: Y.Map<unknown>) => IsoInstant

export function liveEntry(entries: Y.Map<Y.Map<unknown>>, id: string): Y.Map<unknown> | undefined {
  const entry = entries.get(id)
  return entry?.get('deleted') === true ? undefined : entry
}

const PROTECTED_FIELDS = ['createdBy', 'createdAt', 'deleted', 'deletedAt']

export function assertEditable(fields: Record<string, unknown>): void {
  const details = PROTECTED_FIELDS.filter((key) => key in fields).map((key) => ({
    path: `fields.${key}`,
    issue: 'not editable',
  }))
  if (details.length > 0) throw new AppError('VALIDATION_FAILED', details)
}

export function setFields(entry: Y.Map<unknown>, fields: Record<string, unknown>): void {
  for (const [key, value] of Object.entries(fields)) {
    entry.set(key, value)
  }
}

export function insertEntry(
  entries: Y.Map<Y.Map<unknown>>,
  id: string,
  fields: Record<string, unknown>,
): Y.Map<unknown> {
  const entry = new Y.Map<unknown>()
  entries.set(id, entry)
  setFields(entry, fields)
  return entry
}

export function markDeleted(entry: Y.Map<unknown>, stamp: Stamper): void {
  const at = stamp(entry)
  entry.set('deleted', true)
  entry.set('deletedAt', at)
}
