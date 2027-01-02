import { Duration, Stack } from 'aws-cdk-lib'
import type { ITable } from 'aws-cdk-lib/aws-dynamodb'
import { Policy, PolicyStatement } from 'aws-cdk-lib/aws-iam'
import { Architecture, Code, Function as LambdaFunction, Runtime } from 'aws-cdk-lib/aws-lambda'
import type { StageName } from '../config/stages'
import { createLogGroup, createRole } from './lambda-support'

const PRE_SIGN_UP_MEMORY_MB = 256
const PRE_SIGN_UP_TIMEOUT_SECONDS = 5
const TABLE_ACTIONS = ['dynamodb:GetItem']
const INDEX_ACTIONS = ['dynamodb:Query']
const COGNITO_ACTIONS = ['cognito-idp:ListUsers', 'cognito-idp:AdminLinkProviderForUser']
const INVITE_INDEX = 'gsi1'

export interface PreSignUpFunction {
  function: LambdaFunction
  grantPoolAccess: (userPoolArn: string) => void
}

export function createPreSignUpFunction(
  scope: Stack,
  options: { stage: StageName; table: ITable; codePath: string },
): PreSignUpFunction {
  const { stage, table, codePath } = options
  const name = `family-hub-${stage}-pre-sign-up`
  const logGroup = createLogGroup(scope, 'PreSignUpLogGroup', `/aws/lambda/${name}`)
  const role = createRole(scope, 'PreSignUpRole', logGroup)
  role.addToPolicy(new PolicyStatement({ actions: TABLE_ACTIONS, resources: [table.tableArn] }))
  role.addToPolicy(
    new PolicyStatement({
      actions: INDEX_ACTIONS,
      resources: [`${table.tableArn}/index/${INVITE_INDEX}`],
    }),
  )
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
    environment: { FH_TABLE_NAME: table.tableName },
  })
  const grantPoolAccess = (userPoolArn: string): void => {
    new Policy(scope, 'PreSignUpPoolPolicy', {
      roles: [role],
      statements: [new PolicyStatement({ actions: COGNITO_ACTIONS, resources: [userPoolArn] })],
    })
  }
  return { function: preSignUp, grantPoolAccess }
}
