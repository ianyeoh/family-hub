import { PutCommand } from '@aws-sdk/lib-dynamodb'
import { documentKey, listDocumentTargets } from '@family-hub/db'
import { JobMessageSchema, type JobMessage } from '@family-hub/core'
import { describe, expect, it } from 'vitest'
import { createTestDb } from '../testing/create-test-db'
import { seedTwoHouseholds } from '../isolation/two-households'
import { enqueueDailySnapshots } from './enqueue-daily-snapshots'

const db = await createTestDb()
const world = await seedTwoHouseholds(db)
const LIST = 'lst_01HZX3K9M2Q7R8S5T6V0W1XY2Z'

async function seedDocument(householdId: string, docId: string): Promise<void> {
  await db.client.send(
    new PutCommand({
      TableName: db.tableName,
      Item: { ...documentKey(householdId, docId), entity: 'docMeta', seq: 1, snapshotSeq: 0 },
    }),
  )
}

describe('F79 daily snapshots', () => {
  it('sends one forced compact job per document', async () => {
    await seedDocument(world.a.householdId, 'cal')
    await seedDocument(world.a.householdId, LIST)
    await seedDocument(world.b.householdId, 'cal')
    const sent: JobMessage[] = []

    await enqueueDailySnapshots({
      listDocuments: () => listDocumentTargets(db),
      sendBatch: async (batch) => {
        sent.push(...batch)
        await Promise.resolve()
      },
    })

    const key = (message: JobMessage): string => `${message.householdId}/${message.docId}`
    expect(sent.map(key).sort()).toEqual(
      [
        `${world.a.householdId}/cal`,
        `${world.a.householdId}/${LIST}`,
        `${world.b.householdId}/cal`,
      ].sort(),
    )
    expect(sent.every((message) => message.force === true)).toBe(true)
    expect(sent.map((message) => JobMessageSchema.parse(message))).toHaveLength(3)
  })
})
