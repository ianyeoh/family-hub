import { describe, expect, it } from 'vitest'
import { RealtimeMessageSchema } from './realtime-message'

const VALID = {
  v: 1,
  id: 'm1',
  type: 'entity.changed',
  at: '2027-01-02T00:00:00.000Z',
  hhId: 'hh_01JA0000000000000000000000',
  payload: { entity: 'list', id: 'lst_1', change: 'updated' },
}

describe('RealtimeMessageSchema', () => {
  it('accepts the envelope', () => {
    expect(RealtimeMessageSchema.parse(VALID)).toEqual(VALID)
  })

  it('rejects another version', () => {
    expect(RealtimeMessageSchema.safeParse({ ...VALID, v: 2 }).success).toBe(false)
  })

  it('rejects a missing household', () => {
    expect(RealtimeMessageSchema.safeParse({ ...VALID, hhId: undefined }).success).toBe(false)
  })

  it('rejects an empty type', () => {
    expect(RealtimeMessageSchema.safeParse({ ...VALID, type: '' }).success).toBe(false)
  })
})
