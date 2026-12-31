import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { findLoweredFloors } from './check-coverage-floor.mjs'

const floor = (coreLines, coreBranches, defaultLines, defaultBranches) => ({
  core: { lines: coreLines, branches: coreBranches },
  default: { lines: defaultLines, branches: defaultBranches },
})

describe('F13 coverage floor ratchet', () => {
  it('reports nothing when the floor is unchanged', () => {
    assert.deepEqual(findLoweredFloors(floor(92, 90, 80, 80), floor(92, 90, 80, 80)), [])
  })

  it('reports nothing when a floor is raised', () => {
    assert.deepEqual(findLoweredFloors(floor(90, 90, 80, 80), floor(95, 91, 85, 82)), [])
  })

  it('reports core.lines when it drops from 92 to 91', () => {
    assert.deepEqual(findLoweredFloors(floor(92, 90, 80, 80), floor(91, 90, 80, 80)), [
      'core.lines',
    ])
  })

  it('reports default.branches when it drops from 80 to 79', () => {
    assert.deepEqual(findLoweredFloors(floor(90, 90, 80, 80), floor(90, 90, 80, 79)), [
      'default.branches',
    ])
  })

  it('reports a key that is missing from the current file', () => {
    const current = { core: { lines: 90 }, default: { lines: 80, branches: 80 } }

    assert.deepEqual(findLoweredFloors(floor(90, 90, 80, 80), current), ['core.branches'])
  })

  it('reports core.lines when it is 89 even if the base is also 89', () => {
    assert.deepEqual(findLoweredFloors(floor(89, 90, 80, 80), floor(89, 90, 80, 80)), [
      'core.lines',
    ])
  })
})
