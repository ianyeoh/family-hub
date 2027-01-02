import type { App } from 'aws-cdk-lib'
import { getStageConfig } from '../../config/stages'
import { AuthStack } from '../../lib/auth-stack'
import { DataStack } from '../../lib/data-stack'
import { buildStackName } from '../../lib/stack-name'
import { FIXTURE_LAMBDA_DIST } from './lambda-fixture'

export function addAuthStack(app: App): { auth: AuthStack; data: DataStack } {
  const data = new DataStack(app, buildStackName('dev', 'Data'), {
    stage: 'dev',
    config: getStageConfig('dev'),
  })
  const auth = new AuthStack(app, buildStackName('dev', 'Auth'), {
    stage: 'dev',
    table: data.table,
    lambdaDistPath: FIXTURE_LAMBDA_DIST,
  })
  return { auth, data }
}
