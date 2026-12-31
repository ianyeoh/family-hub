import { expect, it } from 'vitest'
import { tableDefinition } from './table-definition'

it('describes the keys, the ttl attribute and both indexes', () => {
  expect(tableDefinition.keySchema).toEqual([
    { attributeName: 'pk', keyType: 'HASH' },
    { attributeName: 'sk', keyType: 'RANGE' },
  ])
  expect(tableDefinition.ttlAttribute).toBe('ttl')
  expect(tableDefinition.billingMode).toBe('PAY_PER_REQUEST')
  expect(tableDefinition.globalSecondaryIndexes).toEqual([
    {
      indexName: 'gsi1',
      keySchema: [
        { attributeName: 'gsi1pk', keyType: 'HASH' },
        { attributeName: 'gsi1sk', keyType: 'RANGE' },
      ],
      projection: 'ALL',
    },
    {
      indexName: 'gsi2',
      keySchema: [
        { attributeName: 'gsi2pk', keyType: 'HASH' },
        { attributeName: 'gsi2sk', keyType: 'RANGE' },
      ],
      projection: 'ALL',
    },
  ])
})

it('declares every key attribute as a string', () => {
  const names = tableDefinition.attributeDefinitions.map((attribute) => attribute.attributeName)

  expect(names).toEqual(['pk', 'sk', 'gsi1pk', 'gsi1sk', 'gsi2pk', 'gsi2sk'])
  expect(tableDefinition.attributeDefinitions.map((attribute) => attribute.attributeType)).toEqual(
    names.map(() => 'S'),
  )
})
