import { Match } from 'aws-cdk-lib/assertions'
import { describe, expect, it } from 'vitest'
import { getStageConfig } from '../config/stages'
import { buildApiStack } from './support/build-api-stack'
import { logicalIdsOf, statementsOf } from './support/template-resources'

const config = getStageConfig('dev')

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
