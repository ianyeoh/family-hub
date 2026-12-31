export const GSI1_NAME = 'gsi1'

export interface KeySchemaElement {
  attributeName: string
  keyType: 'HASH' | 'RANGE'
}

export interface GlobalSecondaryIndexDefinition {
  indexName: string
  keySchema: KeySchemaElement[]
  projection: 'ALL'
}

export interface TableDefinition {
  attributeDefinitions: { attributeName: string; attributeType: 'S' }[]
  keySchema: KeySchemaElement[]
  billingMode: 'PAY_PER_REQUEST'
  ttlAttribute: string
  globalSecondaryIndexes: GlobalSecondaryIndexDefinition[]
}

export const tableDefinition: TableDefinition = {
  attributeDefinitions: ['pk', 'sk', 'gsi1pk', 'gsi1sk', 'gsi2pk', 'gsi2sk'].map(
    (attributeName) => ({
      attributeName,
      attributeType: 'S',
    }),
  ),
  keySchema: [
    { attributeName: 'pk', keyType: 'HASH' },
    { attributeName: 'sk', keyType: 'RANGE' },
  ],
  billingMode: 'PAY_PER_REQUEST',
  ttlAttribute: 'ttl',
  globalSecondaryIndexes: [
    {
      indexName: GSI1_NAME,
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
  ],
}
