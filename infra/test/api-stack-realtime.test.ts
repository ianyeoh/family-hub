import { Match } from 'aws-cdk-lib/assertions'
import { describe, expect, it } from 'vitest'
import { buildApiStack } from './support/build-api-stack'
import { statementsOf } from './support/template-resources'

const PUBLISH = 'appsync:EventPublish'

function policiesOf(rolePrefix: string): string[] {
  const policies = buildApiStack().template.findResources('AWS::IAM::Policy')
  return Object.entries(policies)
    .filter(([logicalId]) => logicalId.startsWith(rolePrefix))
    .map(([, policy]) => JSON.stringify(policy))
}

describe('FH-50 api realtime publish', () => {
  it('grants appsync:EventPublish on the household namespace', () => {
    const [policy] = policiesOf('ApiRole')

    expect(policy).toContain(`"Action":"${PUBLISH}"`)
    expect(policy).toContain('/channelNamespace/household"')
  })

  it('grants the publish action to the api, worker and projector roles only', () => {
    const { template } = buildApiStack()
    const granted = Object.entries(template.findResources('AWS::IAM::Policy'))
      .filter(([, policy]) => JSON.stringify(policy).includes(PUBLISH))
      .map(([logicalId]) => logicalId)

    expect(granted).toHaveLength(3)
    expect(granted.some((id) => id.startsWith('ApiRole'))).toBe(true)
    expect(granted.some((id) => id.startsWith('WorkerRole'))).toBe(true)
    expect(granted.some((id) => id.startsWith('ProjectorRole'))).toBe(true)
  })

  it('has no IAM statement with a * action', () => {
    const statements = statementsOf(buildApiStack().template, 'AWS::IAM::Policy')

    expect(statements.length).toBeGreaterThan(0)
    for (const statement of statements) {
      for (const action of [statement.Action].flat()) expect(String(action)).not.toContain('*')
    }
  })

  it('passes the events endpoint to the api function', () => {
    buildApiStack().template.hasResourceProperties('AWS::Lambda::Function', {
      FunctionName: 'family-hub-dev-api',
      Environment: {
        Variables: Match.objectLike({ FH_REALTIME_HTTP_ENDPOINT: Match.anyValue() }),
      },
    })
  })
})
