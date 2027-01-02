import { test } from 'node:test'
import assert from 'node:assert/strict'
import { describePlan, planMigration } from './migrate-roles.mjs'

const row = (householdId, memberId, role, removedAt = null) => ({
  key: { pk: householdId, sk: memberId },
  householdId,
  memberId,
  role,
  removedAt,
})

test('renames adult to admin and child to member', () => {
  const plan = planMigration([row('hh1', 'm1', 'adult'), row('hh1', 'm2', 'child')])
  assert.deepEqual(plan.blocked, [])
  assert.deepEqual(
    plan.updates.map((update) => [update.memberId, update.from, update.to]),
    [
      ['m1', 'adult', 'admin'],
      ['m2', 'child', 'member'],
    ],
  )
})

test('plans nothing for rows that already hold the new roles', () => {
  const plan = planMigration([row('hh1', 'm1', 'admin'), row('hh1', 'm2', 'member')])
  assert.deepEqual(plan, { updates: [], blocked: [] })
})

test('blocks on a guest row and names it', () => {
  const plan = planMigration([row('hh1', 'm1', 'adult'), row('hh1', 'm2', 'guest')])
  assert.deepEqual(plan.blocked, [{ reason: 'guest', householdId: 'hh1', memberId: 'm2' }])
})

test('blocks on a role it does not know', () => {
  const plan = planMigration([row('hh1', 'm1', 'admin'), row('hh1', 'm2', 'owner')])
  assert.deepEqual(plan.blocked, [{ reason: 'unknown_role', householdId: 'hh1', memberId: 'm2' }])
})

test('blocks a household that would end with no active admin', () => {
  const plan = planMigration([
    row('hh1', 'm1', 'adult', '2026-01-01T00:00:00.000Z'),
    row('hh1', 'm2', 'child'),
    row('hh2', 'm3', 'adult'),
  ])
  assert.deepEqual(plan.blocked, [{ reason: 'no_admin', householdId: 'hh1' }])
})

test('describes counts, blocked rows and the mode', () => {
  const plan = planMigration([row('hh1', 'm1', 'adult'), row('hh1', 'm2', 'child')])
  assert.deepEqual(describePlan(plan, false), [
    'adult -> admin: 1',
    'child -> member: 1',
    'mode: dry run',
  ])
  assert.deepEqual(describePlan({ updates: [], blocked: [] }, true), [
    'nothing to change',
    'mode: apply',
  ])
})
