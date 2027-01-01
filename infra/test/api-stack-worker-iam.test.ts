import { describe, expect, it } from 'vitest'
import { buildApiStack } from './support/build-api-stack'
import { policyStatementsFor } from './support/template-resources'

const WORKER_COMMAND_ACTIONS: Record<string, string> = {
  GetCommand: 'dynamodb:GetItem',
  QueryCommand: 'dynamodb:Query',
  PutCommand: 'dynamodb:PutItem',
  UpdateCommand: 'dynamodb:UpdateItem',
  BatchWriteCommand: 'dynamodb:BatchWriteItem',
}

function tableStatement(rolePrefix: string): Record<string, unknown> {
  const found = policyStatementsFor(buildApiStack().template, rolePrefix).find((statement) =>
    [statement.Action].flat().every((action) => String(action).startsWith('dynamodb:')),
  )
  if (found === undefined) throw new Error(`no table statement for ${rolePrefix}`)
  return found
}

function actionsOf(rolePrefix: string): string[] {
  return [tableStatement(rolePrefix).Action].flat().map(String)
}

describe('F184 worker role table access', () => {
  it('grants the worker every DynamoDB action its commands need', () => {
    const granted = actionsOf('WorkerRole')

    for (const action of Object.values(WORKER_COMMAND_ACTIONS)) expect(granted).toContain(action)
  })

  it('grants dynamodb:BatchWriteItem to the worker', () => {
    expect(actionsOf('WorkerRole')).toContain('dynamodb:BatchWriteItem')
  })

  it('grants the worker no DynamoDB action beyond its commands', () => {
    expect(actionsOf('WorkerRole').sort()).toEqual(Object.values(WORKER_COMMAND_ACTIONS).sort())
  })

  it('scopes the worker table statement to the table ARN the api role uses', () => {
    const worker = [tableStatement('WorkerRole').Resource].flat()
    const api = [tableStatement('ApiRole').Resource].flat()

    expect(worker).toHaveLength(1)
    expect(worker).not.toContain('*')
    expect(api).toContainEqual(worker[0])
  })
})
