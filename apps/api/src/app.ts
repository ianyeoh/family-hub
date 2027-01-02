import type { Clock, JobMessage } from '@family-hub/core'
import type { DbContext } from '@family-hub/db'
import { Hono } from 'hono'
import type { AppEnv } from './app-env'
import type { TokenVerifier } from './auth/token-verifier'
import type { ApiConfig } from './config/load-api-config'
import { authenticate } from './middleware/authenticate'
import { errorResponse, onError } from './middleware/error-handler'
import { requestContext, type LogWriter } from './middleware/request-context'
import { requireClientId } from './middleware/require-client-id'
import type { PublishDocUpdate } from './realtime/doc-update-message'
import { docsRoutes } from './routes/docs'
import { docsReadRoutes } from './routes/docs-read'
import { healthRoutes } from './routes/health'
import { householdRoutes } from './routes/household'
import { inviteAcceptRoutes } from './routes/invites-accept'
import { inviteJoinRoutes } from './routes/invites-join'
import { inviteManageRoutes } from './routes/invites-manage'
import { invitePreviewRoutes } from './routes/invites-preview'
import type { IdentityProvider } from './invites/identity-provider'
import { sessionRoutes } from './routes/session'

export interface AppDependencies {
  config: ApiConfig
  tokenVerifier: TokenVerifier
  dbContext: DbContext
  clock: Clock
  writeLog: LogWriter
  publishDocUpdate: PublishDocUpdate
  enqueueJob: (message: JobMessage) => Promise<void>
  identity: IdentityProvider
}

export function createApp(dependencies: AppDependencies): Hono<AppEnv> {
  const app = new Hono<AppEnv>()
  app.use('*', requestContext(dependencies.writeLog, dependencies.config.logLevel))
  app.use('*', authenticate(dependencies))
  app.use('*', requireClientId())
  app.route('/api', healthRoutes(dependencies.config))
  app.route('/api', sessionRoutes)
  app.route('/api', householdRoutes(dependencies))
  app.route('/api', docsRoutes(dependencies))
  app.route('/api', docsReadRoutes(dependencies))
  app.route('/api', invitePreviewRoutes(dependencies))
  app.route('/api', inviteJoinRoutes(dependencies))
  app.route('/api', inviteAcceptRoutes(dependencies))
  app.route(
    '/api',
    inviteManageRoutes({ ...dependencies, webOrigin: dependencies.config.webOrigin }),
  )
  app.notFound((c) => errorResponse(c.get('requestId'), { code: 'NOT_FOUND', details: undefined }))
  app.onError(onError)
  return app
}
