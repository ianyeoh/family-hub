import type * as Y from 'yjs'
import { toMemberId, type MemberId } from '../domain/ids'

export function readString(entry: Y.Map<unknown>, key: string): string {
  const value = entry.get(key)
  return typeof value === 'string' ? value : ''
}

export function readNullableString(entry: Y.Map<unknown>, key: string): string | null {
  const value = entry.get(key)
  return typeof value === 'string' ? value : null
}

export function readBoolean(entry: Y.Map<unknown>, key: string): boolean {
  return entry.get(key) === true
}

export function readMember(entry: Y.Map<unknown>, key: string): MemberId {
  return toMemberId(readString(entry, key))
}

export function readNullableMember(entry: Y.Map<unknown>, key: string): MemberId | null {
  const value = readNullableString(entry, key)
  return value === null ? null : toMemberId(value)
}
