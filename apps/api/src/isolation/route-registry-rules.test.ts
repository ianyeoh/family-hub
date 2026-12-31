import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { findAllRouteRegistrations } from './find-all-route-registrations'
import { findRoutesWithoutForeignPath } from './find-routes-without-foreign-path'
import type { RouteCase } from './route-case'

const API_SOURCE_DIRECTORY = fileURLToPath(new URL('..', import.meta.url))

function readApiSources(): { file: string; source: string }[] {
  return readdirSync(API_SOURCE_DIRECTORY, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts'))
    .map((file) => ({ file, source: readFileSync(join(API_SOURCE_DIRECTORY, file), 'utf8') }))
}

const listCase: RouteCase = {
  method: 'GET',
  path: '/api/lists/lst_1',
  access: { permission: 'list:read' },
}

describe('route registry rules', () => {
  it('fails when a route with a path parameter has a case without a foreignPath', () => {
    const missing = findRoutesWithoutForeignPath(
      [{ method: 'GET', path: '/api/lists/:listId' }],
      [listCase],
    )

    expect(missing).toEqual(['GET /api/lists/:listId has no foreignPath'])
  })

  it('passes when a route with a path parameter has a foreignPath', () => {
    const missing = findRoutesWithoutForeignPath(
      [{ method: 'GET', path: '/api/lists/:listId' }],
      [{ ...listCase, foreignPath: '/api/lists/lst_other' }],
    )

    expect(missing).toEqual([])
  })

  it('fails when a route handler is registered with app.all', () => {
    const source = `const app = new Hono()\napp.all('/api/tmp', (c) => c.json({}))`

    expect(findAllRouteRegistrations([{ file: 'app.ts', source }])).toEqual([
      'app.ts: all /api/tmp',
    ])
  })

  it('does not fail for Promise.all or app.use', () => {
    const source = `await Promise.all([a, b])\napp.use('/*', middleware)`

    expect(findAllRouteRegistrations([{ file: 'app.ts', source }])).toEqual([])
  })

  it('finds no app.all registration in apps/api', () => {
    expect(findAllRouteRegistrations(readApiSources())).toEqual([])
  })
})
