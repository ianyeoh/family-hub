import { describe, expect, it } from 'vitest'
import {
  addDevice,
  addMember,
  authorizerFor,
  channelSegmentOf,
  eventOf,
  type FakeWorld,
  HOUSEHOLD_A,
  HOUSEHOLD_B,
  makeWorld,
} from '../realtime/realtime-test-kit'

const SEGMENT_A = channelSegmentOf(HOUSEHOLD_A)
const SEGMENT_B = channelSegmentOf(HOUSEHOLD_B)
const OTHER_HOUSEHOLD_CHANNELS = [
  `/household/${SEGMENT_B}/docs`,
  `/household/${SEGMENT_B}/*`,
  `/household/${SEGMENT_B}/presence`,
]
const OPERATIONS = ['EVENT_SUBSCRIBE', 'EVENT_PUBLISH']
const PRINCIPAL_TOKENS = { member: 'Bearer aaa.bbb.ccc', device: 'Device fhd_secretA' }

function worldWithHouseholdA(): FakeWorld {
  const world = makeWorld()
  addMember(world, 'aaa.bbb.ccc', HOUSEHOLD_A)
  addDevice(world, 'secretA', { deviceId: 'dev_a', householdId: HOUSEHOLD_A, revokedAt: null })
  return world
}

describe('F46 realtime household isolation', () => {
  for (const [kind, token] of Object.entries(PRINCIPAL_TOKENS)) {
    for (const operation of OPERATIONS) {
      it.each(OTHER_HOUSEHOLD_CHANNELS)(
        `refuses a ${kind} of one household on ${operation} for %s of another`,
        async (channel) => {
          const result = await authorizerFor(worldWithHouseholdA())(
            eventOf(token, operation, channel),
          )

          expect(result.isAuthorized).toBe(false)
        },
      )
    }
  }

  const HOSTILE_CHANNELS = [
    '/household/*/docs',
    '/household/*',
    `/household/${SEGMENT_A}/../${SEGMENT_B}/docs`,
    `/household/${SEGMENT_A}/docs/../../${SEGMENT_B}/docs`,
    `/household/${SEGMENT_A.toUpperCase()}/docs`,
    `/household/${SEGMENT_A}/DOCS`,
    `/Household/${SEGMENT_A}/docs`,
    `//household/${SEGMENT_A}/docs`,
    `/household/${SEGMENT_A}/docs/`,
    `/household/${SEGMENT_A}/docs `,
    `/household/${SEGMENT_A}/docs\n`,
    `/household/${SEGMENT_A}/docs/*`,
    `/household/${SEGMENT_A}/docs%2F..%2F${SEGMENT_B}`,
    `/household/${SEGMENT_A.split('-').join('%2D')}/docs`,
    `/household/${SEGMENT_A}%00/docs`,
    `/household/${SEGMENT_A}/docs\u0000`,
    `/household/${HOUSEHOLD_A}/docs`,
  ]

  for (const [kind, token] of Object.entries(PRINCIPAL_TOKENS)) {
    for (const operation of OPERATIONS) {
      it.each(HOSTILE_CHANNELS)(
        `refuses a ${kind} of one household on ${operation} for the hostile channel %j`,
        async (channel) => {
          const result = await authorizerFor(worldWithHouseholdA())(
            eventOf(token, operation, channel),
          )

          expect(result.isAuthorized).toBe(false)
        },
      )
    }
  }
})
