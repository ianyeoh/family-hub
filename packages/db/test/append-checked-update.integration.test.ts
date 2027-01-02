import {
  createIdGenerator,
  createSharedDocument,
  toEventId,
  toMemberId,
  type DocumentPrincipal,
} from '@family-hub/core'
import { buildCalendarEvent } from '@family-hub/core/testing'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { appendCheckedUpdate, loadDocumentState } from '../src/index'
import { BY, CLIENT, NOW } from './document-fixtures'
import { observeWrites } from './observe-writes'
import { createTestTable } from './create-test-table'
import { newHouseholdId } from './test-ids'

const ctx = await createTestTable()
const ids = createIdGenerator({ now: () => NOW }, Math.random)
const principal: DocumentPrincipal = {
  permissions: ['event:create'],
  memberId: toMemberId(BY),
  kind: 'member',
}

function createUpdate(eventId: string): Uint8Array {
  const document = createSharedDocument({
    docId: 'cal',
    clock: { now: () => NOW },
    actor: { memberId: toMemberId(BY), clientId: ids.newId('cli') },
  })
  const event = buildCalendarEvent({ id: toEventId(eventId) })
  return document.applyLocalChange({ kind: 'event.create', event })
}

function checkedInput(update: Uint8Array): Parameters<typeof appendCheckedUpdate>[2] {
  return { docId: 'cal', update, principal, by: BY, clientId: CLIENT, at: NOW }
}

describe('D4 checked append of a create', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('pauses with jitter before it retries a create that raced another append', async () => {
    const householdId = newHouseholdId()
    const racing = createUpdate(ids.newId('evt'))
    const mine = createUpdate(ids.newId('evt'))
    const { observed: wrapped } = observeWrites(ctx, async (write) => {
      if (write === 1) await appendCheckedUpdate(ctx, householdId, checkedInput(racing))
    })
    vi.spyOn(Math, 'random').mockReturnValue(0.5)
    const pauses = vi.spyOn(globalThis, 'setTimeout')

    await appendCheckedUpdate(wrapped, householdId, checkedInput(mine))

    expect(pauses.mock.calls.map(([, delayMs]) => delayMs)).toContain(25)
  })

  it('refuses a create whose id another create stored between the check and the write', async () => {
    const householdId = newHouseholdId()
    const eventId = ids.newId('evt')
    const { observed: wrapped } = observeWrites(ctx, async (write) => {
      if (write === 1) {
        await appendCheckedUpdate(ctx, householdId, checkedInput(createUpdate(eventId)))
      }
    })

    const result = await appendCheckedUpdate(
      wrapped,
      householdId,
      checkedInput(createUpdate(eventId)),
    )

    expect(result).toEqual({ ok: false, reason: 'not_permitted' })
    expect((await loadDocumentState(ctx, householdId, { docId: 'cal' })).seq).toBe(1)
  })

  it('stores a create of a new id after other appends moved the sequence', async () => {
    const householdId = newHouseholdId()
    const { observed: wrapped } = observeWrites(ctx, async (write) => {
      if (write === 1) {
        await appendCheckedUpdate(ctx, householdId, checkedInput(createUpdate(ids.newId('evt'))))
      }
    })

    const result = await appendCheckedUpdate(
      wrapped,
      householdId,
      checkedInput(createUpdate(ids.newId('evt'))),
    )

    expect(result.ok).toBe(true)
  })

  it('gives up with CONFLICT when the sequence moves on every attempt', async () => {
    const householdId = newHouseholdId()
    const { observed: wrapped, writes } = observeWrites(ctx, async () => {
      await appendCheckedUpdate(ctx, householdId, checkedInput(createUpdate(ids.newId('evt'))))
    })

    await expect(
      appendCheckedUpdate(wrapped, householdId, checkedInput(createUpdate(ids.newId('evt')))),
    ).rejects.toMatchObject({ code: 'CONFLICT' })

    expect(writes()).toBeGreaterThan(1)
  })

  it('refuses a repair-style create over an existing id', async () => {
    const householdId = newHouseholdId()
    const eventId = ids.newId('evt')
    await appendCheckedUpdate(ctx, householdId, checkedInput(createUpdate(eventId)))
    const repairer: DocumentPrincipal = {
      permissions: ['event:edit:any'],
      memberId: null,
      kind: 'device',
    }

    const result = await appendCheckedUpdate(ctx, householdId, {
      ...checkedInput(createUpdate(eventId)),
      principal: repairer,
    })

    expect(result.ok).toBe(false)
  })
})
