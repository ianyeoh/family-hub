import { DeleteCommand } from '@aws-sdk/lib-dynamodb'
import { toListItemId } from '@family-hub/core'
import { buildListItem } from '@family-hub/core/testing'
import { listKey } from '@family-hub/db'
import { describe, expect, it } from 'vitest'
import { openDocument } from '../testing/document-updates'
import { createProjectorTestbed } from '../testing/projector-testbed'
import { handleProjectorEvent } from './handle-projector-event'

const { db, seed, project, append, openCount } = await createProjectorTestbed()

describe('F185 list projector', () => {
  it('sets openItemCount after a list update', async () => {
    const household = await seed('proj-count')
    const doc = openDocument(household.listId, household.memberIds.adult ?? '')
    const milk = buildListItem()
    const bread = buildListItem({ id: toListItemId('itm_01HZX3K9M2Q7R8S5T6V0W1XY2B') })
    const first = await append(
      household,
      household.listId,
      doc.applyLocalChange({ kind: 'item.create', item: milk }),
    )
    const second = await append(
      household,
      household.listId,
      doc.applyLocalChange({ kind: 'item.create', item: bread }),
    )
    const third = await append(
      household,
      household.listId,
      doc.applyLocalChange({
        kind: 'item.edit',
        itemId: buildListItem().id,
        fields: { done: true },
      }),
    )

    await project(household, household.listId, first)
    await project(household, household.listId, second)
    await project(household, household.listId, third)

    expect(await openCount(household)).toBe(1)
  })

  it('publishes entity.changed once when the count changes', async () => {
    const household = await seed('proj-publish')
    const doc = openDocument(household.listId, household.memberIds.adult ?? '')
    const created = await append(
      household,
      household.listId,
      doc.applyLocalChange({ kind: 'item.create', item: buildListItem() }),
    )
    const renamed = await append(
      household,
      household.listId,
      doc.applyLocalChange({
        kind: 'item.edit',
        itemId: buildListItem().id,
        fields: { title: 'Bread' },
      }),
    )

    const first = await project(household, household.listId, created)
    const second = await project(household, household.listId, renamed)

    expect(first.entityChanges).toEqual([
      {
        householdId: household.householdId,
        entity: 'list',
        id: household.listId,
        change: 'updated',
      },
    ])
    expect(second.entityChanges).toEqual([])
  })

  it('skips the projection and logs PROJECTION_TARGET_MISSING when the list was deleted', async () => {
    const household = await seed('proj-deleted')
    const doc = openDocument(household.listId, household.memberIds.adult ?? '')
    const created = await append(
      household,
      household.listId,
      doc.applyLocalChange({ kind: 'item.create', item: buildListItem() }),
    )
    await db.client.send(
      new DeleteCommand({
        TableName: db.tableName,
        Key: listKey(household.householdId, household.listId),
      }),
    )

    const run = await project(household, household.listId, created)

    expect(run.logs).toMatchObject([
      { level: 'warn', code: 'PROJECTION_TARGET_MISSING', docId: household.listId },
    ])
    expect(await openCount(household)).toBeUndefined()
  })

  it('ignores a stream record that is not an update insert', async () => {
    const run: unknown[] = []

    await handleProjectorEvent(
      {
        Records: [
          {
            eventName: 'REMOVE',
            dynamodb: { Keys: { pk: { S: 'HH#x' }, sk: { S: 'UPD#cal#000000000001' } } },
          },
        ],
      },
      {
        db,
        clock: { now: () => '2026-02-01T00:00:00.000Z' },
        writeLog: (entry) => run.push(entry),
        publishDocUpdate: () => Promise.resolve(),
        publishEntityChanged: () => Promise.resolve(),
      },
    )

    expect(run).toEqual([])
  })
})
