import type { DbContext } from '@family-hub/db'
import { createTestDb } from '../testing/create-test-db'
import { createTestApp } from '../testing/test-app'
import { seedTwoHouseholds, type TwoHouseholds } from './two-households'

export interface Requester {
  request(input: string, init?: RequestInit): Response | Promise<Response>
}

export interface IsolationHarness {
  app: Requester
  world: TwoHouseholds
}

export async function createIsolationHarness(
  buildApp: (world: TwoHouseholds, db: DbContext) => Requester = (_world, db) =>
    createTestApp(db).app,
): Promise<IsolationHarness> {
  const db = await createTestDb()
  const world = await seedTwoHouseholds(db)
  return { app: buildApp(world, db), world }
}
