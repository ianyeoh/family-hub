import { describe, expect, it } from 'vitest'
import { buildApiStack } from './support/build-api-stack'
import { policyStatementsFor, resourcesOf } from './support/template-resources'

const SSM_ACTIONS = ['ssm:DeleteParameter', 'ssm:GetParameter', 'ssm:PutParameter']

function ssmStatements(rolePrefix: string): Record<string, unknown>[] {
  return policyStatementsFor(buildApiStack().template, rolePrefix).filter((statement) =>
    [statement.Action].flat().some((action) => String(action).startsWith('ssm:')),
  )
}

describe('FH-75 api-stack connection credentials', () => {
  it('api-stack gives the api role SSM access only on the connections prefix, with no wildcard action', () => {
    const statements = ssmStatements('ApiRole')

    expect(statements).toHaveLength(1)
    expect([statements[0]?.Action].flat().map(String).sort()).toEqual(SSM_ACTIONS)
    const resource = JSON.stringify(statements[0]?.Resource)
    expect(resource).toContain(':parameter/family-hub/dev/connections/*')
    expect(resource).not.toContain('parameter/*')
    expect([statements[0]?.Resource].flat()).toHaveLength(1)
  })

  it('grants the other roles no SSM action', () => {
    for (const prefix of [
      'WorkerRole',
      'CleanupRole',
      'ProjectorRole',
      'AuditRole',
      'AuthorizerRole',
    ]) {
      expect(ssmStatements(prefix)).toEqual([])
    }
  })

  it('sets the connection parameter prefix on the api function', () => {
    const api = resourcesOf(buildApiStack().template, 'AWS::Lambda::Function').find((fn) =>
      JSON.stringify(fn.properties.FunctionName).includes('-api'),
    )

    expect(JSON.stringify(api?.properties.Environment)).toContain(
      '"FH_CONNECTION_PARAM_PREFIX":"/family-hub/dev/connections"',
    )
  })
})
