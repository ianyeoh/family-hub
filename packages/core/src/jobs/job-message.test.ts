import { describe, expect, it } from 'vitest'
import { JobMessageSchema } from './job-message'

const HH = 'hh_01HZX3K9M2Q7R8S5T6V0W1XY2Z'

describe('JobMessageSchema', () => {
  it('accepts a doc.compact message', () => {
    const message = { type: 'doc.compact', householdId: HH, docId: 'cal' }

    expect(JobMessageSchema.parse(message)).toEqual(message)
  })

  it('accepts a list document id', () => {
    const message = {
      type: 'doc.compact',
      householdId: HH,
      docId: 'lst_01HZX3K9M2Q7R8S5T6V0W1XY2Z',
    }

    expect(JobMessageSchema.parse(message)).toEqual(message)
  })

  it('accepts a forced doc.compact message', () => {
    const message = { type: 'doc.compact', householdId: HH, docId: 'cal', force: true }

    expect(JobMessageSchema.parse(message)).toEqual(message)
  })

  it('rejects a doc.compact message whose force is not a boolean', () => {
    const message = { type: 'doc.compact', householdId: HH, docId: 'cal', force: 'yes' }

    expect(JobMessageSchema.safeParse(message).success).toBe(false)
  })

  it.each([
    { type: 'unknown', householdId: HH, docId: 'cal' },
    { type: 'doc.compact', householdId: 'bad', docId: 'cal' },
    { type: 'doc.compact', householdId: HH, docId: 'evt_01HZX3K9M2Q7R8S5T6V0W1XY2Z' },
    { type: 'doc.compact', householdId: HH },
    {},
  ])('rejects %j', (message) => {
    expect(JobMessageSchema.safeParse(message).success).toBe(false)
  })
})
