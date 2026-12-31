import { describe, expect, it } from 'vitest'
import { createIdGenerator } from './id-generator'
import { isEntityId } from './entity-id'

const fixedRandom = (): number => 0.5

const clockAt = (iso: string): { now: () => string } => ({ now: () => iso })

describe('createIdGenerator', () => {
  it('makes sortable ids from a fixed clock', () => {
    const earlier = createIdGenerator(clockAt('2026-01-01T00:00:00.000Z'), fixedRandom).newId('evt')
    const later = createIdGenerator(clockAt('2026-01-01T00:00:00.001Z'), fixedRandom).newId('evt')

    expect(isEntityId('evt', earlier)).toBe(true)
    expect(earlier < later).toBe(true)
  })

  it('makes the same id from the same clock and random source', () => {
    const clock = clockAt('2026-06-15T10:30:00.000Z')

    const first = createIdGenerator(clock, fixedRandom).newId('hh')
    const second = createIdGenerator(clock, fixedRandom).newId('hh')

    expect(first).toBe(second)
  })

  it('makes different ids when the random source changes', () => {
    const clock = clockAt('2026-06-15T10:30:00.000Z')

    const first = createIdGenerator(clock, () => 0).newId('hh')
    const second = createIdGenerator(clock, () => 0.99).newId('hh')

    expect(first).not.toBe(second)
  })
})
