import { readFileSync } from 'node:fs'
import path from 'node:path'
import { App } from 'aws-cdk-lib'
import { Template } from 'aws-cdk-lib/assertions'
import { describe, expect, it } from 'vitest'
import { getStageConfig } from '../config/stages'
import { DataStack } from '../lib/data-stack'
import { buildStackName } from '../lib/stack-name'
import { resourcesOf } from './support/template-resources'

const CONTRACTS_PATH = path.join(import.meta.dirname, '../../docs/contracts/CONTRACTS.md')
const SECTION_START = '## 7. DynamoDB single table'
const SECTION_END = '## 8. '

function contractSection(): string {
  const text = readFileSync(CONTRACTS_PATH, 'utf8')
  const start = text.indexOf(SECTION_START)
  const end = text.indexOf(SECTION_END, start)
  if (start < 0 || end < 0) throw new Error('CONTRACTS section 7 not found')
  return text.slice(start, end)
}

function contractTableName(section: string): string {
  const match = /^Table `([^`]+)`/m.exec(section)
  if (!match?.[1]) throw new Error('CONTRACTS section 7 names no table')
  return match[1]
}

function contractAttributes(section: string): string[] {
  const match = /^Table `[^`]+`\. Attributes: (.+?)\. Key builders/m.exec(section)
  if (!match?.[1]) throw new Error('CONTRACTS section 7 lists no attributes')
  return [...match[1].matchAll(/`([^`]+)`/g)].flatMap((token) => (token[1] ? [token[1]] : []))
}

function contractIndexes(section: string): { name: string; partition: string; sort: string }[] {
  return [...section.matchAll(/^- `(gsi\d)` \(`(\w+)`, `(\w+)`\)/gm)].flatMap((match) =>
    match[1] && match[2] && match[3]
      ? [{ name: match[1], partition: match[2], sort: match[3] }]
      : [],
  )
}

function synthTable(): Record<string, unknown> {
  const app = new App()
  const stack = new DataStack(app, buildStackName('dev', 'Data'), {
    stage: 'dev',
    config: getStageConfig('dev'),
  })
  const tables = resourcesOf(Template.fromStack(stack), 'AWS::DynamoDB::Table')
  expect(tables).toHaveLength(1)
  return tables[0]?.properties ?? {}
}

describe('F34 data stack drift against CONTRACTS section 7', () => {
  const section = contractSection()
  const table = synthTable()

  it('uses the table name from CONTRACTS', () => {
    expect(table.TableName).toBe(contractTableName(section))
  })

  it('uses pk and sk and the ttl attribute listed in CONTRACTS', () => {
    const attributes = contractAttributes(section)

    expect(attributes).toEqual(expect.arrayContaining(['pk', 'sk', 'ttl']))
    expect(table.KeySchema).toEqual([
      { AttributeName: 'pk', KeyType: 'HASH' },
      { AttributeName: 'sk', KeyType: 'RANGE' },
    ])
    expect(table.TimeToLiveSpecification).toEqual({ AttributeName: 'ttl', Enabled: true })
  })

  it('defines exactly the indexes and key attributes listed in CONTRACTS', () => {
    const attributes = contractAttributes(section)
    const indexes = contractIndexes(section)

    expect(indexes.map((index) => index.name)).toEqual(['gsi1', 'gsi2'])
    for (const index of indexes) {
      expect(attributes).toEqual(expect.arrayContaining([index.partition, index.sort]))
    }
    expect(table.GlobalSecondaryIndexes).toEqual(
      indexes.map((index) => ({
        IndexName: index.name,
        KeySchema: [
          { AttributeName: index.partition, KeyType: 'HASH' },
          { AttributeName: index.sort, KeyType: 'RANGE' },
        ],
        Projection: { ProjectionType: 'ALL' },
      })),
    )
  })

  it('declares every key attribute as a string', () => {
    const keyAttributes = ['pk', 'sk', 'gsi1pk', 'gsi1sk', 'gsi2pk', 'gsi2sk']

    expect(table.AttributeDefinitions).toEqual(
      expect.arrayContaining(
        keyAttributes.map((name) => ({ AttributeName: name, AttributeType: 'S' })),
      ),
    )
    expect(table.AttributeDefinitions).toHaveLength(keyAttributes.length)
  })
})
