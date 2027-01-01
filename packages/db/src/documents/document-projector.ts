import type { TransactWriteCommandInput } from '@aws-sdk/lib-dynamodb'
import type { HouseholdId, SharedDocument } from '@family-hub/core'

export type TransactItem = NonNullable<TransactWriteCommandInput['TransactItems']>[number]
type TableLess<Part> = Omit<NonNullable<Part>, 'TableName'>

export type ProjectionItem =
  { Update: TableLess<TransactItem['Update']> } | { Put: TableLess<TransactItem['Put']> }

export interface DocumentProjectorInput {
  householdId: HouseholdId
  docId: string
  before: SharedDocument
  after: SharedDocument
  update: Uint8Array
}

export type DocumentProjector = (input: DocumentProjectorInput) => ProjectionItem[]
