import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { libraries } from './factory.ts'
import { randomEventChange, randomListChange } from './random-change.ts'
import { Rng } from './rng.ts'
import { canonical, makeReplicas } from './test-support.ts'
import type { DocumentKind, Library } from './shared-document.ts'

const FAST_CHECK_SEED = 20261231
const TEST_TIMEOUT_MS = 3_600_000
const numRuns = Number(process.env.NUM_RUNS ?? 10000)

interface Scenario {
  steps: { replica: number; seed: number; relayNow: boolean }[]
  shuffleSeed: number
}

const scenario: fc.Arbitrary<Scenario> = fc.record({
  steps: fc.array(
    fc.record({
      replica: fc.integer({ min: 0, max: 2 }),
      seed: fc.integer({ min: 0, max: 2 ** 31 }),
      relayNow: fc.boolean(),
    }),
    { minLength: 1, maxLength: 40 },
  ),
  shuffleSeed: fc.integer({ min: 0, max: 2 ** 31 }),
})

function converges(library: Library, kind: DocumentKind, input: Scenario): boolean {
  const replicas = makeReplicas(library, kind)
  const sent: { from: number; update: Uint8Array }[] = []
  for (const step of input.steps) {
    const replica = replicas[step.replica]
    const rng = new Rng(step.seed)
    const change =
      kind === 'list'
        ? randomListChange(rng, replica.doc, replica.ctx)
        : randomEventChange(rng, replica.doc, replica.ctx)
    const update = replica.doc.applyLocalChange(change)
    sent.push({ from: step.replica, update })
    if (step.relayNow) replicas[(step.replica + 1) % 3].doc.applyRemoteUpdate(update)
  }
  const shuffler = new Rng(input.shuffleSeed)
  replicas.forEach((target, index) => {
    for (let round = 0; round < 2; round++) {
      for (const message of shuffler.shuffle(sent)) {
        if (message.from !== index) target.doc.applyRemoteUpdate(message.update)
      }
    }
  })
  const states = replicas.map((replica) => canonical(replica.doc, kind))
  return states.every((state) => state === states[0])
}

describe.each(libraries)('convergence (%s)', (library) => {
  it(
    `gives equal lists on 3 copies after random changes and shuffled, duplicated updates (${numRuns} runs, seed ${FAST_CHECK_SEED})`,
    () => {
      fc.assert(
        fc.property(scenario, (input) => converges(library, 'list', input)),
        { numRuns, seed: FAST_CHECK_SEED },
      )
      expect(true).toBe(true)
    },
    TEST_TIMEOUT_MS,
  )

  it(
    `gives equal events on 3 copies after random changes and shuffled, duplicated updates (${numRuns} runs, seed ${FAST_CHECK_SEED})`,
    () => {
      fc.assert(
        fc.property(scenario, (input) => converges(library, 'calendar', input)),
        { numRuns, seed: FAST_CHECK_SEED },
      )
      expect(true).toBe(true)
    },
    TEST_TIMEOUT_MS,
  )
})
