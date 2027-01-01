import { App, Stack } from 'aws-cdk-lib'
import { Template } from 'aws-cdk-lib/assertions'
import { describe, expect, it } from 'vitest'
import { composeFamilyHubApp } from '../lib/family-hub-app'
import { FIXTURE_LAMBDA_DIST } from './support/lambda-fixture'
import { resourcesOf } from './support/template-resources'

const RETENTION_DAYS = 30

describe('FH-38 log retention', () => {
  it('keeps every log group in every stack 30 days', () => {
    const app = new App()
    composeFamilyHubApp(app, 'dev', { lambdaDistPath: FIXTURE_LAMBDA_DIST })
    app.synth()
    const groups = app.node.children
      .filter((child): child is Stack => Stack.isStack(child))
      .flatMap((stack) => resourcesOf(Template.fromStack(stack), 'AWS::Logs::LogGroup'))

    expect(groups.length).toBeGreaterThan(0)
    for (const group of groups) expect(group.properties.RetentionInDays).toBe(RETENTION_DAYS)
  })
})
