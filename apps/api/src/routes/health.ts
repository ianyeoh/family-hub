import type { HealthResponse } from '@family-hub/core'
import { Hono } from 'hono'
import type { AppEnv } from '../app-env'
import type { ApiConfig } from '../config/load-api-config'

export function healthRoutes(config: ApiConfig): Hono<AppEnv> {
  const routes = new Hono<AppEnv>()
  routes.get('/health', (c) => {
    const body: HealthResponse = { status: 'ok', stage: config.stage }
    return c.json(body)
  })
  return routes
}
