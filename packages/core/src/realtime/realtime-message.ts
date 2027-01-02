import { z } from 'zod'

export const RealtimeMessageSchema = z.object({
  v: z.literal(1),
  id: z.string().min(1),
  type: z.string().min(1),
  at: z.string().min(1),
  hhId: z.string().min(1),
  payload: z.unknown(),
})

export type RealtimeMessage = z.infer<typeof RealtimeMessageSchema>
