import { describe, expect, it } from 'vitest'
import { RECONNECT_DELAYS_SECONDS } from '../config/realtime-config'
import { reconnectDelayMs } from './reconnect-delay'

describe('reconnect delay', () => {
  it('lists 1, 2, 4, 8, 16 and 30 seconds', () => {
    expect(RECONNECT_DELAYS_SECONDS).toEqual([1, 2, 4, 8, 16, 30])
  })

  it('stays at 30 seconds after the list ends', () => {
    expect(reconnectDelayMs(6, () => 0)).toBe(30_000)
    expect(reconnectDelayMs(50, () => 0)).toBe(30_000)
  })

  it('adds up to 25 percent jitter', () => {
    expect(reconnectDelayMs(0, () => 0)).toBe(1000)
    expect(reconnectDelayMs(0, () => 1)).toBe(1250)
    expect(reconnectDelayMs(2, () => 0.5)).toBe(4500)
  })
})
