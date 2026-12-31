import { App, Stack } from 'aws-cdk-lib'
import { Match, Template } from 'aws-cdk-lib/assertions'
import { Code, Function as LambdaFunction, Runtime } from 'aws-cdk-lib/aws-lambda'
import { LogGroup } from 'aws-cdk-lib/aws-logs'
import { Queue } from 'aws-cdk-lib/aws-sqs'
import { Topic } from 'aws-cdk-lib/aws-sns'
import { describe, expect, it } from 'vitest'
import { getStageConfig } from '../config/stages'
import { ApiAlarms } from '../lib/api-alarms'
import { ApiStack } from '../lib/api-stack'
import { applyAppTags } from '../lib/app-tags'
import { AuthStack } from '../lib/auth-stack'
import { DataStack } from '../lib/data-stack'
import { buildStackName } from '../lib/stack-name'
import { FIXTURE_LAMBDA_DIST } from './support/lambda-fixture'
import { resourcesOf } from './support/template-resources'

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
  const queues = Array.from({ length: queueCount }, (_, index) => new Queue(stack, `Queue${index}`))
  new ApiAlarms(stack, 'Alarms', {
    stage: 'dev',
    topic,
    functions,
    httpApiId: 'api-id-1',
    queues,
    logGroup: new LogGroup(stack, 'Logs'),
  })
  return Template.fromStack(stack)
}

function alarmNamed(template: Template, name: string): Record<string, unknown> {
  const found = Object.values(
    template.findResources('AWS::CloudWatch::Alarm', { Properties: { AlarmName: name } }),
  )
  expect(found).toHaveLength(1)
  return Object.fromEntries(Object.entries(found[0].Properties))
}

function metricQueries(alarm: Record<string, unknown>): Record<string, unknown>[] {
  const queries = alarm.Metrics
  return Array.isArray(queries) ? queries : []
}

function buildApiStack(): { stack: ApiStack; template: Template } {
  const app = new App()
  applyAppTags(app, 'dev')
  const data = new DataStack(app, buildStackName('dev', 'Data'), { stage: 'dev', config })
  const auth = new AuthStack(app, buildStackName('dev', 'Auth'), { stage: 'dev' })
  const stack = new ApiStack(app, buildStackName('dev', 'Api'), {
    stage: 'dev',
    config,
    table: data.table,
    documentsBucket: data.documentsBucket,
    userPool: auth.userPool,
    userPoolClient: auth.webClient,
    lambdaDistPath: FIXTURE_LAMBDA_DIST,
  })
  return { stack, template: Template.fromStack(stack) }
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
    expect(alarm).toMatchObject({
      Threshold: 1,
      Period: undefined,
      TreatMissingData: 'notBreaching',
    })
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

    template.resourceCountIs('AWS::CloudWatch::Alarm', 4)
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

  it('sends every alarm to the topic', () => {
    const template = buildAlarms(2)
    const alarms = resourcesOf(template, 'AWS::CloudWatch::Alarm')

    expect(alarms).toHaveLength(5)
    for (const alarm of alarms) {
      expect(alarm.properties.AlarmActions).toEqual([{ Ref: Match.stringLikeRegexp('^Topic') }])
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
    const policies = resourcesOf(template, 'AWS::SNS::TopicPolicy')
    const statements = policies.flatMap((policy) => {
      const document = policy.properties.PolicyDocument
      return typeof document === 'object' && document !== null && 'Statement' in document
        ? Array.from(Object(document.Statement))
        : []
    })
    const allows = statements.filter((statement) => Object(statement).Effect === 'Allow')

    expect(allows).toHaveLength(1)
    expect(allows[0]).toMatchObject({
      Action: 'sns:Publish',
      Principal: { Service: 'cloudwatch.amazonaws.com' },
      Condition: { StringEquals: { 'aws:SourceAccount': { Ref: 'AWS::AccountId' } } },
    })
  })

  it('has no wildcard allow and no other account in the topic policy', () => {
    const { template } = buildApiStack()
    const text = JSON.stringify(resourcesOf(template, 'AWS::SNS::TopicPolicy'))
    const allowsOnly = JSON.stringify(
      resourcesOf(template, 'AWS::SNS::TopicPolicy').flatMap((policy) =>
        Array.from(Object(Object(policy.properties.PolicyDocument).Statement)).filter(
          (statement) => Object(statement).Effect === 'Allow',
        ),
      ),
    )

    expect(allowsOnly).not.toContain('"*"')
    expect(allowsOnly).not.toContain('"AWS"')
    expect(text).not.toMatch(/\d{12}/)
  })

  it('watches the api and authorizer functions and the api log group', () => {
    const { template } = buildApiStack()

    template.resourceCountIs('AWS::CloudWatch::Alarm', 4)
    template.hasResourceProperties('AWS::Logs::MetricFilter', {
      LogGroupName: '/aws/lambda/family-hub-dev-api',
    })
  })
})
