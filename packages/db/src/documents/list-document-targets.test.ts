import { DynamoDBClient } from '@aws-sdk/client-dynamodb'
import { DynamoDBDocumentClient, type ScanCommandOutput } from '@aws-sdk/lib-dynamodb'
import { describe, expect, it } from 'vitest'
import { listDocumentTargets } from './list-document-targets'

const HH_A = 'hh_01HZX3K9M2Q7R8S5T6V0W1XY2Z'
const HH_B = 'hh_01HZX3K9M2Q7R8S5T6V0W1XY30'

function fakeClientWithPages(pages: ScanCommandOutput[]): DynamoDBDocumentClient {
  const client = DynamoDBDocumentClient.from(
    new DynamoDBClient({
      region: 'us-east-1',
      credentials: { accessKeyId: 'x', secretAccessKey: 'x' },
    }),
  )
  let next = 0
  const nextPage = (): Promise<{ output: ScanCommandOutput; response: undefined }> =>
    Promise.resolve({ output: pages[next++] ?? { $metadata: {} }, response: undefined })
  client.middlewareStack.add(() => nextPage, {
    step: 'initialize',
    name: 'fakePages',
  })
  return client
}

describe('F79 listDocumentTargets', () => {
  it('returns documents from every page when the scan continues past the first page', async () => {
    const client = fakeClientWithPages([
      {
        $metadata: {},
        Items: [{ pk: `HH#${HH_A}`, sk: 'DOC#cal' }],
        LastEvaluatedKey: { pk: `HH#${HH_A}`, sk: 'DOC#cal' },
      },
      { $metadata: {}, Items: [{ pk: `HH#${HH_B}`, sk: 'DOC#cal' }] },
    ])

    const targets = await listDocumentTargets({ client, tableName: 'table' })

    expect(targets).toEqual([
      { householdId: HH_A, docId: 'cal' },
      { householdId: HH_B, docId: 'cal' },
    ])
  })
})
