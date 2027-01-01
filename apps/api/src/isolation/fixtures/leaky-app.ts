import { Hono } from 'hono'

export function createLeakyApp(householdAId: string): Hono {
  const app = new Hono()
  app.get('/api/leak', (c) => c.json({ householdId: householdAId }))
  app.get('/api/open', (c) => c.json({ ok: true }))
  app.get('/api/open/foreign', (c) => c.json({ ok: true }))
  return app
}
