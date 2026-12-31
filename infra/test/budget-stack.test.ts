import { App, Validations } from 'aws-cdk-lib'
import { Match, Template } from 'aws-cdk-lib/assertions'
import { AwsSolutionsChecks } from 'cdk-nag'
import { describe, expect, it } from 'vitest'
import { getStageConfig } from '../config/stages'
import { applyAppTags } from '../lib/app-tags'
import { BudgetStack } from '../lib/budget-stack'
import { buildStackName } from '../lib/stack-name'

const config = getStageConfig('dev')

function buildBudgetApp(): { app: App; stack: BudgetStack; template: Template } {
  const app = new App()
  applyAppTags(app, 'dev')
  const stack = new BudgetStack(app, buildStackName('dev', 'Budget'), { stage: 'dev', config })
  return { app, stack, template: Template.fromStack(stack) }
}

describe('F16 budget stack', () => {
  it('creates one budget named family-hub-dev-monthly', () => {
    const { template } = buildBudgetApp()

    template.resourceCountIs('AWS::Budgets::Budget', 1)
    template.hasResourceProperties('AWS::Budgets::Budget', {
      Budget: Match.objectLike({ BudgetName: 'family-hub-dev-monthly' }),
    })
  })

  it('caps spend at the dev monthly limit in USD as a monthly cost budget', () => {
    const { template } = buildBudgetApp()

    template.hasResourceProperties('AWS::Budgets::Budget', {
      Budget: Match.objectLike({
        BudgetType: 'COST',
        TimeUnit: 'MONTHLY',
        BudgetLimit: { Amount: 10, Unit: 'USD' },
      }),
    })
  })

  it('filters the budget to the services the project uses, not to a cost allocation tag', () => {
    const { template } = buildBudgetApp()

    template.hasResourceProperties('AWS::Budgets::Budget', {
      Budget: Match.objectLike({
        CostFilters: {
          Service: [
            'AWS Lambda',
            'Amazon API Gateway',
            'Amazon DynamoDB',
            'Amazon Simple Storage Service',
            'Amazon CloudFront',
            'Amazon Cognito',
            'Amazon Simple Email Service',
          ],
        },
      }),
    })
    expect(JSON.stringify(template.toJSON())).not.toContain('TagKeyValue')
  })

  it('alerts at 50, 80 and 100 percent of actual spend', () => {
    const { template } = buildBudgetApp()

    const notifications = [50, 80, 100].map((threshold) => ({
      Notification: {
        NotificationType: 'ACTUAL',
        ComparisonOperator: 'GREATER_THAN',
        ThresholdType: 'PERCENTAGE',
        Threshold: threshold,
      },
      Subscribers: [{ SubscriptionType: 'EMAIL', Address: config.alertEmail }],
    }))
    template.hasResourceProperties('AWS::Budgets::Budget', {
      NotificationsWithSubscribers: notifications,
    })
  })

  it('contains no resource other than the budget', () => {
    const { template } = buildBudgetApp()

    expect(template.toJSON().Resources).toStrictEqual(
      template.findResources('AWS::Budgets::Budget'),
    )
  })

  it('has no cdk-nag errors', () => {
    const app = new App()
    Validations.of(app).addPlugins(new AwsSolutionsChecks(app))
    new BudgetStack(app, buildStackName('dev', 'Budget'), { stage: 'dev', config })

    expect(() => app.synth()).not.toThrow()
  })

  it('carries the project tags on the budget resource itself', () => {
    const { template } = buildBudgetApp()

    template.hasResourceProperties('AWS::Budgets::Budget', {
      ResourceTags: [
        { Key: 'managed-by', Value: 'cdk' },
        { Key: 'owner', Value: 'dr-eggbot' },
        { Key: 'project', Value: 'family-hub' },
        { Key: 'repo', Value: 'ianyeoh/family-hub' },
        { Key: 'stage', Value: 'dev' },
      ],
    })
  })
})
