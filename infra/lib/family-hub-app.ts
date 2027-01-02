import { type App, Validations } from 'aws-cdk-lib'
import { AwsSolutionsChecks } from 'cdk-nag'
import { getStageConfig, type StageName } from '../config/stages'
import { applyAppTags } from './app-tags'
import { ApiStack } from './api-stack'
import { AuthStack } from './auth-stack'
import { BudgetStack } from './budget-stack'
import { DataStack } from './data-stack'
import { RealtimeStack } from './realtime-stack'
import { buildStackName } from './stack-name'
import { WebStack } from './web-stack'

export interface ComposeOptions {
  lambdaDistPath?: string
}

export function composeFamilyHubApp(
  app: App,
  stage: StageName,
  options: ComposeOptions = {},
): void {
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
  const authStack = new AuthStack(app, buildStackName(stage, 'Auth'), {
    stage,
    env,
    table: dataStack.table,
    ...options,
  })
  authStack.addStackDependency(budgetStack)
  authStack.addStackDependency(dataStack)
  const realtimeStack = new RealtimeStack(app, buildStackName(stage, 'Realtime'), {
    stage,
    env,
    table: dataStack.table,
    userPoolId: authStack.userPool.userPoolId,
    userPoolClientId: authStack.webClient.userPoolClientId,
    ...options,
  })
  realtimeStack.addStackDependency(dataStack)
  realtimeStack.addStackDependency(authStack)
  const apiStack = new ApiStack(app, buildStackName(stage, 'Api'), {
    stage,
    config,
    env,
    table: dataStack.table,
    documentsBucket: dataStack.documentsBucket,
    userPool: authStack.userPool,
    userPoolClient: authStack.webClient,
    realtimeHttpHost: realtimeStack.eventApi.httpDns,
    realtimeApiArn: realtimeStack.eventApi.apiArn,
    ...options,
  })
  apiStack.addStackDependency(dataStack)
  apiStack.addStackDependency(authStack)
  apiStack.addStackDependency(realtimeStack)
  const webStack = new WebStack(app, buildStackName(stage, 'Web'), {
    stage,
    config,
    env,
    apiEndpoint: apiStack.httpApi.apiEndpoint,
    userPool: authStack.userPool,
    userPoolClient: authStack.webClient,
    realtimeHttpHost: realtimeStack.eventApi.httpDns,
    realtimeRealtimeHost: realtimeStack.eventApi.realtimeDns,
  })
  webStack.addStackDependency(apiStack)
  webStack.addStackDependency(authStack)
  webStack.addStackDependency(realtimeStack)
  Validations.of(app).addPlugins(
    new AwsSolutionsChecks(app, { verbose: true, writeSuppressionsToCloudFormation: true }),
  )
}
