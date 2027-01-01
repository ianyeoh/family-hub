import { Duration, Stack } from 'aws-cdk-lib'
import type { IUserPool } from 'aws-cdk-lib/aws-cognito'
import type { ITable } from 'aws-cdk-lib/aws-dynamodb'
import { Rule, Schedule } from 'aws-cdk-lib/aws-events'
import { LambdaFunction as LambdaTarget } from 'aws-cdk-lib/aws-events-targets'
import { PolicyStatement } from 'aws-cdk-lib/aws-iam'
import { Architecture, Code, Function as LambdaFunction, Runtime } from 'aws-cdk-lib/aws-lambda'
import type { StageName } from '../config/stages'
import { createLogGroup, createRole } from './lambda-support'

const CLEANUP_MEMORY_MB = 256
const CLEANUP_TIMEOUT_SECONDS = 120
const CLEANUP_INTERVAL_MINUTES = 15
const TABLE_ACTIONS = ['dynamodb:GetItem', 'dynamodb:UpdateItem']
const INDEX_ACTIONS = ['dynamodb:Query']
const COGNITO_ACTIONS = ['cognito-idp:AdminGetUser', 'cognito-idp:AdminDeleteUser']
const CLEANUP_INDEX = 'gsi2'

export interface CleanupFunctionOptions {
  stage: StageName
  table: ITable
  userPool: IUserPool
  codePath: string
}

export function createCleanupFunction(
  scope: Stack,
  options: CleanupFunctionOptions,
): LambdaFunction {
  const { stage, table, userPool, codePath } = options
  const name = `family-hub-${stage}-cleanup-invite-users`
  const logGroup = createLogGroup(scope, 'CleanupLogGroup', `/aws/lambda/${name}`)
  const role = createRole(scope, 'CleanupRole', logGroup)
  role.addToPolicy(new PolicyStatement({ actions: TABLE_ACTIONS, resources: [table.tableArn] }))
  role.addToPolicy(
    new PolicyStatement({
      actions: INDEX_ACTIONS,
      resources: [`${table.tableArn}/index/${CLEANUP_INDEX}`],
    }),
  )
  role.addToPolicy(
    new PolicyStatement({ actions: COGNITO_ACTIONS, resources: [userPool.userPoolArn] }),
  )
  const cleanup = new LambdaFunction(scope, 'CleanupFunction', {
    functionName: name,
    runtime: Runtime.NODEJS_26_X,
    architecture: Architecture.ARM_64,
    handler: 'index.handler',
    code: Code.fromAsset(codePath),
    memorySize: CLEANUP_MEMORY_MB,
    timeout: Duration.seconds(CLEANUP_TIMEOUT_SECONDS),
    role,
    logGroup,
    environment: {
      FH_TABLE_NAME: table.tableName,
      FH_USER_POOL_ID: userPool.userPoolId,
    },
  })
  new Rule(scope, 'CleanupSchedule', {
    ruleName: `${name}-schedule`,
    schedule: Schedule.rate(Duration.minutes(CLEANUP_INTERVAL_MINUTES)),
    targets: [new LambdaTarget(cleanup)],
  })
  return cleanup
}
