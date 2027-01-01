import { App, Stack } from 'aws-cdk-lib'
import { Bucket } from 'aws-cdk-lib/aws-s3'
import { describe, expect, it } from 'vitest'
import { composeFamilyHubApp } from '../lib/family-hub-app'
import { FIXTURE_LAMBDA_DIST } from './support/lambda-fixture'

const SYNTH_TIMEOUT_MS = 30_000

describe('F15 cdk-nag enforcement', { timeout: SYNTH_TIMEOUT_MS }, () => {
  it('fails synth when a stack has an unsuppressed AwsSolutions finding', () => {
    const app = new App()
    composeFamilyHubApp(app, 'dev', { lambdaDistPath: FIXTURE_LAMBDA_DIST })
    new Bucket(new Stack(app, 'FamilyHub-Dev-Violation'), 'OpenBucket')

    expect(() => app.synth()).toThrow(/AwsSolutions-S1/)
  })

  it('synthesizes the family hub app with every finding suppressed', () => {
    const app = new App()
    composeFamilyHubApp(app, 'dev', { lambdaDistPath: FIXTURE_LAMBDA_DIST })

    expect(() => app.synth()).not.toThrow()
  })
})
