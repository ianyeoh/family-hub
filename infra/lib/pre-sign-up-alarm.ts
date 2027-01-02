import { Duration, Stack } from 'aws-cdk-lib'
import { Alarm, ComparisonOperator, TreatMissingData } from 'aws-cdk-lib/aws-cloudwatch'
import { SnsAction } from 'aws-cdk-lib/aws-cloudwatch-actions'
import type { ILogGroup } from 'aws-cdk-lib/aws-logs'
import { FilterPattern, MetricFilter } from 'aws-cdk-lib/aws-logs'
import { Topic } from 'aws-cdk-lib/aws-sns'
import type { StageName } from '../config/stages'

const FAILED_PATTERN = '{ $.code = "FEDERATED_LINK" && $.result = "failed" }'
const FAILED_METRIC = 'PreSignUpFailed'

export function createPreSignUpAlarm(
  scope: Stack,
  options: { stage: StageName; logGroup: ILogGroup },
): void {
  const { stage, logGroup } = options
  const failed = new MetricFilter(scope, 'PreSignUpFailedFilter', {
    logGroup,
    filterPattern: FilterPattern.literal(FAILED_PATTERN),
    metricNamespace: `FamilyHub/${stage}`,
    metricName: FAILED_METRIC,
    metricValue: '1',
  })
  const topic = Topic.fromTopicArn(
    scope,
    'AlarmTopic',
    `arn:${scope.partition}:sns:${scope.region}:${scope.account}:family-hub-${stage}-alarms`,
  )
  const alarm = new Alarm(scope, 'PreSignUpErrors', {
    alarmName: `family-hub-${stage}-pre-sign-up-errors`,
    metric: failed.metric({ statistic: 'Sum', period: Duration.minutes(5) }),
    threshold: 1,
    evaluationPeriods: 1,
    comparisonOperator: ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
    treatMissingData: TreatMissingData.NOT_BREACHING,
  })
  alarm.addAlarmAction(new SnsAction(topic))
}
