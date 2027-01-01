import { describe, expect, it } from 'vitest'
import { syncDueKey, syncStateKey } from './sync-keys'

const HH = 'hh_01HZX3K9M2Q7R8S5T6V0W1XY2A'
const CON = 'con_01HZX3K9M2Q7R8S5T6V0W1XY2A'

describe('FH-75 sync keys', () => {
  it('syncStateKey encodes the remote calendar id into the sort key', () => {
    expect(syncStateKey(HH, CON, 'a/b c@x.com')).toEqual({
      pk: `HH#${HH}`,
      sk: `SYNC#${CON}#a%2Fb%20c%40x.com`,
    })
  })

  it('syncStateKey refuses an empty remote calendar id and a bad connection id', () => {
    expect(() => syncStateKey(HH, CON, '')).toThrow()
    expect(() => syncStateKey(HH, 'con_x', 'home')).toThrow()
  })

  it('syncDueKey floors nextActionAt to the 5-minute window in UTC', () => {
    expect(syncDueKey(HH, CON, '2027-01-01T16:39:59.999Z')).toEqual({
      gsi2pk: 'SYNCDUE#202701011635',
      gsi2sk: `HH#${HH}#${CON}`,
    })
  })

  it('syncDueKey keeps a time on the window edge and rolls the day in UTC', () => {
    expect(syncDueKey(HH, CON, '2027-01-01T16:40:00.000Z').gsi2pk).toBe('SYNCDUE#202701011640')
    expect(syncDueKey(HH, CON, '2026-12-31T23:59:00.000Z').gsi2pk).toBe('SYNCDUE#202612312355')
  })

  it('syncDueKey refuses a time that is not an instant', () => {
    expect(() => syncDueKey(HH, CON, 'tomorrow')).toThrow()
    expect(() => syncDueKey(HH, CON, '2027-01-01T01:02:00.000+02:00')).toThrow()
  })
})
