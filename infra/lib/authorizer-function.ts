import { Duration, Stack } from 'aws-cdk-lib'
import type { IUserPool, IUserPoolClient } from 'aws-cdk-lib/aws-cognito'
import { Architecture, Code, Function as LambdaFunction, Runtime } from 'aws-cdk-lib/aws-lambda'
import type { StageName } from '../config/stages'
import { createLogGroup, createRole } from './lambda-support'

const AUTHORIZER_MEMORY_MB = 256
const AUTHORIZER_TIMEOUT_SECONDS = 5

export function createAuthorizerFunction(
  scope: Stack,
  options: {
    stage: StageName
    userPool: IUserPool
    userPoolClient: IUserPoolClient
    codePath: string
  },
): LambdaFunction {
  const { stage, userPool, userPoolClient, codePath } = options
  const name = `family-hub-${stage}-authorizer`
  const logGroup = createLogGroup(scope, 'AuthorizerLogGroup', `/aws/lambda/${name}`)
  return new LambdaFunction(scope, 'AuthorizerFunction', {
    functionName: name,
    runtime: Runtime.NODEJS_26_X,
    architecture: Architecture.ARM_64,
    handler: 'index.handler',
    code: Code.fromAsset(codePath),
    memorySize: AUTHORIZER_MEMORY_MB,
    timeout: Duration.seconds(AUTHORIZER_TIMEOUT_SECONDS),
    role: createRole(scope, 'AuthorizerRole', logGroup),
    logGroup,
    environment: {
      FH_USER_POOL_ID: userPool.userPoolId,
      FH_USER_POOL_CLIENT_ID: userPoolClient.userPoolClientId,
    },
  })
}
