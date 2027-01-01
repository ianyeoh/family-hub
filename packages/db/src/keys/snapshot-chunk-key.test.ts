import { AppError } from '@family-hub/core'
import { describe, expect, it } from 'vitest'
import { snapshotChunkKey, snapshotDocumentPrefix } from './snapshot-chunk-key'

const HH = 'hh_01HZX3K9M2Q7R8S5T6V0W1XY2Z'
const LIST = 'lst_01HZX3K9M2Q7R8S5T6V0W1XY2Z'

describe('snapshotChunkKey', () => {
  it('pads the snapshot seq to 12 digits and the chunk to 3 digits', () => {
    expect(snapshotChunkKey({ householdId: HH, docId: 'cal', snapshotSeq: 250, chunk: 2 })).toEqual(
      {
        pk: `HH#${HH}`,
        sk: 'SNAP#cal#000000000250#002',
      },
    )
  })

  it('builds the key of a list snapshot', () => {
    expect(snapshotChunkKey({ householdId: HH, docId: LIST, snapshotSeq: 1, chunk: 0 }).sk).toBe(
      `SNAP#${LIST}#000000000001#000`,
    )
  })

  it.each([
    [-1, 0],
    [1.5, 0],
    [1_000_000_000_000, 0],
    [1, -1],
    [1, 1000],
    [1, 0.5],
  ])('throws VALIDATION_FAILED for seq %s and chunk %s', (snapshotSeq, chunk) => {
    expect(() => snapshotChunkKey({ householdId: HH, docId: 'cal', snapshotSeq, chunk })).toThrow(
      AppError,
    )
  })
})

describe('snapshotDocumentPrefix', () => {
  it('is the household partition and the snapshot prefix of the document', () => {
    expect(snapshotDocumentPrefix(HH, 'cal')).toEqual({ pk: `HH#${HH}`, sk: 'SNAP#cal#' })
  })

  it('throws for an invalid document id', () => {
    expect(() => snapshotDocumentPrefix(HH, 'nope')).toThrow(AppError)
  })
})
