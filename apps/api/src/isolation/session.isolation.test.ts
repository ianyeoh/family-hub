import { describe } from 'vitest'
import { assertRouteIsolation } from './assert-route-isolation'
import { createIsolationHarness } from './isolation-harness'
import { ROUTE_CASES } from './route-cases'

const harness = await createIsolationHarness()

describe('route isolation', () => {
  for (const routeCase of ROUTE_CASES) {
    assertRouteIsolation(routeCase, harness)
  }
})
