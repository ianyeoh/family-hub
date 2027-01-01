import { App, Stack } from 'aws-cdk-lib'
import { Match, Template } from 'aws-cdk-lib/assertions'
import { Code, Function as LambdaFunction, Runtime } from 'aws-cdk-lib/aws-lambda'
import { LogGroup } from 'aws-cdk-lib/aws-logs'
import { Queue } from 'aws-cdk-lib/aws-sqs'
import { Topic } from 'aws-cdk-lib/aws-sns'
import { describe, expect, it } from 'vitest'
import { getStageConfig } from '../config/stages'
import { ApiAlarms } from '../lib/api-alarms'
import { buildApiStack } from './support/build-api-stack'
import { logicalIdsOf, resourcesOf, statementsOf } from './support/template-resources'

const config = getStageConfig('dev')
const FIVE_MINUTES = 300

function buildAlarms(queueCount: number): Template {
  const stack = new Stack(new App(), 'AlarmTest')
  const topic = new Topic(stack, 'Topic')
  const functions = ['one', 'two'].map(
    (name) =>
      new LambdaFunction(stack, `Fn-${name}`, {
        runtime: Runtime.NODEJS_24_X,
        handler: 'index.handler',
        code: Code.fromInline('exports.handler = async () => ({})'),
      }),
  )
  const queues = Array.from(
    { length: queueCount },
    (_, index) => new Queue(stack, `Queue${String(index)}`),
  )
  new ApiAlarms(stack, 'Alarms', {
    stage: 'dev',
    topic,
    functions,
    httpApiId: 'api-id-1',
    queues,
    logGroup: new LogGroup(stack, 'Logs'),
    cleanupLogGroup: new LogGroup(stack, 'CleanupLogs'),
  })
  return Template.fromStack(stack)
}

function alarmNamed(template: Template, name: string): Record<string, unknown> {
  const found = resourcesOf(template, 'AWS::CloudWatch::Alarm').filter(
    (alarm) => alarm.properties.AlarmName === name,
  )
  const [alarm] = found
  expect(found).toHaveLength(1)
  if (alarm === undefined) throw new Error(`no alarm ${name}`)
  return alarm.properties
}

function metricQueries(alarm: Record<string, unknown>): Record<string, unknown>[] {
  const queries = alarm.Metrics
  return Array.isArray(queries) ? queries.map((query: Record<string, unknown>) => query) : []
}

describe('FH-38 alarms', () => {
  it('sums Errors over both functions in one alarm', () => {
    const alarm = alarmNamed(buildAlarms(0), 'family-hub-dev-lambda-errors')
    const queries = metricQueries(alarm)
    const expression = queries.find((query) => query.Expression !== undefined)
    const metrics = queries.filter((query) => query.MetricStat !== undefined)

    expect(expression?.Expression).toMatch(/^SUM\(\[\w+,\w+\]\)$/)
    expect(metrics).toHaveLength(2)
    for (const query of metrics) {
      expect(query).toMatchObject({
        MetricStat: { Metric: { MetricName: 'Errors' }, Period: FIVE_MINUTES, Stat: 'Sum' },
      })
    }
    expect(alarm).toMatchObject({
      Threshold: 1,
      EvaluationPeriods: 1,
      ComparisonOperator: 'GreaterThanOrEqualToThreshold',
      TreatMissingData: 'notBreaching',
    })
  })

  it('sums Throttles over both functions in one alarm', () => {
    const alarm = alarmNamed(buildAlarms(0), 'family-hub-dev-lambda-throttles')
    const queries = metricQueries(alarm)

    expect(queries.find((query) => query.Expression !== undefined)?.Expression).toMatch(
      /^SUM\(\[\w+,\w+\]\)$/,
    )
    expect(queries.filter((query) => query.MetricStat !== undefined)).toHaveLength(2)
    for (const query of queries.filter((entry) => entry.MetricStat !== undefined)) {
      expect(query).toMatchObject({ MetricStat: { Metric: { MetricName: 'Throttles' } } })
    }
    expect(alarm).toMatchObject({ Threshold: 1, TreatMissingData: 'notBreaching' })
  })

  it('alarms on API Gateway 5xx at 5 in 5 minutes', () => {
    expect(alarmNamed(buildAlarms(0), 'family-hub-dev-api-5xx')).toMatchObject({
      Namespace: 'AWS/ApiGateway',
      MetricName: '5xx',
      Dimensions: [{ Name: 'ApiId', Value: 'api-id-1' }],
      Statistic: 'Sum',
      Period: FIVE_MINUTES,
      Threshold: 5,
      EvaluationPeriods: 1,
    })
  })

  it('takes the maximum depth over both queues in one alarm', () => {
    const alarm = alarmNamed(buildAlarms(2), 'family-hub-dev-queue-depth')
    const queries = metricQueries(alarm)
    const metrics = queries.filter((query) => query.MetricStat !== undefined)

    expect(queries.find((query) => query.Expression !== undefined)?.Expression).toMatch(
      /^MAX\(\[\w+,\w+\]\)$/,
    )
    expect(metrics).toHaveLength(2)
    for (const query of metrics) {
      expect(query).toMatchObject({
        MetricStat: {
          Metric: { MetricName: 'ApproximateNumberOfMessagesVisible' },
          Period: FIVE_MINUTES,
          Stat: 'Maximum',
        },
      })
    }
    expect(alarm).toMatchObject({ Threshold: 1, EvaluationPeriods: 1 })
  })

  it('creates no queue alarm without queues', () => {
    const template = buildAlarms(0)

    template.resourceCountIs('AWS::CloudWatch::Alarm', 5)
    template.resourcePropertiesCountIs(
      'AWS::CloudWatch::Alarm',
      { AlarmName: 'family-hub-dev-queue-depth' },
      0,
    )
  })

  it('filters error logs with the exact pattern and alarms on the metric', () => {
    const template = buildAlarms(0)

    template.hasResourceProperties('AWS::Logs::MetricFilter', {
      FilterPattern: '{ $.level = "error" }',
      MetricTransformations: [
        { MetricNamespace: 'FamilyHub/dev', MetricName: 'ApiErrorLogs', MetricValue: '1' },
      ],
    })
    expect(alarmNamed(template, 'family-hub-dev-api-error-logs')).toMatchObject({
      Namespace: 'FamilyHub/dev',
      MetricName: 'ApiErrorLogs',
      Statistic: 'Sum',
      Period: FIVE_MINUTES,
      Threshold: 1,
    })
  })

  it('alarms on a failed invite cleanup result in the cleanup log group', () => {
    const template = buildAlarms(0)

    template.hasResourceProperties('AWS::Logs::MetricFilter', {
      FilterPattern: '{ $.code = "INVITE_CLEANUP" && $.result = "failed" }',
      MetricTransformations: [
        { MetricNamespace: 'FamilyHub/dev', MetricName: 'InviteCleanupFailed', MetricValue: '1' },
      ],
    })
    expect(alarmNamed(template, 'family-hub-dev-invite-cleanup-failed')).toMatchObject({
      Namespace: 'FamilyHub/dev',
      MetricName: 'InviteCleanupFailed',
      Statistic: 'Sum',
      Threshold: 1,
    })
  })

  it('sends every alarm to the topic', () => {
    const template = buildAlarms(2)
    const alarms = resourcesOf(template, 'AWS::CloudWatch::Alarm')
    const [topicId] = Object.keys(template.findResources('AWS::SNS::Topic'))

    expect(alarms).toHaveLength(6)
    for (const alarm of alarms) {
      expect(alarm.properties.AlarmActions).toEqual([{ Ref: topicId }])
    }
  })
})

