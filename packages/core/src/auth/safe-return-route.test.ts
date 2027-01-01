import { describe, expect, it } from 'vitest'
import { safeReturnRoute } from './safe-return-route'

describe('FH-41 safe return route', () => {
  it('accepts /a and refuses //a', () => {
    expect(safeReturnRoute('/a')).toBe('/a')
    expect(safeReturnRoute('//a')).toBe('/')
  })

  it('opens the root when nothing was stored', () => {
    expect(safeReturnRoute(null)).toBe('/')
  })

  it('opens the root when the route is an absolute url', () => {
    expect(safeReturnRoute('https://example.com/a')).toBe('/')
  })

  it('opens the root when the route uses a backslash after the slash', () => {
    expect(safeReturnRoute('/\\example.com')).toBe('/')
  })

  it('keeps the query and hash of a local route', () => {
    expect(safeReturnRoute('/settings?tab=1#top')).toBe('/settings?tab=1#top')
  })
})
