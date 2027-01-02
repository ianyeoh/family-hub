import { App, Stack } from 'aws-cdk-lib'
import { Template } from 'aws-cdk-lib/assertions'
import { Bucket } from 'aws-cdk-lib/aws-s3'
import { BucketDeployment, Source } from 'aws-cdk-lib/aws-s3-deployment'
import { describe, expect, it } from 'vitest'
import { composeFamilyHubApp } from '../lib/family-hub-app'
import { buildStackName } from '../lib/stack-name'
import { addWebStack, buildWebApp } from './support/build-web-app'
import { FIXTURE_LAMBDA_DIST } from './support/lambda-fixture'
import { readRuntimeConfigAsset } from './support/runtime-config-asset'

const HOST_PATTERN = /^[A-Za-z0-9.-]+$/

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null
    ? Object.fromEntries(Object.entries(value))
    : {}
}

function synthWeb(): { template: Template; config: Record<string, unknown> } {
  const app = new App()
  composeFamilyHubApp(app, 'dev', { lambdaDistPath: FIXTURE_LAMBDA_DIST })
  const stack = app.node.findChild(buildStackName('dev', 'Web'))
  if (!Stack.isStack(stack)) throw new Error('web stack not found')
  const assembly = app.synth()
  const template = Template.fromJSON(asRecord(assembly.getStackByName(stack.stackName).template))
  return { template, config: readRuntimeConfigAsset(app, stack) }
}

function resolveMarkers(
  config: Record<string, unknown>,
  template: Template,
): Record<string, unknown> {
  const markers = Object.values(template.findResources('Custom::CDKBucketDeployment')).flatMap(
    (resource) => {
      const list = asRecord(resource.Properties).SourceMarkers
      return Array.isArray(list) ? list.map(asRecord) : []
    },
  )
  const byName = Object.fromEntries(markers.flatMap((marker) => Object.entries(marker)))
  return Object.fromEntries(
    Object.entries(config).map(([key, value]) => [
      key,
      typeof value === 'string' && value in byName ? byName[value] : value,
    ]),
  )
}

describe('web stack runtime config', () => {
  it('takes the realtime hosts and the user pool id from the Realtime and Auth stacks', () => {
    const synthesized = synthWeb()
    const config = resolveMarkers(synthesized.config, synthesized.template)

    const http = JSON.stringify(config.realtimeHttpHost)
    const realtime = JSON.stringify(config.realtimeRealtimeHost)
    expect(http).toContain(buildStackName('dev', 'Realtime'))
    expect(realtime).toContain(buildStackName('dev', 'Realtime'))
    expect(http).not.toEqual(realtime)
    expect(JSON.stringify(config.cognitoUserPoolId)).toContain(buildStackName('dev', 'Auth'))
    expect(config.cognitoClientId).not.toBe('')
  })

  it('writes host names the web loader accepts when the hosts are literal', () => {
    const { app, stack } = buildWebApp()
    const config = readRuntimeConfigAsset(app, stack)

    expect(config.realtimeHttpHost).toMatch(HOST_PATTERN)
    expect(config.realtimeRealtimeHost).toMatch(HOST_PATTERN)
    expect(config.realtimeHttpHost).not.toMatch(/^[a-z]+:\/\//)
    expect(config.cognitoUserPoolId).not.toBe('')
    expect(config.signInProviders).toEqual([])
  })

  it('reads the runtime config deployment asset when another asset also holds a config.json', () => {
    const app = new App()
    const stack = addWebStack(app)
    const destinationBucket = new Bucket(stack, 'DecoyBucket')
    for (const stage of ['decoy-a', 'decoy-b', 'decoy-c', 'decoy-d']) {
      new BucketDeployment(stack, `Decoy-${stage}`, {
        destinationBucket,
        sources: [Source.jsonData('config.json', { stage })],
      })
    }
    const config = readRuntimeConfigAsset(app, stack)

    expect(config.stage).toBe('dev')
    expect(config.apiBaseUrl).toBe('')
  })
})
