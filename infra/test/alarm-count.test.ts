import { App, Stack } from 'aws-cdk-lib'
import { Template } from 'aws-cdk-lib/assertions'
import { describe, expect, it } from 'vitest'
import { composeFamilyHubApp } from '../lib/family-hub-app'
import { FIXTURE_LAMBDA_DIST } from './support/lambda-fixture'

const FREE_ALARM_LIMIT = 10

function stacksOf(app: App): Stack[] {
  return app.node.children.filter((child): child is Stack => Stack.isStack(child))
}

describe('FH-38 alarm count', () => {
  it('keeps the app within the free alarm limit', () => {
    const app = new App()
    composeFamilyHubApp(app, 'dev', { lambdaDistPath: FIXTURE_LAMBDA_DIST })
    app.synth()
    const total = stacksOf(app)
      .map((stack) =>
        Object.keys(Template.fromStack(stack).findResources('AWS::CloudWatch::Alarm')),
      )
      .reduce((sum, names) => sum + names.length, 0)

    expect(total).toBeGreaterThan(0)
    expect(total).toBeLessThanOrEqual(FREE_ALARM_LIMIT)
  })
})
