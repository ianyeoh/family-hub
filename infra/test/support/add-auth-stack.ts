import type { App } from 'aws-cdk-lib'
import { AuthStack } from '../../lib/auth-stack'
import { buildStackName } from '../../lib/stack-name'
import { FIXTURE_LAMBDA_DIST } from './lambda-fixture'

export function addAuthStack(app: App): AuthStack {
  return new AuthStack(app, buildStackName('dev', 'Auth'), {
    stage: 'dev',
    lambdaDistPath: FIXTURE_LAMBDA_DIST,
  })
}
