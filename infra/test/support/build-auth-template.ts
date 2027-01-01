import { App } from 'aws-cdk-lib'
import { Template } from 'aws-cdk-lib/assertions'
import { applyAppTags } from '../../lib/app-tags'
import { AuthStack } from '../../lib/auth-stack'
import { buildStackName } from '../../lib/stack-name'

export function buildAuthTemplate(): Template {
  const app = new App()
  applyAppTags(app, 'dev')
  const stack = new AuthStack(app, buildStackName('dev', 'Auth'), { stage: 'dev' })
  return Template.fromStack(stack)
}
