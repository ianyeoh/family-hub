import { Stack, Validations } from 'aws-cdk-lib'
import { Effect, PolicyStatement, ServicePrincipal } from 'aws-cdk-lib/aws-iam'
import { Subscription, SubscriptionProtocol, Topic } from 'aws-cdk-lib/aws-sns'
import type { StageName } from '../config/stages'

export function createAlarmTopic(scope: Stack, stage: StageName, alertEmail: string): Topic {
  const topic = new Topic(scope, 'AlarmTopic', {
    topicName: `family-hub-${stage}-alarms`,
  })
  topic.addToResourcePolicy(
    new PolicyStatement({
      effect: Effect.ALLOW,
      principals: [new ServicePrincipal('cloudwatch.amazonaws.com')],
      actions: ['sns:Publish'],
      resources: [topic.topicArn],
      conditions: {
        StringEquals: { 'aws:SourceAccount': scope.account },
        ArnLike: {
          'aws:SourceArn': `arn:aws:cloudwatch:${scope.region}:${scope.account}:alarm:family-hub-${stage}-*`,
        },
      },
    }),
  )
  new Subscription(scope, 'AlarmEmailSubscription', {
    topic,
    protocol: SubscriptionProtocol.EMAIL,
    endpoint: alertEmail,
  })
  Validations.of(topic).acknowledge({
    id: 'AwsSolutions-SNS3',
    reason:
      'No Deny on insecure transport: a Principal * statement can trip the world-accessible topic scan. See docs/adr/0025-cdk-nag-suppression-alarm-topic.md.',
  })
  return topic
}
