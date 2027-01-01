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
