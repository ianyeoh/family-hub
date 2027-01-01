import { z } from 'zod'

const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/

export const MAX_UPDATE_BASE64_LENGTH = 350_000

export const AppendUpdateRequestSchema = z.object({
  update: z.string().max(MAX_UPDATE_BASE64_LENGTH).regex(BASE64),
})

export type AppendUpdateRequest = z.infer<typeof AppendUpdateRequestSchema>

export const AppendUpdateResponseSchema = z.object({
  seq: z.number().int().positive(),
  openItemCount: z.number().int().nullable(),
})

export type AppendUpdateResponse = z.infer<typeof AppendUpdateResponseSchema>

const SeqSchema = z.number().int().nonnegative()

const StoredUpdateSchema = z.object({
  seq: z.number().int().positive(),
  update: z.string().regex(BASE64),
})

export const DocumentStateResponseSchema = z.object({
  docId: z.string(),
  seq: SeqSchema,
  snapshotSeq: SeqSchema,
  snapshot: z.string().regex(BASE64).nullable(),
  updates: z.array(StoredUpdateSchema),
})

export type DocumentStateResponse = z.infer<typeof DocumentStateResponseSchema>

export const DocumentUpdatesResponseSchema = z.object({
  seq: SeqSchema,
  snapshotSeq: SeqSchema,
  updates: z.array(StoredUpdateSchema),
})

export type DocumentUpdatesResponse = z.infer<typeof DocumentUpdatesResponseSchema>

export const DocumentUpdatesQuerySchema = z.object({
  after: z.coerce.number().int().min(0),
})

export type DocumentUpdatesQuery = z.infer<typeof DocumentUpdatesQuerySchema>
