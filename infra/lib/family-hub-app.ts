import { type App, Validations } from 'aws-cdk-lib'
import { AwsSolutionsChecks } from 'cdk-nag'
import { getStageConfig, type StageName } from '../config/stages'
import { applyAppTags } from './app-tags'
import { AuthStack } from './auth-stack'
import { BudgetStack } from './budget-stack'
import { DataStack } from './data-stack'
import { buildStackName } from './stack-name'
import { WebStack } from './web-stack'

export function composeFamilyHubApp(app: App, stage: StageName): void {
  const config = getStageConfig(stage)
  const env = { account: config.account, region: config.region }
  applyAppTags(app, stage)
  const budgetStack = new BudgetStack(app, buildStackName(stage, 'Budget'), {
    stage,
    config,
    env,
  })
  const dataStack = new DataStack(app, buildStackName(stage, 'Data'), { stage, config, env })
  dataStack.addStackDependency(budgetStack)
  new WebStack(app, buildStackName(stage, 'Web'), { stage, config, env })
  const authStack = new AuthStack(app, buildStackName(stage, 'Auth'), { stage, env })
  authStack.addStackDependency(budgetStack)
  Validations.of(app).addPlugins(
    new AwsSolutionsChecks(app, { verbose: true, writeSuppressionsToCloudFormation: true }),
  )
}
