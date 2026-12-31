import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { CROSS_HOUSEHOLD_QUERIES } from './cross-household-queries'
import { findUnscopedQueries } from './find-unscoped-queries'

const QUERIES_DIRECTORY = fileURLToPath(
  new URL('../../../../packages/db/src/queries', import.meta.url),
)

function readQuerySources(): { file: string; source: string }[] {
  const index = readFileSync(join(QUERIES_DIRECTORY, '..', 'index.ts'), 'utf8')
  return readdirSync(QUERIES_DIRECTORY)
    .filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts'))
    .filter((file) => index.includes(`./queries/${file.replace(/\.ts$/, '')}'`))
    .map((file) => ({ file, source: readFileSync(join(QUERIES_DIRECTORY, file), 'utf8') }))
}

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

  it('finds no unlisted query without a householdId in packages/db', () => {
    expect(findUnscopedQueries(readQuerySources(), CROSS_HOUSEHOLD_QUERIES)).toEqual([])
  })
})
