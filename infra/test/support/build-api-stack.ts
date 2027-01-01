import { App } from 'aws-cdk-lib'
import { Template } from 'aws-cdk-lib/assertions'
import { getStageConfig } from '../../config/stages'
import { ApiStack } from '../../lib/api-stack'
import { applyAppTags } from '../../lib/app-tags'
import { AuthStack } from '../../lib/auth-stack'
import { DataStack } from '../../lib/data-stack'
import { RealtimeStack } from '../../lib/realtime-stack'
import { buildStackName } from '../../lib/stack-name'
import { FIXTURE_LAMBDA_DIST } from './lambda-fixture'

export function buildApiStack(): { app: App; stack: ApiStack; template: Template } {
  const config = getStageConfig('dev')
  const app = new App()
  applyAppTags(app, 'dev')
  const data = new DataStack(app, buildStackName('dev', 'Data'), { stage: 'dev', config })
  const auth = new AuthStack(app, buildStackName('dev', 'Auth'), { stage: 'dev' })
  const realtime = new RealtimeStack(app, buildStackName('dev', 'Realtime'), {
    stage: 'dev',
    table: data.table,
    userPoolId: auth.userPool.userPoolId,
    userPoolClientId: auth.webClient.userPoolClientId,
    lambdaDistPath: FIXTURE_LAMBDA_DIST,
  })
  const stack = new ApiStack(app, buildStackName('dev', 'Api'), {
    stage: 'dev',
    config,
    table: data.table,
    documentsBucket: data.documentsBucket,
    userPool: auth.userPool,
    userPoolClient: auth.webClient,
    realtimeHttpHost: realtime.eventApi.httpDns,
    realtimeApiArn: realtime.eventApi.apiArn,
    lambdaDistPath: FIXTURE_LAMBDA_DIST,
  })
  return { app, stack, template: Template.fromStack(stack) }
}
