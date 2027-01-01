import { describe, expect, it } from 'vitest'
import { parseStreamEvent, parseUpdateInserts } from './parse-stream-event'

const HH = 'hh_01HZX3K9M2Q7R8S5T6V0W1XY2Z'

function insert(image: Record<string, unknown>, sk = 'UPD#cal#000000000001'): unknown {
  return {
    Records: [{ eventName: 'INSERT', dynamodb: { Keys: { sk: { S: sk } }, NewImage: image } }],
  }
}

const validImage = {
  hhId: { S: HH },
  docId: { S: 'cal' },
  seq: { N: '3' },
  update: { B: 'AQID' },
  clientId: { S: 'cli_a' },
  by: { NULL: true },
  at: { S: '2026-02-01T00:00:00.000Z' },
}

describe('F185 parseStreamEvent', () => {
  it('reads the household, document, sequence, bytes and writer of an update insert', () => {
    expect(parseStreamEvent(insert(validImage))).toEqual([
      {
        householdId: HH,
        docId: 'cal',
        seq: 3,
        update: new Uint8Array([1, 2, 3]),
        by: null,
        clientId: 'cli_a',
        at: '2026-02-01T00:00:00.000Z',
      },
    ])
  })

  it('skips items that are not document updates', () => {
    expect(parseStreamEvent(insert({ entity: { S: 'list' } }, 'LIST#lst_1'))).toEqual([])
  })

  it('skips removals of expired updates', () => {
    const removal = {
      Records: [{ eventName: 'REMOVE', dynamodb: { Keys: { sk: { S: 'UPD#cal#1' } } } }],
    }

    expect(parseStreamEvent(removal)).toEqual([])
  })

  it('rejects an update with a household id that is malformed', () => {
    expect(() => parseStreamEvent(insert({ ...validImage, hhId: { S: 'not-an-id' } }))).toThrow()
  })

  it('rejects an update with a non-numeric sequence', () => {
    expect(() => parseStreamEvent(insert({ ...validImage, seq: { N: '-1' } }))).toThrow()
  })

  it('rejects an event with no records array', () => {
    expect(() => parseStreamEvent({})).toThrow()
  })
})

describe('F78 parseUpdateInserts', () => {
  it('marks an insert with a malformed household id as undecodable', () => {
    const [parsed] = parseUpdateInserts(insert({ ...validImage, hhId: { S: 'not-an-id' } }))

    expect(parsed).toEqual({ undecodableKey: 'UPD#cal#000000000001' })
  })

  it('returns the record of a valid insert', () => {
    const [parsed] = parseUpdateInserts(insert(validImage))

    expect(parsed).toMatchObject({
      record: { docId: 'cal', seq: 3, at: '2026-02-01T00:00:00.000Z' },
    })
  })
})
