import { z } from 'zod'

export const HealthResponseSchema = z.object({
  status: z.literal('ok'),
  stage: z.enum(['dev', 'prod']),
})

export type HealthResponse = z.infer<typeof HealthResponseSchema>
