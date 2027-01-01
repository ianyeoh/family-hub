import { Validations } from 'aws-cdk-lib'
import { Match, type Template } from 'aws-cdk-lib/assertions'
import { AwsSolutionsChecks } from 'cdk-nag'
import { describe, expect, it } from 'vitest'
import { buildApiStack } from './support/build-api-stack'
import { resourcesOf, statementsOf } from './support/template-resources'

function policyStatements(template: Template): Record<string, unknown>[] {
  return statementsOf(template, 'AWS::SQS::QueuePolicy')
}

describe('FH-52 jobs queue and worker', () => {
  it('creates the jobs queue with a 360 second visibility timeout and a dead-letter queue after 3 receives', () => {
    const { template } = buildApiStack()

    template.hasResourceProperties('AWS::SQS::Queue', {
      QueueName: 'family-hub-dev-jobs',
      VisibilityTimeout: 360,
      RedrivePolicy: { maxReceiveCount: 3, deadLetterTargetArn: Match.anyValue() },
    })
    template.resourceCountIs('AWS::SQS::Queue', 2)
  })

  it('keeps dead-letter messages for 14 days', () => {
    buildApiStack().template.hasResourceProperties('AWS::SQS::Queue', {
      QueueName: 'family-hub-dev-jobs-dlq',
      MessageRetentionPeriod: 1_209_600,
    })
  })

  it('encrypts both queues with SQS managed keys', () => {
    const { template } = buildApiStack()

    const queues = resourcesOf(template, 'AWS::SQS::Queue')
    expect(queues).toHaveLength(2)
    for (const queue of queues) expect(queue.properties.SqsManagedSseEnabled).toBe(true)
  })

  it('requires TLS on both queues and allows no world or foreign account principal', () => {
    const { template } = buildApiStack()
    const statements = policyStatements(template)

    expect(resourcesOf(template, 'AWS::SQS::QueuePolicy')).toHaveLength(2)
    expect(statements.length).toBeGreaterThan(0)
    for (const statement of statements) {
      expect(statement.Effect).toBe('Deny')
      expect(JSON.stringify(statement.Condition)).toContain('aws:SecureTransport')
    }
    expect(JSON.stringify(statements)).not.toContain('"Effect":"Allow"')
  })

  it('runs the worker on nodejs26.x arm64 with 1769 MB and 60 seconds', () => {
    buildApiStack().template.hasResourceProperties('AWS::Lambda::Function', {
      FunctionName: 'family-hub-dev-worker',
      Runtime: 'nodejs26.x',
      Architectures: ['arm64'],
      MemorySize: 1769,
      Timeout: 60,
      Environment: {
        Variables: Match.objectLike({
          FH_JOBS_QUEUE_URL: Match.anyValue(),
          FH_TABLE_NAME: Match.anyValue(),
          FH_REALTIME_HTTP_ENDPOINT: Match.anyValue(),
        }),
      },
    })
  })

  it('keeps the worker log group 30 days', () => {
    buildApiStack().template.hasResourceProperties('AWS::Logs::LogGroup', {
      LogGroupName: '/aws/lambda/family-hub-dev-worker',
      RetentionInDays: 30,
    })
  })

  it('reads the queue with batch size 1 and reports batch item failures', () => {
    buildApiStack().template.hasResourceProperties('AWS::Lambda::EventSourceMapping', {
      BatchSize: 1,
      FunctionResponseTypes: ['ReportBatchItemFailures'],
    })
  })

  it('lets the api send to the jobs queue and nothing else on SQS', () => {
    const statements = statementsOf(buildApiStack().template, 'AWS::IAM::Policy')
    const sqs = statements.filter((statement) => JSON.stringify(statement.Action).includes('sqs:'))

    expect(sqs.flatMap((statement) => [statement.Action].flat()).sort()).toEqual([
      'sqs:ChangeMessageVisibility',
      'sqs:DeleteMessage',
      'sqs:GetQueueAttributes',
      'sqs:GetQueueAttributes',
      'sqs:GetQueueUrl',
      'sqs:GetQueueUrl',
      'sqs:ReceiveMessage',
      'sqs:SendMessage',
      'sqs:SendMessage',
      'sqs:SendMessage',
    ])
  })

  it('grants the worker appsync:EventPublish and uses no wildcard action', () => {
    const statements = statementsOf(buildApiStack().template, 'AWS::IAM::Policy')
    const actions = statements.flatMap((statement) => [statement.Action].flat().map(String))

    expect(actions).toContain('appsync:EventPublish')
    for (const action of actions) expect(action).not.toContain('*')
  })

  it('has no unacknowledged cdk-nag finding', () => {
    const { app } = buildApiStack()
    Validations.of(app).addPlugins(new AwsSolutionsChecks(app, { verbose: true }))

    expect(() => app.synth()).not.toThrow()
  })
})
