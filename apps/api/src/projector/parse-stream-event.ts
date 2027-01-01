import { toHouseholdId, type HouseholdId } from '@family-hub/core'
import { z } from 'zod'

const DOCUMENT_UPDATE_PREFIX = 'UPD#'
const MAX_RECORDS = 100
const MAX_ID_LENGTH = 100
const MAX_INSTANT_LENGTH = 40
const MAX_UPDATE_BASE64_LENGTH = 400_000

const text = z.object({ S: z.string().min(1).max(MAX_ID_LENGTH) })

const NewImageSchema = z.object({
  hhId: text,
  docId: text,
  seq: z.object({ N: z.string().regex(/^[1-9][0-9]{0,11}$/) }),
  update: z.object({ B: z.string().min(1).max(MAX_UPDATE_BASE64_LENGTH) }),
  clientId: z.object({ S: z.string().max(MAX_ID_LENGTH) }),
  at: z.object({ S: z.string().min(1).max(MAX_INSTANT_LENGTH) }),
  by: z.union([text, z.object({ NULL: z.literal(true) })]),
})

const RecordSchema = z.object({
  eventName: z.string(),
  dynamodb: z.object({
    Keys: z.object({ sk: z.object({ S: z.string() }) }),
    NewImage: z.unknown().optional(),
  }),
})

const EventSchema = z.object({ Records: z.array(RecordSchema).max(MAX_RECORDS) })

export interface StoredUpdateRecord {
  householdId: HouseholdId
  docId: string
  seq: number
  update: Uint8Array
  by: string | null
  clientId: string
  at: string
}

function toRecord(image: z.infer<typeof NewImageSchema>): StoredUpdateRecord {
  return {
    householdId: toHouseholdId(image.hhId.S),
    docId: image.docId.S,
    seq: Number(image.seq.N),
    update: new Uint8Array(Buffer.from(image.update.B, 'base64')),
    by: 'S' in image.by ? image.by.S : null,
    clientId: image.clientId.S,
    at: image.at.S,
  }
}

type UpdateInsert = z.infer<typeof RecordSchema>

export type ParsedUpdateInsert = { record: StoredUpdateRecord } | { undecodableKey: string }

function updateInserts(event: unknown): UpdateInsert[] {
  return EventSchema.parse(event).Records.filter(
    (record) =>
      record.eventName === 'INSERT' && record.dynamodb.Keys.sk.S.startsWith(DOCUMENT_UPDATE_PREFIX),
  )
}

export function parseStreamEvent(event: unknown): StoredUpdateRecord[] {
  return updateInserts(event).map((record) =>
    toRecord(NewImageSchema.parse(record.dynamodb.NewImage)),
  )
}

export function parseUpdateInserts(event: unknown): ParsedUpdateInsert[] {
  return updateInserts(event).map((insert) => {
    const image = NewImageSchema.safeParse(insert.dynamodb.NewImage)
    const key = insert.dynamodb.Keys.sk.S
    if (!image.success) return { undecodableKey: key }
    try {
      return { record: toRecord(image.data) }
    } catch {
      return { undecodableKey: key }
    }
  })
}
