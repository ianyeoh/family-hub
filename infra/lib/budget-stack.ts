import { Stack, type StackProps } from 'aws-cdk-lib'
import { CfnBudget } from 'aws-cdk-lib/aws-budgets'
import type { Construct } from 'constructs'
import type { StageConfig, StageName } from '../config/stages'

export interface BudgetStackProps extends StackProps {
  stage: StageName
  config: StageConfig
}

const ALERT_THRESHOLD_PERCENTAGES = [50, 80, 100]

export const BUDGETED_SERVICES = [
  'AWS Lambda',
  'Amazon API Gateway',
  'Amazon DynamoDB',
  'Amazon Simple Storage Service',
  'Amazon CloudFront',
  'Amazon Cognito',
  'Amazon Simple Email Service',
  'AWS AppSync',
  'AmazonCloudWatch',
  'AWS Key Management Service',
  'Amazon Simple Queue Service',
  'Amazon Simple Notification Service',
  'Amazon EventBridge',
  'CloudWatch Events',
  'AWS Secrets Manager',
  'AWS Systems Manager',
]

export class BudgetStack extends Stack {
  constructor(scope: Construct, id: string, props: BudgetStackProps) {
    const { stage, config, ...stackProps } = props
    super(scope, id, stackProps)

    new CfnBudget(this, 'MonthlyBudget', {
      budget: {
        budgetName: `family-hub-${stage}-monthly`,
        budgetType: 'COST',
        timeUnit: 'MONTHLY',
        budgetLimit: { amount: config.monthlyCapUsd, unit: 'USD' },
        costFilters: { Service: BUDGETED_SERVICES },
      },
      notificationsWithSubscribers: ALERT_THRESHOLD_PERCENTAGES.map((threshold) => ({
        notification: {
          notificationType: 'ACTUAL',
          comparisonOperator: 'GREATER_THAN',
          thresholdType: 'PERCENTAGE',
          threshold,
        },
        subscribers: [{ subscriptionType: 'EMAIL', address: config.alertEmail }],
      })),
    })
  }
}
