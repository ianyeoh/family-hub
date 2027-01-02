import { Match } from 'aws-cdk-lib/assertions'
import { describe, expect, it } from 'vitest'
import { buildAuthTemplate } from './support/build-auth-template'
import { resourcesOf } from './support/template-resources'

const ALARM_NAME = 'family-hub-dev-pre-sign-up-errors'

describe('FH-357 pre sign-up trigger alarm', () => {
  it('counts failed link results in the trigger log group', () => {
    buildAuthTemplate().hasResourceProperties('AWS::Logs::MetricFilter', {
      LogGroupName: { Ref: Match.stringLikeRegexp('^PreSignUpLogGroup') },
      FilterPattern: '{ $.code = "FEDERATED_LINK" && $.result = "failed" }',
      MetricTransformations: [
        { MetricNamespace: 'FamilyHub/dev', MetricName: 'PreSignUpFailed', MetricValue: '1' },
      ],
    })
  })

  it('alarms on one failure in five minutes', () => {
    buildAuthTemplate().hasResourceProperties('AWS::CloudWatch::Alarm', {
      AlarmName: ALARM_NAME,
      Namespace: 'FamilyHub/dev',
      MetricName: 'PreSignUpFailed',
      Statistic: 'Sum',
      Period: 300,
      EvaluationPeriods: 1,
      Threshold: 1,
      ComparisonOperator: 'GreaterThanOrEqualToThreshold',
      TreatMissingData: 'notBreaching',
    })
  })

  it('sends the alarm to the alarm topic of the stage by name, with no cross-stack import', () => {
    const template = buildAuthTemplate()
    const alarm = resourcesOf(template, 'AWS::CloudWatch::Alarm').find(
      (candidate) => candidate.properties['AlarmName'] === ALARM_NAME,
    )

    expect(alarm?.properties['AlarmActions']).toEqual([
      {
        'Fn::Join': [
          '',
          [
            'arn:',
            { Ref: 'AWS::Partition' },
            ':sns:',
            { Ref: 'AWS::Region' },
            ':',
            { Ref: 'AWS::AccountId' },
            ':family-hub-dev-alarms',
          ],
        ],
      },
    ])
    expect(JSON.stringify(template.toJSON())).not.toContain('Fn::ImportValue')
    template.resourceCountIs('AWS::SNS::Topic', 0)
  })
})
