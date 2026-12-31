import { toHouseholdId } from '../domain/ids'
import type { Household } from '../domain/household'

export function buildHousehold(overrides: Partial<Household> = {}): Household {
  return {
    id: toHouseholdId('hh_01HZX3K9M2Q7R8S5T6V0W1XY2Z'),
    name: 'The Smiths',
    homeTz: 'Australia/Sydney',
    weekStartsOn: 1,
    createdAt: '2026-01-01T00:00:00.000Z',
    deleteRequestedAt: null,
    purgeAt: null,
    ...overrides,
  }
}
