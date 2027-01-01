import { Duration, Stack, Validations } from 'aws-cdk-lib'
import type { IUserPool, IUserPoolClient } from 'aws-cdk-lib/aws-cognito'
import type { ITable } from 'aws-cdk-lib/aws-dynamodb'
import { PolicyStatement } from 'aws-cdk-lib/aws-iam'
import { Architecture, Code, Function as LambdaFunction, Runtime } from 'aws-cdk-lib/aws-lambda'
import type { IBucket } from 'aws-cdk-lib/aws-s3'
import type { Queue } from 'aws-cdk-lib/aws-sqs'
import type { StageConfig, StageName } from '../config/stages'
import { createLogGroup, createRole } from './lambda-support'

const TABLE_ACTIONS = [
  'dynamodb:GetItem',
  'dynamodb:BatchGetItem',
  'dynamodb:Query',
  'dynamodb:PutItem',
  'dynamodb:UpdateItem',
  'dynamodb:DeleteItem',
  'dynamodb:BatchWriteItem',
  'dynamodb:ConditionCheckItem',
]
const COGNITO_ACTIONS = [
  'cognito-idp:AdminCreateUser',
  'cognito-idp:AdminSetUserPassword',
  'cognito-idp:AdminGetUser',
  'cognito-idp:AdminDeleteUser',
]
const SSM_ACTIONS = ['ssm:GetParameter', 'ssm:PutParameter', 'ssm:DeleteParameter']
const INDEX_NAMES = ['gsi1', 'gsi2']
const OBJECT_ACTIONS = ['s3:GetObject', 's3:PutObject', 's3:DeleteObject']
const API_MEMORY_MB = 512
const API_TIMEOUT_SECONDS = 10

export function createApiFunction(
  scope: Stack,
  options: {
    jobsQueue: Queue
    stage: StageName
    config: StageConfig
    table: ITable
    documentsBucket: IBucket
    userPool: IUserPool
    userPoolClient: IUserPoolClient
    realtimeHttpHost: string
    realtimeApiArn: string
    codePath: string
  },
): LambdaFunction {
  const {
    jobsQueue,
    stage,
    config,
    table,
    documentsBucket,
    userPool,
    userPoolClient,
    realtimeHttpHost,
    realtimeApiArn,
    codePath,
  } = options
  const name = `family-hub-${stage}-api`
  const connectionPrefix = `/family-hub/${stage}/connections`
  const logGroup = createLogGroup(scope, 'ApiLogGroup', `/aws/lambda/${name}`)
  const role = createRole(scope, 'ApiRole', logGroup)
  role.addToPolicy(
    new PolicyStatement({
      actions: TABLE_ACTIONS,
      resources: [
        table.tableArn,
        ...INDEX_NAMES.map((index) => `${table.tableArn}/index/${index}`),
      ],
    }),
  )
  role.addToPolicy(
    new PolicyStatement({
      actions: OBJECT_ACTIONS,
      resources: [documentsBucket.arnForObjects('*')],
    }),
  )
  role.addToPolicy(
    new PolicyStatement({ actions: ['s3:ListBucket'], resources: [documentsBucket.bucketArn] }),
  )
  role.addToPolicy(
    new PolicyStatement({ actions: ['sqs:SendMessage'], resources: [jobsQueue.queueArn] }),
  )
  role.addToPolicy(
    new PolicyStatement({
      actions: ['appsync:EventPublish'],
      resources: [`${realtimeApiArn}/channelNamespace/household`],
    }),
  )
  role.addToPolicy(
    new PolicyStatement({ actions: COGNITO_ACTIONS, resources: [userPool.userPoolArn] }),
  )
  role.addToPolicy(
    new PolicyStatement({
      actions: SSM_ACTIONS,
      resources: [
        scope.formatArn({
          service: 'ssm',
          resource: 'parameter',
          resourceName: `${connectionPrefix.slice(1)}/*`,
        }),
      ],
    }),
  )
  Validations.of(role).acknowledge({
    id: 'AwsSolutions-IAM5',
    reason:
      'Object actions on the documents bucket need the object wildcard. Credential parameters sit under the connections prefix. See docs/adr/0021-cdk-nag-suppressions-api.md and docs/adr/0027-calendar-credentials-in-ssm.md.',
  })
  return new LambdaFunction(scope, 'ApiFunction', {
    functionName: name,
    runtime: Runtime.NODEJS_26_X,
    architecture: Architecture.ARM_64,
    handler: 'index.handler',
    code: Code.fromAsset(codePath),
    memorySize: API_MEMORY_MB,
    timeout: Duration.seconds(API_TIMEOUT_SECONDS),
    role,
    logGroup,
    environment: {
      FH_STAGE: stage,
      FH_REGION: scope.region,
      FH_TABLE_NAME: table.tableName,
      FH_DOCUMENTS_BUCKET: documentsBucket.bucketName,
      FH_USER_POOL_ID: userPool.userPoolId,
      FH_USER_POOL_CLIENT_ID: userPoolClient.userPoolClientId,
      FH_WEB_ORIGIN: config.webOrigin,
      FH_LOG_LEVEL: 'info',
      FH_JOBS_QUEUE_URL: jobsQueue.queueUrl,
      FH_REALTIME_HTTP_ENDPOINT: realtimeHttpHost,
      FH_CONNECTION_PARAM_PREFIX: connectionPrefix,
    },
  })
}
