import { App, Stack } from 'aws-cdk-lib'
import { Template } from 'aws-cdk-lib/assertions'
import { describe, expect, it } from 'vitest'
import { buildContentSecurityPolicy } from '../config/web-security'
import { composeFamilyHubApp } from '../lib/family-hub-app'
import { FIXTURE_LAMBDA_DIST } from './support/lambda-fixture'

const HOSTS = {
  realtimeHttpHost: 'abc123.appsync-api.us-east-1.amazonaws.com',
  realtimeRealtimeHost: 'abc123.appsync-realtime-api.us-east-1.amazonaws.com',
}

function connectSrcOf(policy: string): string[] {
  const directive = policy.split('; ').find((part) => part.startsWith('connect-src '))
  if (directive === undefined) throw new Error('no connect-src directive')
  return directive.split(' ').slice(1)
}

function composedWebTemplate(): { web: Template; realtimeName: string } {
  const app = new App()
  composeFamilyHubApp(app, 'dev', { lambdaDistPath: FIXTURE_LAMBDA_DIST })
  const stacks = app.node.children.filter((child): child is Stack => Stack.isStack(child))
  const web = stacks.find((stack) => stack.stackName.endsWith('-Web'))
  const realtime = stacks.find((stack) => stack.stackName.endsWith('-Realtime'))
  if (web === undefined || realtime === undefined) throw new Error('stack missing')
  return { web: Template.fromStack(web), realtimeName: realtime.stackName }
}

describe('connect-src hosts', () => {
  it('lists the exact realtime hosts of the stage', () => {
    const sources = connectSrcOf(buildContentSecurityPolicy(HOSTS))

    expect(sources).toContain(`https://${HOSTS.realtimeHttpHost}`)
    expect(sources).toContain(`wss://${HOSTS.realtimeRealtimeHost}`)
  })

  it('holds no wildcard host', () => {
    const sources = connectSrcOf(buildContentSecurityPolicy(HOSTS))

    expect(sources.filter((source) => source.includes('*'))).toEqual([])
  })

  it('rejects a wildcard host', () => {
    expect(() =>
      buildContentSecurityPolicy({
        ...HOSTS,
        realtimeHttpHost: '*.appsync-api.us-east-1.amazonaws.com',
      }),
    ).toThrow(/wildcard/)
    expect(() =>
      buildContentSecurityPolicy({
        ...HOSTS,
        realtimeRealtimeHost: '*.appsync-realtime-api.us-east-1.amazonaws.com',
      }),
    ).toThrow(/wildcard/)
  })

  it('takes both hosts from the realtime stack in the synthesized web template', () => {
    const { web, realtimeName } = composedWebTemplate()
    const policies = Object.values(web.findResources('AWS::CloudFront::ResponseHeadersPolicy'))
    const text = JSON.stringify(policies)

    expect(text).not.toContain('*.appsync')
    expect(text).not.toMatch(/connect-src[^;]*\*/)
    expect(text).toContain(`${realtimeName}:ExportsOutputFnGetAtt`)
    expect(text.match(new RegExp(`${realtimeName}:ExportsOutputFnGetAtt`, 'g'))).toHaveLength(2)
  })
})
