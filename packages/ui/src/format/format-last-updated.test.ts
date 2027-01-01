import { describe, expect, it } from 'vitest'
import { formatLastUpdated } from './format-last-updated'

const NOW = new Date('2027-01-01T12:00:00.000Z')
const SECOND = 1000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

const agoBy = (ms: number): string => formatLastUpdated(new Date(NOW.getTime() - ms), NOW)

describe('C16 last updated stamp', () => {
  it.each([
    [0, 'Last updated just now'],
    [59 * SECOND, 'Last updated just now'],
    [MINUTE, 'Last updated 1 minute ago'],
    [2 * MINUTE, 'Last updated 2 minutes ago'],
    [HOUR - SECOND, 'Last updated 59 minutes ago'],
    [HOUR, 'Last updated 1 hour ago'],
    [2 * HOUR, 'Last updated 2 hours ago'],
    [DAY - SECOND, 'Last updated 23 hours ago'],
    [DAY, 'Last updated yesterday'],
    [2 * DAY - SECOND, 'Last updated yesterday'],
    [2 * DAY, 'Last updated 2 days ago'],
    [30 * DAY, 'Last updated 30 days ago'],
  ])('reads %i ms ago as "%s"', (ms, expected) => {
    expect(agoBy(ms)).toBe(expected)
  })

  it('reads a time in the future as just now', () => {
    expect(agoBy(-5 * MINUTE)).toBe('Last updated just now')
  })

  it('counts elapsed time across a daylight saving change', () => {
    const before = new Date('2027-03-27T20:00:00.000Z')
    const after = new Date('2027-03-28T20:00:00.000Z')

    expect(formatLastUpdated(before, after)).toBe('Last updated yesterday')
  })

  it('reads an invalid date as no text', () => {
    expect(formatLastUpdated(new Date(Number.NaN), NOW)).toBe('')
  })
})
