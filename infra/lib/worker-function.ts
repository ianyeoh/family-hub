import { Duration, Validations } from 'aws-cdk-lib'
import type { ITable } from 'aws-cdk-lib/aws-dynamodb'
import type { IBucket } from 'aws-cdk-lib/aws-s3'
import { PolicyStatement, Role, ServicePrincipal } from 'aws-cdk-lib/aws-iam'
import { Architecture, Code, Function as LambdaFunction, Runtime } from 'aws-cdk-lib/aws-lambda'
import { SqsEventSource } from 'aws-cdk-lib/aws-lambda-event-sources'
import { LogGroup, RetentionDays } from 'aws-cdk-lib/aws-logs'
import { Queue, QueueEncryption } from 'aws-cdk-lib/aws-sqs'
import type { Construct } from 'constructs'
import type { StageName } from '../config/stages'

const WORKER_TABLE_ACTIONS = [
  'dynamodb:GetItem',
  'dynamodb:Query',
  'dynamodb:PutItem',
  'dynamodb:UpdateItem',
  'dynamodb:BatchWriteItem',
]
const DAILY_COPY_ACTIONS = ['s3:PutObject', 's3:PutObjectTagging']
const WORKER_MEMORY_MB = 1769
const WORKER_TIMEOUT_SECONDS = 60
const JOBS_VISIBILITY_TIMEOUT_SECONDS = 360
const JOBS_MAX_RECEIVE_COUNT = 3
const JOBS_DLQ_RETENTION_DAYS = 14

export interface JobsQueues {
  jobsQueue: Queue
  deadLetterQueue: Queue
}

export interface WorkerFunctionOptions {
  stage: StageName
  table: ITable
  jobsQueue: Queue
  documentsBucket: IBucket
  realtimeHttpHost: string
  realtimeApiArn: string
  codePath: string
}

export function createJobsQueues(scope: Construct, stage: StageName): JobsQueues {
  const deadLetterQueue = new Queue(scope, 'JobsDeadLetterQueue', {
    queueName: `family-hub-${stage}-jobs-dlq`,
    retentionPeriod: Duration.days(JOBS_DLQ_RETENTION_DAYS),
    enforceSSL: true,
    encryption: QueueEncryption.SQS_MANAGED,
  })
  const jobsQueue = new Queue(scope, 'JobsQueue', {
    queueName: `family-hub-${stage}-jobs`,
    visibilityTimeout: Duration.seconds(JOBS_VISIBILITY_TIMEOUT_SECONDS),
    deadLetterQueue: { queue: deadLetterQueue, maxReceiveCount: JOBS_MAX_RECEIVE_COUNT },
    enforceSSL: true,
    encryption: QueueEncryption.SQS_MANAGED,
  })
  return { jobsQueue, deadLetterQueue }
}

export function createWorkerFunction(
  scope: Construct,
  options: WorkerFunctionOptions,
): LambdaFunction {
  const { stage, table, jobsQueue, documentsBucket, realtimeHttpHost, realtimeApiArn, codePath } =
    options
  const name = `family-hub-${stage}-worker`
  const logGroup = new LogGroup(scope, 'WorkerLogGroup', {
    logGroupName: `/aws/lambda/${name}`,
    retention: RetentionDays.ONE_MONTH,
  })
  const role = new Role(scope, 'WorkerRole', {
    assumedBy: new ServicePrincipal('lambda.amazonaws.com'),
  })
  logGroup.grantWrite(role)
  role.addToPolicy(
    new PolicyStatement({ actions: WORKER_TABLE_ACTIONS, resources: [table.tableArn] }),
  )
  role.addToPolicy(
    new PolicyStatement({
      actions: ['appsync:EventPublish'],
      resources: [`${realtimeApiArn}/channelNamespace/household`],
    }),
  )
  role.addToPolicy(
    new PolicyStatement({
      actions: DAILY_COPY_ACTIONS,
      resources: [documentsBucket.arnForObjects('*/docs/*/daily/*')],
    }),
  )
  Validations.of(role).acknowledge({
    id: 'AwsSolutions-IAM5',
    reason:
      'Daily copies sit under <household>/docs/<document>/daily/, so the object ARN holds wildcards. See docs/adr/0021-cdk-nag-suppressions-api.md.',
  })
  const worker = new LambdaFunction(scope, 'WorkerFunction', {
    functionName: name,
    runtime: Runtime.NODEJS_26_X,
    architecture: Architecture.ARM_64,
    handler: 'index.handler',
    code: Code.fromAsset(codePath),
    memorySize: WORKER_MEMORY_MB,
    timeout: Duration.seconds(WORKER_TIMEOUT_SECONDS),
    role,
    logGroup,
    environment: {
      FH_JOBS_QUEUE_URL: jobsQueue.queueUrl,
      FH_TABLE_NAME: table.tableName,
      FH_DOCUMENTS_BUCKET: documentsBucket.bucketName,
      FH_REALTIME_HTTP_ENDPOINT: realtimeHttpHost,
    },
  })
  worker.addEventSource(
    new SqsEventSource(jobsQueue, { batchSize: 1, reportBatchItemFailures: true }),
  )
  return worker
}
