import { CROCKFORD_ALPHABET, ULID_LENGTH } from './crockford'
import type { IdPrefix } from './id-prefix'

const ULID_PATTERN = new RegExp(`^[${CROCKFORD_ALPHABET}]{${String(ULID_LENGTH)}}$`)

export function isEntityId(prefix: IdPrefix, value: string): boolean {
  const lead = `${prefix}_`
  return value.startsWith(lead) && ULID_PATTERN.test(value.slice(lead.length))
}
