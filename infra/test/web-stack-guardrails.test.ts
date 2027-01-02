import { App, Validations } from 'aws-cdk-lib'
import { Match } from 'aws-cdk-lib/assertions'
import { AwsSolutionsChecks } from 'cdk-nag'
import { describe, expect, it } from 'vitest'
import { addWebStack, buildWebApp } from './support/build-web-app'

describe('F21 web stack guardrails', () => {
  it('creates no NAT gateway, no web ACL and no wildcard IAM action', () => {
    const { template } = buildWebApp()

    template.resourceCountIs('AWS::EC2::NatGateway', 0)
    template.resourceCountIs('AWS::WAFv2::WebACL', 0)
    const wildcardPolicies = {
      ...template.findResources('AWS::IAM::Policy', {
        Properties: { PolicyDocument: { Statement: Match.arrayWith([{ Action: '*' }]) } },
      }),
      ...template.findResources('AWS::IAM::Policy', {
        Properties: { PolicyDocument: { Statement: Match.arrayWith([{ Action: ['*'] }]) } },
      }),
    }
    expect(wildcardPolicies).toEqual({})
  })

  it('outputs the web origin and the bucket name', () => {
    const { template } = buildWebApp()

    expect(Object.keys(template.findOutputs('*')).sort()).toEqual(['WebBucketName', 'WebOrigin'])
    template.hasOutput('WebOrigin', { Value: Match.anyValue() })
    template.hasOutput('WebBucketName', { Value: Match.anyValue() })
  })

  it('has no unsuppressed cdk-nag errors', () => {
    const app = new App()
    Validations.of(app).addPlugins(new AwsSolutionsChecks(app))
    addWebStack(app)

    expect(() => app.synth()).not.toThrow()
  })
})
