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
import { DynamoEventSource } from 'aws-cdk-lib/aws-lambda-event-sources'
import { LogGroup, RetentionDays } from 'aws-cdk-lib/aws-logs'
import type { Construct } from 'constructs'
import type { StageName } from '../config/stages'

const AUDIT_TABLE_ACTIONS = ['dynamodb:GetItem', 'dynamodb:Query', 'dynamodb:PutItem']
const AUDIT_MEMORY_MB = 512
const AUDIT_TIMEOUT_SECONDS = 60
const AUDIT_BATCH_SIZE = 10
const STREAM_RETRY_ATTEMPTS = 3

export interface AuditFunctionOptions {
  stage: StageName
  table: ITable
  codePath: string
}

function createAuditRole(scope: Construct, table: ITable): Role {
  const role = new Role(scope, 'AuditRole', {
    assumedBy: new ServicePrincipal('lambda.amazonaws.com'),
  })
  role.addToPolicy(
    new PolicyStatement({ actions: AUDIT_TABLE_ACTIONS, resources: [table.tableArn] }),
  )
  return role
}

export function createAuditFunction(
  scope: Construct,
  options: AuditFunctionOptions,
): LambdaFunction {
  const { stage, table, codePath } = options
  const name = `family-hub-${stage}-audit`
  const logGroup = new LogGroup(scope, 'AuditLogGroup', {
    logGroupName: `/aws/lambda/${name}`,
    retention: RetentionDays.ONE_MONTH,
  })
  const role = createAuditRole(scope, table)
  logGroup.grantWrite(role)
  const audit = new LambdaFunction(scope, 'AuditFunction', {
    functionName: name,
    runtime: Runtime.NODEJS_26_X,
    architecture: Architecture.ARM_64,
    handler: 'index.handler',
    code: Code.fromAsset(codePath),
    memorySize: AUDIT_MEMORY_MB,
    timeout: Duration.seconds(AUDIT_TIMEOUT_SECONDS),
    role,
    logGroup,
    environment: { FH_TABLE_NAME: table.tableName },
  })
  audit.addEventSource(
    new DynamoEventSource(table, {
      startingPosition: StartingPosition.LATEST,
      batchSize: AUDIT_BATCH_SIZE,
      retryAttempts: STREAM_RETRY_ATTEMPTS,
      bisectBatchOnError: true,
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
  return audit
}
