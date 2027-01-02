import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { App } from 'aws-cdk-lib'
import { Template } from 'aws-cdk-lib/assertions'
import { describe, expect, it } from 'vitest'
import { getStageConfig } from '../config/stages'
import { applyAppTags } from '../lib/app-tags'
import { AuthStack } from '../lib/auth-stack'
import { composeFamilyHubApp } from '../lib/family-hub-app'
import { buildStackName } from '../lib/stack-name'
import { WebStack } from '../lib/web-stack'
import { FIXTURE_LAMBDA_DIST } from './support/lambda-fixture'

const HOST_PATTERN = /^[A-Za-z0-9.-]+$/

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null
    ? Object.fromEntries(Object.entries(value))
    : {}
}

function synthWeb(): { template: Template; directory: string } {
  const app = new App()
  composeFamilyHubApp(app, 'dev', { lambdaDistPath: FIXTURE_LAMBDA_DIST })
  const assembly = app.synth()
  const stack = assembly.getStackByName(buildStackName('dev', 'Web'))
  return { template: Template.fromJSON(asRecord(stack.template)), directory: assembly.directory }
}

function readRuntimeConfig(directory: string): Record<string, unknown> {
  for (const entry of readdirSync(directory)) {
    try {
      const text = readFileSync(path.join(directory, entry, 'config.json'), 'utf8')
      return asRecord(JSON.parse(text))
    } catch {
      continue
    }
  }
  throw new Error('config.json asset not found')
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
    const { template, directory } = synthWeb()
    const config = resolveMarkers(readRuntimeConfig(directory), template)

    const http = JSON.stringify(config.realtimeHttpHost)
    const realtime = JSON.stringify(config.realtimeRealtimeHost)
    expect(http).toContain(buildStackName('dev', 'Realtime'))
    expect(realtime).toContain(buildStackName('dev', 'Realtime'))
    expect(http).not.toEqual(realtime)
    expect(JSON.stringify(config.cognitoUserPoolId)).toContain(buildStackName('dev', 'Auth'))
    expect(config.cognitoClientId).not.toBe('')
  })

  it('writes host names the web loader accepts when the hosts are literal', () => {
    const app = new App()
    applyAppTags(app, 'dev')
    const auth = new AuthStack(app, buildStackName('dev', 'Auth'), { stage: 'dev' })
    new WebStack(app, buildStackName('dev', 'Web'), {
      stage: 'dev',
      config: getStageConfig('dev'),
      apiEndpoint: 'https://abc123.execute-api.us-east-1.amazonaws.com',
      userPool: auth.userPool,
      userPoolClient: auth.webClient,
      realtimeHttpHost: 'abc123.appsync-api.us-east-1.amazonaws.com',
      realtimeRealtimeHost: 'abc123.appsync-realtime-api.us-east-1.amazonaws.com',
    })
    const config = readRuntimeConfig(app.synth().directory)

    expect(config.realtimeHttpHost).toMatch(HOST_PATTERN)
    expect(config.realtimeRealtimeHost).toMatch(HOST_PATTERN)
    expect(config.realtimeHttpHost).not.toMatch(/^[a-z]+:\/\//)
    expect(config.cognitoUserPoolId).not.toBe('')
    expect(config.signInProviders).toEqual([])
  })
})
