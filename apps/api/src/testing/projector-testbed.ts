import { GetCommand } from '@aws-sdk/lib-dynamodb'
import type { SharedDocument } from '@family-hub/core'
import { listKey, loadDocumentState, readDocumentThrough, type DbContext } from '@family-hub/db'
import { expect } from 'vitest'
import { seedHousehold, type HouseholdWorld } from '../isolation/two-households'
import type { DocUpdateMessage } from '../realtime/doc-update-message'
import type { EntityChangedMessage } from '../realtime/entity-changed-message'
import { handleProjectorEvent } from '../projector/handle-projector-event'
import type { ProjectorLog } from '../projector/projector-dependencies'
import { createTestDb } from './create-test-db'
import { postDoc, seqOf } from './docs-request'
import { toBase64 } from './document-updates'
import { streamEventFor } from './stream-record'
import { createTestApp } from './test-app'

export interface ProjectorRun {
  docUpdates: DocUpdateMessage[]
  entityChanges: EntityChangedMessage[]
  logs: ProjectorLog[]
}

export interface ProjectorTestbed {
  db: DbContext
  seed: (name: string) => Promise<HouseholdWorld>
  project: (household: HouseholdWorld, docId: string, seq: number) => Promise<ProjectorRun>
  append: (household: HouseholdWorld, docId: string, update: Uint8Array) => Promise<number>
  openCount: (household: HouseholdWorld) => Promise<unknown>
  currentDocument: (household: HouseholdWorld, docId: string) => Promise<SharedDocument>
}

export async function createProjectorTestbed(): Promise<ProjectorTestbed> {
  const db = await createTestDb()
  const { app } = createTestApp(db)

  async function project(
    household: HouseholdWorld,
    docId: string,
    seq: number,
  ): Promise<ProjectorRun> {
    const run: ProjectorRun = { docUpdates: [], entityChanges: [], logs: [] }
    await handleProjectorEvent(await streamEventFor(db, household.householdId, docId, seq), {
      db,
      clock: { now: () => '2026-02-01T00:00:00.000Z' },
      writeLog: (entry) => run.logs.push(entry),
      publishDocUpdate: (message) => {
        run.docUpdates.push(message)
        return Promise.resolve()
      },
      publishEntityChanged: (message) => {
        run.entityChanges.push(message)
        return Promise.resolve()
      },
    })
    return run
  }

  async function append(
    household: HouseholdWorld,
    docId: string,
    update: Uint8Array,
  ): Promise<number> {
    const response = await postDoc(app, docId, household.tokens.admin, {
      update: toBase64(update),
    })
    expect(response.status).toBe(200)
    return await seqOf(db, household.householdId, docId)
  }

  async function openCount(household: HouseholdWorld): Promise<unknown> {
    const item = await db.client.send(
      new GetCommand({
        TableName: db.tableName,
        Key: listKey(household.householdId, household.listId),
      }),
    )
    const count: unknown = item.Item?.['openItemCount']
    return count
  }

  async function currentDocument(
    household: HouseholdWorld,
    docId: string,
  ): Promise<SharedDocument> {
    const state = await loadDocumentState(db, household.householdId, { docId })
    return readDocumentThrough({ docId, state, throughSeq: Number.MAX_SAFE_INTEGER })
  }

  return {
    db,
    seed: (name) => seedHousehold(db, name),
    project,
    append,
    openCount,
    currentDocument,
  }
}
