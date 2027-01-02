import {
  createIdGenerator,
  createSharedDocument,
  toEventId,
  toMemberId,
  type DocumentPrincipal,
} from '@family-hub/core'
import { buildCalendarEvent, mergeUpdates } from '@family-hub/core/testing'
import { describe, expect, it } from 'vitest'
import { appendCheckedUpdate } from '../src/index'
import { BY, CLIENT, NOW } from './document-fixtures'
import { createTestTable } from './create-test-table'
import { newHouseholdId } from './test-ids'

const ctx = await createTestTable()
const ids = createIdGenerator({ now: () => NOW }, Math.random)
const principal: DocumentPrincipal = {
  permissions: ['event:create'],
  memberId: toMemberId(BY),
  kind: 'member',
}

const baseInput = { docId: 'cal', principal, by: BY, clientId: CLIENT, at: NOW }

function createsUpdate(count: number): Uint8Array {
  const document = createSharedDocument({
    docId: 'cal',
    clock: { now: () => NOW },
    actor: { memberId: toMemberId(BY), clientId: ids.newId('cli') },
  })
  return mergeUpdates(
    Array.from({ length: count }, () => {
      const event = buildCalendarEvent({ id: toEventId(ids.newId('evt')) })
      return document.applyLocalChange({ kind: 'event.create', event })
    }),
  )
}

const LIMITS = { load: 98, marker: 49 } as const

describe('F11 creates in one update', () => {
  it.each(['load', 'marker'] as const)(
    'stores the most creates that fit in one transaction when the check is by %s',
    async (existence) => {
      const result = await appendCheckedUpdate(ctx, newHouseholdId(), {
        ...baseInput,
        update: createsUpdate(LIMITS[existence]),
        existence,
      })

      expect(result.ok).toBe(true)
    },
  )

  it.each(['load', 'marker'] as const)(
    'refuses one create more than fits when the check is by %s',
    async (existence) => {
      await expect(
        appendCheckedUpdate(ctx, newHouseholdId(), {
          ...baseInput,
          update: createsUpdate(LIMITS[existence] + 1),
          existence,
        }),
      ).rejects.toMatchObject({ code: 'DOCUMENT_TOO_LARGE' })
    },
  )
})
