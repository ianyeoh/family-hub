import { Duration, Stack } from 'aws-cdk-lib'
import { Policy, PolicyStatement } from 'aws-cdk-lib/aws-iam'
import { Architecture, Code, Function as LambdaFunction, Runtime } from 'aws-cdk-lib/aws-lambda'
import type { StageName } from '../config/stages'
import { createLogGroup, createRole } from './lambda-support'

const PRE_SIGN_UP_MEMORY_MB = 256
const PRE_SIGN_UP_TIMEOUT_SECONDS = 5
const COGNITO_ACTIONS = ['cognito-idp:ListUsers', 'cognito-idp:AdminLinkProviderForUser']

export interface PreSignUpFunction {
  function: LambdaFunction
  grantPoolAccess: (userPoolArn: string) => void
}

export function createPreSignUpFunction(
  scope: Stack,
  options: { stage: StageName; codePath: string },
): PreSignUpFunction {
  const { stage, codePath } = options
  const name = `family-hub-${stage}-pre-sign-up`
  const logGroup = createLogGroup(scope, 'PreSignUpLogGroup', `/aws/lambda/${name}`)
  const role = createRole(scope, 'PreSignUpRole', logGroup)
  const preSignUp = new LambdaFunction(scope, 'PreSignUpFunction', {
    functionName: name,
    runtime: Runtime.NODEJS_26_X,
    architecture: Architecture.ARM_64,
    handler: 'index.handler',
    code: Code.fromAsset(codePath),
    memorySize: PRE_SIGN_UP_MEMORY_MB,
    timeout: Duration.seconds(PRE_SIGN_UP_TIMEOUT_SECONDS),
    role,
    logGroup,
  })
  const grantPoolAccess = (userPoolArn: string): void => {
    new Policy(scope, 'PreSignUpPoolPolicy', {
      roles: [role],
      statements: [new PolicyStatement({ actions: COGNITO_ACTIONS, resources: [userPoolArn] })],
    })
  }
  return { function: preSignUp, grantPoolAccess }
}
