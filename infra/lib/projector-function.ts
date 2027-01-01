import { Duration, Validations } from 'aws-cdk-lib'
import type { ITable } from 'aws-cdk-lib/aws-dynamodb'
import { PolicyStatement, Role, ServicePrincipal } from 'aws-cdk-lib/aws-iam'
import {
  Architecture,
  Code,
  FilterCriteria,
  Function as LambdaFunction,
  Runtime,
  StartingPosition,
} from 'aws-cdk-lib/aws-lambda'
import { DynamoEventSource, SqsDlq } from 'aws-cdk-lib/aws-lambda-event-sources'
import { LogGroup, RetentionDays } from 'aws-cdk-lib/aws-logs'
import type { Queue } from 'aws-cdk-lib/aws-sqs'
import type { Construct } from 'constructs'
import type { StageName } from '../config/stages'

const PROJECTOR_TABLE_ACTIONS = [
  'dynamodb:GetItem',
  'dynamodb:Query',
  'dynamodb:PutItem',
  'dynamodb:UpdateItem',
]
const PROJECTOR_MEMORY_MB = 1769
const PROJECTOR_TIMEOUT_SECONDS = 60
const STREAM_RETRY_ATTEMPTS = 3
const STREAM_MAX_RECORD_AGE_HOURS = 1

export interface ProjectorFunctionOptions {
  stage: StageName
  table: ITable
  deadLetterQueue: Queue
  realtimeHttpHost: string
  realtimeApiArn: string
  codePath: string
}

function createProjectorRole(scope: Construct, options: ProjectorFunctionOptions): Role {
  const { table, realtimeApiArn } = options
  const role = new Role(scope, 'ProjectorRole', {
    assumedBy: new ServicePrincipal('lambda.amazonaws.com'),
  })
  role.addToPolicy(
    new PolicyStatement({ actions: PROJECTOR_TABLE_ACTIONS, resources: [table.tableArn] }),
  )
  role.addToPolicy(
    new PolicyStatement({
      actions: ['appsync:EventPublish'],
      resources: [`${realtimeApiArn}/channelNamespace/household`],
    }),
  )
  return role
}

export function createProjectorFunction(
  scope: Construct,
  options: ProjectorFunctionOptions,
): LambdaFunction {
  const { stage, table, deadLetterQueue, realtimeHttpHost, codePath } = options
  const name = `family-hub-${stage}-projector`
  const logGroup = new LogGroup(scope, 'ProjectorLogGroup', {
    logGroupName: `/aws/lambda/${name}`,
    retention: RetentionDays.ONE_MONTH,
  })
  const role = createProjectorRole(scope, options)
  logGroup.grantWrite(role)
  const projector = new LambdaFunction(scope, 'ProjectorFunction', {
    functionName: name,
    runtime: Runtime.NODEJS_26_X,
    architecture: Architecture.ARM_64,
    handler: 'index.handler',
    code: Code.fromAsset(codePath),
    memorySize: PROJECTOR_MEMORY_MB,
    timeout: Duration.seconds(PROJECTOR_TIMEOUT_SECONDS),
    role,
    logGroup,
    environment: { FH_TABLE_NAME: table.tableName, FH_REALTIME_HTTP_ENDPOINT: realtimeHttpHost },
  })
  projector.addEventSource(
    new DynamoEventSource(table, {
      startingPosition: StartingPosition.LATEST,
      batchSize: 1,
      retryAttempts: STREAM_RETRY_ATTEMPTS,
      maxRecordAge: Duration.hours(STREAM_MAX_RECORD_AGE_HOURS),
      onFailure: new SqsDlq(deadLetterQueue),
      filters: [
        FilterCriteria.filter({
          eventName: ['INSERT'],
          dynamodb: { Keys: { sk: { S: [{ prefix: 'UPD#' }] } } },
        }),
      ],
    }),
  )
  Validations.of(role).acknowledge({
    id: 'AwsSolutions-IAM5[Resource::*]',
    reason:
      'dynamodb:ListStreams takes no resource. Lambda stream polling needs it. See docs/adr/0026-cdk-nag-suppression-projector-stream.md.',
  })
  return projector
}
