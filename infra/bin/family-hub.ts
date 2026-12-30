import { App, Aspects } from 'aws-cdk-lib'
import { AwsSolutionsChecks } from 'cdk-nag'
import { getStageConfig, parseStageName } from '../config/stages'
import { applyAppTags } from '../lib/app-tags'

const app = new App()
const stage = parseStageName(app.node.tryGetContext('stage'))
getStageConfig(stage)
applyAppTags(app, stage)
Aspects.of(app).add(new AwsSolutionsChecks({ verbose: true }))
app.synth()
