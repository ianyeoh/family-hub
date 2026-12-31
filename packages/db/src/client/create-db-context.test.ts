import { expect, it } from 'vitest'
import { createDbContext } from './create-db-context'

it('keeps the table name and builds a document client', async () => {
  const ctx = createDbContext({ tableName: 'family-hub-dev-main', region: 'us-east-1' })

  expect(ctx.tableName).toBe('family-hub-dev-main')
  expect(await ctx.client.config.region()).toBe('us-east-1')
})

it('points the client at a custom endpoint when one is given', async () => {
  const ctx = createDbContext({
    tableName: 't',
    region: 'us-east-1',
    endpoint: 'http://127.0.0.1:8000',
  })

  const endpoint = await ctx.client.config.endpoint?.()

  expect(endpoint?.hostname).toBe('127.0.0.1')
})
