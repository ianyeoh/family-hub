import { AppError } from '@family-hub/core'

export type Item = Record<string, unknown>

function malformed(field: string): never {
  throw new AppError('INTERNAL', { field, issue: 'malformed_item' })
}

export function readString(item: Item, field: string): string {
  const value = item[field]
  return typeof value === 'string' ? value : malformed(field)
}

export function readNullableString(item: Item, field: string): string | null {
  const value = item[field]
  if (value === null || value === undefined) return null
  return typeof value === 'string' ? value : malformed(field)
}

export function readWeekStart(item: Item, field: string): 0 | 1 {
  const value = item[field]
  if (value === 0) return 0
  return value === 1 ? 1 : malformed(field)
}

export function readOf<T extends string>(
  item: Item,
  field: string,
  guard: (value: string) => value is T,
): T {
  const value = readString(item, field)
  return guard(value) ? value : malformed(field)
}

export function readNumber(item: Item, field: string): number {
  const value = item[field]
  return typeof value === 'number' ? value : malformed(field)
}

export function readBytes(item: Item, field: string): Uint8Array {
  const value = item[field]
  return value instanceof Uint8Array ? value : malformed(field)
}

export function readNullableStringList(item: Item, field: string): (string | null)[] {
  const value = item[field]
  if (!Array.isArray(value)) return malformed(field)
  return value.map((entry: unknown) => {
    if (entry === null || typeof entry === 'string') return entry
    return malformed(field)
  })
}