describe('FH-38 alarm topic in the api stack', () => {
  it('creates the topic family-hub-dev-alarms with one email subscription', () => {
    const { template } = buildApiStack()

    template.hasResourceProperties('AWS::SNS::Topic', { TopicName: 'family-hub-dev-alarms' })
    template.resourceCountIs('AWS::SNS::Topic', 1)
    template.resourceCountIs('AWS::SNS::Subscription', 1)
    template.hasResourceProperties('AWS::SNS::Subscription', {
      Protocol: 'email',
      Endpoint: config.alertEmail,
    })
  })

  it('lets only CloudWatch publish, limited to this account', () => {
    const { template } = buildApiStack()
    const statements = statementsOf(template, 'AWS::SNS::TopicPolicy')
    const allows = statements.filter((statement) => statement.Effect === 'Allow')

    expect(allows).toHaveLength(1)
    expect(allows[0]).toMatchObject({
      Action: 'sns:Publish',
      Principal: { Service: 'cloudwatch.amazonaws.com' },
      Condition: { StringEquals: { 'aws:SourceAccount': { Ref: 'AWS::AccountId' } } },
    })
  })

  it('limits publishing to alarms of this stage in this account and region', () => {
    const { template } = buildApiStack()
    const [allow] = statementsOf(template, 'AWS::SNS::TopicPolicy')

    expect(allow).toMatchObject({
      Condition: {
        ArnLike: {
          'aws:SourceArn': {
            'Fn::Join': [
              '',
              [
                'arn:aws:cloudwatch:',
                { Ref: 'AWS::Region' },
                ':',
                { Ref: 'AWS::AccountId' },
                ':alarm:family-hub-dev-*',
              ],
            ],
          },
        },
      },
    })
  })

  it('has no * principal in any statement and no other account in the topic policy', () => {
    const { template } = buildApiStack()
    const statements = statementsOf(template, 'AWS::SNS::TopicPolicy')
    const text = JSON.stringify(statements)

    expect(statements.length).toBeGreaterThan(0)
    expect(text).not.toContain('"Principal":"*"')
    expect(text).not.toContain('"*"')
    expect(text).not.toContain('"AWS"')
    expect(text).not.toMatch(/\d{12}/)
  })

  it('keeps the alert email address out of every logical id', () => {
    const { template } = buildApiStack()
    const ids = logicalIdsOf(template).join(' ').toLowerCase()
    const [localPart = '', domain = ''] = config.alertEmail.toLowerCase().split('@')

    expect(localPart).not.toBe('')
    expect(ids).not.toContain(localPart.replace(/[^a-z0-9]/g, ''))
    expect(ids).not.toContain(domain.replace(/[^a-z0-9]/g, ''))
  })

  it('watches the api and authorizer functions and the api log group', () => {
    const { template } = buildApiStack()

    template.resourceCountIs('AWS::CloudWatch::Alarm', 6)
    template.hasResourceProperties('AWS::Logs::MetricFilter', {
      LogGroupName: { Ref: Match.stringLikeRegexp('^ApiLogGroup') },
    })
  })

  it('watches the jobs dead-letter queue depth', () => {
    const { template } = buildApiStack()

    template.hasResourceProperties('AWS::CloudWatch::Alarm', {
      AlarmName: 'family-hub-dev-queue-depth',
      Metrics: Match.arrayWith([
        Match.objectLike({
          MetricStat: Match.objectLike({
            Metric: Match.objectLike({
              Dimensions: [
                {
                  Name: 'QueueName',
                  Value: {
                    'Fn::GetAtt': [Match.stringLikeRegexp('^JobsDeadLetterQueue'), 'QueueName'],
                  },
                },
              ],
            }),
          }),
        }),
      ]),
    })
  })
})
