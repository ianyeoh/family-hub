import {
  createIdGenerator,
  createSharedDocument,
  toEventId,
  toMemberId,
  type DocumentPrincipal,
} from '@family-hub/core'
import { buildCalendarEvent } from '@family-hub/core/testing'
import { describe, it } from 'vitest'
import { appendCheckedUpdate, appendDocumentUpdate, compactDocument } from '../src/index'
import { appendEvents } from './compaction-fixtures'
import { BY, CLIENT, NOW, appendInput } from './document-fixtures'
import { createTestTable } from './create-test-table'
import { newHouseholdId } from './test-ids'

const SIZES = [500, 2000]
const WARMUP = 3
const SAMPLES = Number(process.env['FH_MEASURE_SAMPLES'] ?? 30)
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

async function timed(run: () => Promise<unknown>): Promise<number> {
  const startedAt = performance.now()
  await run()
  return performance.now() - startedAt
}

function percentile(samples: number[], fraction: number): number {
  const sorted = [...samples].sort((a, b) => a - b)
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * fraction) - 1)] ?? 0
}

async function sample(run: () => Promise<unknown>): Promise<string> {
  const durations: number[] = []
  for (let index = 0; index < WARMUP + SAMPLES; index += 1) {
    const duration = await timed(run)
    if (index >= WARMUP) durations.push(duration)
  }
  return `p50 ${percentile(durations, 0.5).toFixed(0)} ms, p95 ${percentile(durations, 0.95).toFixed(0)} ms`
}

describe.skipIf(process.env['FH_MEASURE_CREATE'] !== '1')('F11 create latency', () => {
  it.each(SIZES)(
    'measures a create on a calendar of %i events',
    { timeout: 600_000 },
    async (size) => {
      const householdId = newHouseholdId()
      await appendEvents(ctx, householdId, size)
      await compactDocument(
        { householdId, docId: 'cal', force: true },
        { ctx, clock: { now: () => NOW } },
      )
      const checked = (existence: 'load' | 'marker') => async (): Promise<unknown> =>
        await appendCheckedUpdate(ctx, householdId, {
          docId: 'cal',
          update: createUpdate(),
          principal,
          by: BY,
          clientId: CLIENT,
          at: NOW,
          existence,
        })
      const plain = async (): Promise<number> =>
        await appendDocumentUpdate(ctx, householdId, appendInput('cal'))

      process.stdout.write(`${String(size)} events, load: ${await sample(checked('load'))}\n`)
      process.stdout.write(`${String(size)} events, marker: ${await sample(checked('marker'))}\n`)
      process.stdout.write(`${String(size)} events, plain append: ${await sample(plain)}\n`)
    },
  )
})
