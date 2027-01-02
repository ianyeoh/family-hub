import { Duration } from 'aws-cdk-lib'
import {
  Alarm,
  ComparisonOperator,
  type IMetric,
  MathExpression,
  Metric,
  TreatMissingData,
} from 'aws-cdk-lib/aws-cloudwatch'
import { SnsAction } from 'aws-cdk-lib/aws-cloudwatch-actions'
import type { IFunction } from 'aws-cdk-lib/aws-lambda'
import { FilterPattern, type ILogGroup, MetricFilter } from 'aws-cdk-lib/aws-logs'
import type { ITopic } from 'aws-cdk-lib/aws-sns'
import type { IQueue } from 'aws-cdk-lib/aws-sqs'
import { Construct } from 'constructs'
import type { StageName } from '../config/stages'

export interface ApiAlarmsProps {
  stage: StageName
  topic: ITopic
  functions: IFunction[]
  httpApiId: string
  queues: IQueue[]
  logGroup: ILogGroup
  cleanupLogGroup: ILogGroup
}

const PERIOD = Duration.minutes(5)
const API_5XX_THRESHOLD = 5
const COUNT_THRESHOLD = 1
const ERROR_LOG_PATTERN = '{ $.level = "error" }'
const ERROR_LOG_METRIC = 'ApiErrorLogs'
const CLEANUP_FAILED_PATTERN = '{ $.code = "INVITE_CLEANUP" && $.result = "failed" }'
const CLEANUP_FAILED_METRIC = 'InviteCleanupFailed'

function combine(aggregate: 'SUM' | 'MAX', metrics: IMetric[]): MathExpression {
  const usingMetrics = Object.fromEntries(
    metrics.map((metric, index) => [`m${String(index)}`, metric]),
  )
  return new MathExpression({
    expression: `${aggregate}([${Object.keys(usingMetrics).join(',')}])`,
    usingMetrics,
    period: PERIOD,
  })
}

export class ApiAlarms extends Construct {
  constructor(scope: Construct, id: string, props: ApiAlarmsProps) {
    super(scope, id)
    const { stage, topic, functions, httpApiId, queues, logGroup, cleanupLogGroup } = props
    const prefix = `family-hub-${stage}`
    const action = new SnsAction(topic)

    this.createAlarm('LambdaErrors', {
      alarmName: `${prefix}-lambda-errors`,
      metric: combine(
        'SUM',
        functions.map((fn) => fn.metricErrors({ period: PERIOD, statistic: 'Sum' })),
      ),
      threshold: COUNT_THRESHOLD,
      action,
    })
    this.createAlarm('LambdaThrottles', {
      alarmName: `${prefix}-lambda-throttles`,
      metric: combine(
        'SUM',
        functions.map((fn) => fn.metricThrottles({ period: PERIOD, statistic: 'Sum' })),
      ),
      threshold: COUNT_THRESHOLD,
      action,
    })
    this.createAlarm('Api5xx', {
      alarmName: `${prefix}-api-5xx`,
      metric: new Metric({
        namespace: 'AWS/ApiGateway',
        metricName: '5xx',
        dimensionsMap: { ApiId: httpApiId },
        statistic: 'Sum',
        period: PERIOD,
      }),
      threshold: API_5XX_THRESHOLD,
      action,
    })
    if (queues.length > 0) {
      this.createAlarm('QueueDepth', {
        alarmName: `${prefix}-queue-depth`,
        metric: combine(
          'MAX',
          queues.map((queue) =>
            queue.metricApproximateNumberOfMessagesVisible({
              period: PERIOD,
              statistic: 'Maximum',
            }),
          ),
        ),
        threshold: COUNT_THRESHOLD,
        action,
      })
    }
    const errorLogs = new MetricFilter(this, 'ApiErrorLogsFilter', {
      logGroup,
      filterPattern: FilterPattern.literal(ERROR_LOG_PATTERN),
      metricNamespace: `FamilyHub/${stage}`,
      metricName: ERROR_LOG_METRIC,
      metricValue: '1',
    })
    this.createAlarm('ApiErrorLogs', {
      alarmName: `${prefix}-api-error-logs`,
      metric: errorLogs.metric({ statistic: 'Sum', period: PERIOD }),
      threshold: COUNT_THRESHOLD,
      action,
    })
    const cleanupFailed = new MetricFilter(this, 'InviteCleanupFailedFilter', {
      logGroup: cleanupLogGroup,
      filterPattern: FilterPattern.literal(CLEANUP_FAILED_PATTERN),
      metricNamespace: `FamilyHub/${stage}`,
      metricName: CLEANUP_FAILED_METRIC,
      metricValue: '1',
    })
    this.createAlarm('InviteCleanupFailed', {
      alarmName: `${prefix}-invite-cleanup-failed`,
      metric: cleanupFailed.metric({ statistic: 'Sum', period: PERIOD }),
      threshold: COUNT_THRESHOLD,
      action,
    })
  }

  private createAlarm(
    id: string,
    options: { alarmName: string; metric: IMetric; threshold: number; action: SnsAction },
  ): void {
    const alarm = new Alarm(this, id, {
      alarmName: options.alarmName,
      metric: options.metric,
      threshold: options.threshold,
      evaluationPeriods: 1,
      comparisonOperator: ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
      treatMissingData: TreatMissingData.NOT_BREACHING,
    })
    alarm.addAlarmAction(options.action)
  }
}
