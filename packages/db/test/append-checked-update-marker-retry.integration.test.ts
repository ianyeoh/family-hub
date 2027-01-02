import {
  createIdGenerator,
  createSharedDocument,
  toEventId,
  toMemberId,
  type DocumentPrincipal,
} from '@family-hub/core'
import { buildCalendarEvent } from '@family-hub/core/testing'
import { describe, expect, it } from 'vitest'
import { appendCheckedUpdate, loadDocumentState, type CheckedAppendInput } from '../src/index'
import { BY, CLIENT, NOW } from './document-fixtures'
import { createTestTable } from './create-test-table'
import { newHouseholdId } from './test-ids'

const INNER_ATTEMPTS = 4
const ctx = await createTestTable()
const ids = createIdGenerator({ now: () => NOW }, Math.random)
const principal: DocumentPrincipal = {
  permissions: ['event:create'],
  memberId: toMemberId(BY),
  kind: 'member',
}

function createUpdate(): Uint8Array {
  const document = createSharedDocument({
    docId: 'cal',
    clock: { now: () => NOW },
    actor: { memberId: toMemberId(BY), clientId: ids.newId('cli') },
  })
  const event = buildCalendarEvent({ id: toEventId(ids.newId('evt')) })
  return document.applyLocalChange({ kind: 'event.create', event })
}

function markerInput(): CheckedAppendInput {
  return {
    docId: 'cal',
    update: createUpdate(),
    principal,
    by: BY,
    clientId: CLIENT,
    at: NOW,
    existence: 'marker',
  }
}

function moveSequenceBeforeEachWrite(householdId: string, moves: number): void {
  let remaining = moves
  let isMoving = false
  ctx.client.middlewareStack.add(
    (next, context) =>
      async (args): ReturnType<typeof next> => {
        if (context.commandName !== 'TransactWriteItemsCommand' || isMoving || remaining === 0) {
          return next(args)
        }
        remaining -= 1
        isMoving = true
        await appendCheckedUpdate(ctx, householdId, markerInput())
        isMoving = false
        return next(args)
      },
    { step: 'initialize', name: 'moveSequenceBeforeEachWrite' },
  )
}

describe('F11 create existence check by marker retries', () => {
  it('stores a create when the sequence moves past every inner attempt', async () => {
    const householdId = newHouseholdId()
    moveSequenceBeforeEachWrite(householdId, INNER_ATTEMPTS)

    const result = await appendCheckedUpdate(ctx, householdId, markerInput())

    expect(result.ok).toBe(true)
    expect((await loadDocumentState(ctx, householdId, { docId: 'cal' })).seq).toBe(
      INNER_ATTEMPTS + 1,
    )
  })
})
