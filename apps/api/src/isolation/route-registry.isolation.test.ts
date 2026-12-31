import { describe, expect, it } from 'vitest'
import { createTestApp } from '../testing/test-app'
import { findRoutesWithoutCase } from './find-routes-without-case'
import { findRoutesWithoutForeignPath } from './find-routes-without-foreign-path'
import { ROUTE_CASES } from './route-cases'

describe('route registry', () => {
  it('fails when a registered route has no isolation case', () => {
    const missing = findRoutesWithoutCase(
      [
        { method: 'GET', path: '/api/health' },
        { method: 'GET', path: '/api/tmp' },
        { method: 'ALL', path: '/*' },
      ],
      ROUTE_CASES,
    )

    expect(missing).toEqual(['GET /api/tmp has no isolation case'])
  })

  it('matches a case with an id to a route with a parameter', () => {
    const missing = findRoutesWithoutCase(
      [{ method: 'GET', path: '/api/lists/:listId' }],
      [
        {
          method: 'GET',
          path: '/api/lists/lst_1',
          access: { permission: 'list:read' },
        },
      ],
    )

    expect(missing).toEqual([])
  })

  it('passes when every route has a case', () => {
    const { app } = createTestApp()

    expect(findRoutesWithoutCase(app.routes, ROUTE_CASES)).toEqual([])
  })

  it('passes when every route with a path parameter has a foreignPath', () => {
    const { app } = createTestApp()

    expect(findRoutesWithoutForeignPath(app.routes, ROUTE_CASES)).toEqual([])
  })
})
