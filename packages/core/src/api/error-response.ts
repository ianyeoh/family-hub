import { z } from 'zod'
import { ERROR_CODES } from '../errors/error-code'

const ValidationDetailSchema = z.object({ path: z.string(), issue: z.string() })

export const ErrorResponseSchema = z.object({
  error: z.object({
    code: z.enum(ERROR_CODES),
    message: z.string(),
    requestId: z.string(),
    details: z
      .union([z.array(ValidationDetailSchema), z.record(z.string(), z.unknown())])
      .optional(),
  }),
})

export type ErrorResponse = z.infer<typeof ErrorResponseSchema>
