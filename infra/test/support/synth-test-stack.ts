import { App, Stack } from 'aws-cdk-lib'
import { Template } from 'aws-cdk-lib/assertions'
import type { StageName } from '../../config/stages'
import { applyAppTags } from '../../lib/app-tags'
import { buildStackName } from '../../lib/stack-name'

export function synthTestStack(stage: StageName): Template {
  const app = new App()
  applyAppTags(app, stage)
  const stack = new Stack(app, 'TestStack', { stackName: buildStackName(stage, 'Test') })
  return Template.fromStack(stack)
}
