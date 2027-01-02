import type { Clock } from '@family-hub/core'
import { toMemberId } from '@family-hub/core'

export const LIST_DOC_ID = 'lst_01HZX3K9M2Q7R8S5T6V0W1XY2L'

export const ACTOR = {
  memberId: toMemberId('mem_01HZX3K9M2Q7R8S5T6V0W1XY2A'),
  clientId: 'cli_web',
}

export function fixedClock(): Clock {
  return { now: (): string => '2026-02-01T00:00:00.000Z' }
}
