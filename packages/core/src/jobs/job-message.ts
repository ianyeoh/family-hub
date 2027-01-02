import { z } from 'zod'
import { isEntityId } from '../ids/entity-id'

const DocIdSchema = z.string().refine((value) => value === 'cal' || isEntityId('lst', value))
const HouseholdIdSchema = z.string().refine((value) => isEntityId('hh', value))

export const JobMessageSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('doc.compact'),
    householdId: HouseholdIdSchema,
    docId: DocIdSchema,
    force: z.boolean().optional(),
  }),
])

export type JobMessage = z.infer<typeof JobMessageSchema>
