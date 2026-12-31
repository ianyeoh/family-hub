import { describe, expect, it } from 'vitest'
import { PUBLIC_ROUTES, isPublicRoute } from './public-routes'

describe('PUBLIC_ROUTES', () => {
  it('lists health, invite preview, join, pairing create and pairing poll and nothing else', () => {
    expect([...PUBLIC_ROUTES]).toEqual([
      'GET /api/health',
      'GET /api/invites/{token}',
      'POST /api/invites/{token}/join',
      'POST /api/devices/pairings',
      'GET /api/devices/pairings/{pairingId}',
    ])
  })
})

describe('isPublicRoute', () => {
  it('matches a listed method and path', () => {
    expect(isPublicRoute('GET', '/api/health')).toBe(true)
    expect(isPublicRoute('GET', '/api/invites/abc')).toBe(true)
    expect(isPublicRoute('POST', '/api/invites/abc/join')).toBe(true)
    expect(isPublicRoute('POST', '/api/devices/pairings')).toBe(true)
    expect(isPublicRoute('GET', '/api/devices/pairings/par_1')).toBe(true)
  })

  it('refuses a listed path with another method', () => {
    expect(isPublicRoute('POST', '/api/health')).toBe(false)
    expect(isPublicRoute('GET', '/api/invites/abc/join')).toBe(false)
    expect(isPublicRoute('DELETE', '/api/invites/abc')).toBe(false)
  })

  it('refuses paths outside the list', () => {
    expect(isPublicRoute('GET', '/api/session')).toBe(false)
    expect(isPublicRoute('GET', '/api/health/extra')).toBe(false)
    expect(isPublicRoute('GET', '/api/invites/')).toBe(false)
    expect(isPublicRoute('GET', '/api/invites/abc/')).toBe(false)
    expect(isPublicRoute('GET', '/api/devices/pairings/approve/x')).toBe(false)
    expect(isPublicRoute('GET', '/api/Health')).toBe(false)
  })
})
