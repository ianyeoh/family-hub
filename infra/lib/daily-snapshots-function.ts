import { Duration, Stack } from 'aws-cdk-lib'
import type { ITable } from 'aws-cdk-lib/aws-dynamodb'
import { Rule, Schedule } from 'aws-cdk-lib/aws-events'
import { LambdaFunction as LambdaTarget } from 'aws-cdk-lib/aws-events-targets'
import { PolicyStatement } from 'aws-cdk-lib/aws-iam'
import { Architecture, Code, Function as LambdaFunction, Runtime } from 'aws-cdk-lib/aws-lambda'
import type { IQueue } from 'aws-cdk-lib/aws-sqs'
import type { StageName } from '../config/stages'
import { createLogGroup, createRole } from './lambda-support'

const DAILY_SNAPSHOTS_MEMORY_MB = 256
const DAILY_SNAPSHOTS_TIMEOUT_SECONDS = 60

export interface DailySnapshotsFunctionOptions {
  stage: StageName
  table: ITable
  jobsQueue: IQueue
  codePath: string
}

export function createDailySnapshotsFunction(
  scope: Stack,
  options: DailySnapshotsFunctionOptions,
): LambdaFunction {
  const { stage, table, jobsQueue, codePath } = options
  const name = `family-hub-${stage}-daily-snapshots`
  const logGroup = createLogGroup(scope, 'DailySnapshotsLogGroup', `/aws/lambda/${name}`)
  const role = createRole(scope, 'DailySnapshotsRole', logGroup)
  role.addToPolicy(new PolicyStatement({ actions: ['dynamodb:Scan'], resources: [table.tableArn] }))
  role.addToPolicy(
    new PolicyStatement({ actions: ['sqs:SendMessage'], resources: [jobsQueue.queueArn] }),
  )
  const dailySnapshots = new LambdaFunction(scope, 'DailySnapshotsFunction', {
    functionName: name,
    runtime: Runtime.NODEJS_26_X,
    architecture: Architecture.ARM_64,
    handler: 'index.handler',
    code: Code.fromAsset(codePath),
    memorySize: DAILY_SNAPSHOTS_MEMORY_MB,
    timeout: Duration.seconds(DAILY_SNAPSHOTS_TIMEOUT_SECONDS),
    role,
    logGroup,
    environment: {
      FH_TABLE_NAME: table.tableName,
      FH_JOBS_QUEUE_URL: jobsQueue.queueUrl,
    },
  })
  new Rule(scope, 'DailySnapshotsSchedule', {
    ruleName: name,
    schedule: Schedule.rate(Duration.days(1)),
    targets: [new LambdaTarget(dailySnapshots)],
  })
  return dailySnapshots
}
