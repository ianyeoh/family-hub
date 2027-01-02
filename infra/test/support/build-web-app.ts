import { App } from 'aws-cdk-lib'
import { Template } from 'aws-cdk-lib/assertions'
import { getStageConfig } from '../../config/stages'
import { applyAppTags } from '../../lib/app-tags'
import { AuthStack } from '../../lib/auth-stack'
import { buildStackName } from '../../lib/stack-name'
import { WebStack } from '../../lib/web-stack'

export const API_ENDPOINT = 'https://abc123.execute-api.us-east-1.amazonaws.com'

export function addWebStack(app: App): WebStack {
  const auth = new AuthStack(app, buildStackName('dev', 'Auth'), { stage: 'dev' })
  return new WebStack(app, buildStackName('dev', 'Web'), {
    stage: 'dev',
    config: getStageConfig('dev'),
    apiEndpoint: API_ENDPOINT,
    userPool: auth.userPool,
    userPoolClient: auth.webClient,
    realtimeHttpHost: 'abc123.appsync-api.us-east-1.amazonaws.com',
    realtimeRealtimeHost: 'abc123.appsync-realtime-api.us-east-1.amazonaws.com',
  })
}

export function buildWebApp(): { app: App; stack: WebStack; template: Template } {
  const app = new App()
  applyAppTags(app, 'dev')
  const stack = addWebStack(app)
  return { app, stack, template: Template.fromStack(stack) }
}
