import type { Page, Route } from '@playwright/test'

export type CreateOutcome = 'ok' | 'forbidden' | 'failed' | 'hang'

export type FakeSessionShape = {
  userId: string
  householdId: string | null
  memberId: string | null
  role: 'admin' | null
  permissions: string[]
}

export type FakeHousehold = {
  session: () => FakeSessionShape
  createRequests: unknown[]
  install: (page: Page) => Promise<void>
}

const HOUSEHOLD_ID = 'hh_01JA0000000000000000000000'
const MEMBER_ID = 'mem_01JA0000000000000000000000'
const CREATED_AT = '2026-01-01T00:00:00.000Z'

type Created = { name: string; homeTz: string; displayName: string; colour: string }

function householdBody(created: Created): unknown {
  return {
    household: {
      id: HOUSEHOLD_ID,
      name: created.name,
      homeTz: created.homeTz,
      weekStartsOn: 1,
      createdAt: CREATED_AT,
      deleteRequestedAt: null,
      purgeAt: null,
    },
    members: [
      {
        member: {
          id: MEMBER_ID,
          householdId: HOUSEHOLD_ID,
          userId: 'sub-mia',
          role: 'admin',
          createdAt: CREATED_AT,
          removedAt: null,
        },
        profile: {
          memberId: MEMBER_ID,
          displayName: created.displayName,
          colour: created.colour,
          avatarKey: null,
          hasPin: false,
        },
      },
    ],
  }
}

function fail(status: number, code: string): Parameters<Route['fulfill']>[0] {
  return {
    status,
    contentType: 'application/json',
    body: JSON.stringify({ error: { code, message: code, requestId: 'req' } }),
  }
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function record(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null
    ? Object.fromEntries(Object.entries(value))
    : {}
}

function readCreated(route: Route): Created {
  const body = record(route.request().postDataJSON())
  const profile = record(body['profile'])
  return {
    name: text(body['name']),
    homeTz: text(body['homeTz']),
    displayName: text(profile['displayName']),
    colour: text(profile['colour']),
  }
}

export function createFakeHousehold(
  initial: FakeSessionShape,
  outcome: CreateOutcome,
): FakeHousehold {
  let session = initial
  let created: Created = {
    name: 'Smith home',
    homeTz: 'Australia/Sydney',
    displayName: 'Ana',
    colour: '#2967bd',
  }
  const fake: FakeHousehold = {
    session: () => session,
    createRequests: [],
    install: async (page) => {
      await page.route('**/api/household', (route) => {
        if (route.request().method() === 'GET') {
          return route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify(householdBody(created)),
          })
        }
        fake.createRequests.push(route.request().postDataJSON())
        if (outcome === 'hang') return new Promise<void>(() => undefined)
        if (outcome === 'forbidden') return route.fulfill(fail(403, 'FORBIDDEN'))
        if (outcome === 'failed') return route.fulfill(fail(500, 'INTERNAL'))
        if (session.householdId !== null) return route.fulfill(fail(409, 'HOUSEHOLD_EXISTS'))
        created = readCreated(route)
        session = { ...session, householdId: HOUSEHOLD_ID, memberId: MEMBER_ID, role: 'admin' }
        return route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify(householdBody(created)),
        })
      })
    },
  }
  return fake
}
