import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { CROSS_HOUSEHOLD_QUERIES } from './cross-household-queries'
import { findUnscopedQueries } from './find-unscoped-queries'

const DB_SOURCE_DIRECTORY = fileURLToPath(new URL('../../../../packages/db/src', import.meta.url))

function readQuerySources(): { file: string; source: string }[] {
  const index = readFileSync(join(DB_SOURCE_DIRECTORY, 'index.ts'), 'utf8')
  return readdirSync(DB_SOURCE_DIRECTORY, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts') && file !== 'index.ts')
    .filter((file) => index.includes(`'./${file.replace(/\.ts$/, '')}'`))
    .map((file) => ({ file, source: readFileSync(join(DB_SOURCE_DIRECTORY, file), 'utf8') }))
}

const bypass = (name: string, source: string): { name: string; source: string } => ({
  name,
  source,
})

const SCOPED = `export async function getThing(ctx: DbContext, householdId: string): Promise<Thing | null> {}`
const UNSCOPED = `export async function listEverything(ctx: DbContext): Promise<Thing[]> {}`

describe('cross household queries', () => {
  it('fails for a db query with no householdId that is not in CROSS_HOUSEHOLD_QUERIES', () => {
    const unscoped = findUnscopedQueries([{ file: 'a.ts', source: `${SCOPED}\n${UNSCOPED}` }], [])

    expect(unscoped).toEqual(['listEverything'])
  })

  it('passes for the three listed queries', () => {
    const sources = ['listSyncStatesDueInWindow', 'listDueReminders', 'listTopUpSeries'].map(
      (name) => ({
        file: `${name}.ts`,
        source: `export async function ${name}(ctx: DbContext, now: string): Promise<Row[]> {}`,
      }),
    )

    expect(findUnscopedQueries(sources, CROSS_HOUSEHOLD_QUERIES)).toEqual([])
    expect(CROSS_HOUSEHOLD_QUERIES).toEqual(
      expect.arrayContaining(['listSyncStatesDueInWindow', 'listDueReminders', 'listTopUpSeries']),
    )
  })

  it.each([
    bypass('an exported arrow const', `export const listAllMembers = async (ctx: DbContext) => []`),
    bypass(
      'a function expression const',
      `export const scanAll = async function (ctx: DbContext) { return [] }`,
    ),
    bypass(
      'a householdId only inside a callback type',
      `export async function scanAll(ctx: DbContext, filter: (householdId: string) => boolean) {}`,
    ),
    bypass(
      'a parameter that only contains the name',
      `export async function scanAll(ctx: DbContext, householdIdle: string) {}`,
    ),
  ])('fails for $name', ({ source }) => {
    expect(findUnscopedQueries([{ file: 'scan-all.ts', source }], [])).toEqual([
      expect.stringMatching(/^(listAllMembers|scanAll)$/),
    ])
  })

  it('passes for an arrow const that takes householdId', () => {
    const source = `export const getThing = async (ctx: DbContext, householdId: string) => null`

    expect(findUnscopedQueries([{ file: 'a.ts', source }], [])).toEqual([])
  })

  it('finds no unlisted query without a householdId in packages/db', () => {
    expect(findUnscopedQueries(readQuerySources(), CROSS_HOUSEHOLD_QUERIES)).toEqual([])
  })
})
