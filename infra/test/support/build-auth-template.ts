import { App } from 'aws-cdk-lib'
import { Template } from 'aws-cdk-lib/assertions'
import { applyAppTags } from '../../lib/app-tags'
import { addAuthStack } from './add-auth-stack'

export function buildAuthTemplate(): Template {
  const app = new App()
  applyAppTags(app, 'dev')
  return Template.fromStack(addAuthStack(app).auth)
}
