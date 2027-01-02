import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { pauseBeforeRetry } from './pause-before-retry'

async function pausedFor(attempt: number, random: number): Promise<number> {
  vi.spyOn(Math, 'random').mockReturnValue(random)
  const pause = { finished: false }
  void pauseBeforeRetry(attempt).then(() => {
    pause.finished = true
  })
  for (let elapsedMs = 0; elapsedMs < 1000; elapsedMs += 1) {
    await vi.advanceTimersByTimeAsync(1)
    if (pause.finished) return elapsedMs + 1
  }
  return Infinity
}

describe('D4 pause before a retry', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('waits 10 ms for the first retry when the random draw is zero', async () => {
    expect(await pausedFor(0, 0)).toBe(10)
  })

  it('waits longer for each later retry', async () => {
    expect(await pausedFor(2, 0)).toBe(30)
  })

  it('adds up to 30 ms of jitter from the random draw', async () => {
    expect(await pausedFor(0, 0.5)).toBe(25)
  })
})
