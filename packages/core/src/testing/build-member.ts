import { toMemberId } from '../domain/ids'
import type { Member } from '../domain/member'
import { buildHousehold } from './build-household'

export function buildMember(overrides: Partial<Member> = {}): Member {
  return {
    id: toMemberId('mem_01HZX3K9M2Q7R8S5T6V0W1XY2A'),
    householdId: buildHousehold().id,
    userId: 'user-sub-1',
    role: 'adult',
    createdAt: '2026-01-01T00:00:00.000Z',
    removedAt: null,
    ...overrides,
  }
}
