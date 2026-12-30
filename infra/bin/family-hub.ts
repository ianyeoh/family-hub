import { App, Aspects } from 'aws-cdk-lib'
import { AwsSolutionsChecks } from 'cdk-nag'
import { getStageConfig, parseStageName } from '../config/stages'
import { applyAppTags } from '../lib/app-tags'
import { BudgetStack } from '../lib/budget-stack'
import { buildStackName } from '../lib/stack-name'
import { WebStack } from '../lib/web-stack'

const app = new App()
const stage = parseStageName(app.node.tryGetContext('stage'))
const config = getStageConfig(stage)
applyAppTags(app, stage)
new BudgetStack(app, buildStackName(stage, 'Budget'), {
  stage,
  config,
  env: { account: config.account, region: config.region },
})
new WebStack(app, buildStackName(stage, 'Web'), {
  stage,
  config,
  env: { account: config.account, region: config.region },
})
Aspects.of(app).add(new AwsSolutionsChecks({ verbose: true }))
app.synth()
