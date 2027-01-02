import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { toEventId, toMemberId, createSharedDocument } from '@family-hub/core'
import { buildCalendarEvent } from '@family-hub/core/testing'
import { describe, expect, it } from 'vitest'
import { appendDocumentUpdate } from '../src/index'
import { BY, CLIENT, NOW } from './document-fixtures'
import { createTestTable } from './create-test-table'
import { resolveEndpoint } from './endpoint'
import { newHouseholdId } from './test-ids'

const ctx = await createTestTable()
const API = resolve(import.meta.dirname, '../../../apps/api')

function run(
  args: string[],
  env: Record<string, string> = {},
): { status: number | null; output: string } {
  const result = spawnSync('pnpm', ['exec', 'tsx', 'scripts/backfill-entity-markers.ts', ...args], {
    cwd: API,
    encoding: 'utf8',
    env: {
      ...process.env,
      FH_TABLE_NAME: ctx.tableName,
      FH_REGION: 'us-east-1',
      FH_DYNAMODB_ENDPOINT: resolveEndpoint(),
      AWS_ACCESS_KEY_ID: 'local',
      AWS_SECRET_ACCESS_KEY: 'local',
      ...env,
    },
  })
  return { status: result.status, output: result.stdout + result.stderr }
}

async function seedEvent(householdId: string): Promise<void> {
  const document = createSharedDocument({
    docId: 'cal',
    clock: { now: () => NOW },
    actor: { memberId: toMemberId(BY), clientId: CLIENT },
  })
  const event = buildCalendarEvent({ id: toEventId('evt_01HZX3K9M2Q7R8S5T6V0W1XY2A') })
  await appendDocumentUpdate(ctx, householdId, {
    docId: 'cal',
    update: document.applyLocalChange({ kind: 'event.create', event }),
    by: BY,
    clientId: CLIENT,
    at: NOW,
    newRanges: [],
  })
}

describe('apps/api/scripts/backfill-entity-markers.ts', () => {
  it('is a dry run by default and applies only with --apply', async () => {
    await seedEvent(newHouseholdId())

    const dry = run([])
    const applied = run(['--apply'])
    const repeat = run(['--apply'])

    expect(dry.status).toBe(0)
    expect(dry.output).toContain('mode: dry run')
    expect(dry.output).toContain('missing: 1')
    expect(dry.output).toContain('written: 0')
    expect(applied.output).toContain('mode: apply')
    expect(applied.output).toContain('written: 1')
    expect(repeat.output).toContain('missing: 0')
    expect(repeat.output).toContain('written: 0')
  })

  it('stops when the table name or region is missing', () => {
    const result = run([], { FH_TABLE_NAME: '' })

    expect(result.status).not.toBe(0)
    expect(result.output).toContain('Set FH_TABLE_NAME and FH_REGION')
  })
})
