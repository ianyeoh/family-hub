import { type App, Validations } from 'aws-cdk-lib'
import { AwsSolutionsChecks } from 'cdk-nag'
import { getStageConfig, type StageName } from '../config/stages'
import { applyAppTags } from './app-tags'
import { BudgetStack } from './budget-stack'
import { buildStackName } from './stack-name'
import { WebStack } from './web-stack'

export function composeFamilyHubApp(app: App, stage: StageName): void {
  const config = getStageConfig(stage)
  const env = { account: config.account, region: config.region }
  applyAppTags(app, stage)
  new BudgetStack(app, buildStackName(stage, 'Budget'), { stage, config, env })
  new WebStack(app, buildStackName(stage, 'Web'), { stage, config, env })
  Validations.of(app).addPlugins(
    new AwsSolutionsChecks(app, { verbose: true, writeSuppressionsToCloudFormation: true }),
  )
}
