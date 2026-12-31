import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const MINIMUM_FLOOR = { core: 90, default: 80 }
const METRICS = ['lines', 'branches']

function isLowered(group, baseValue, currentValue) {
  if (typeof currentValue !== 'number') return true
  if (currentValue < MINIMUM_FLOOR[group]) return true
  return typeof baseValue === 'number' && currentValue < baseValue
}

export function findLoweredFloors(base, current) {
  return Object.keys(MINIMUM_FLOOR).flatMap((group) =>
    METRICS.filter((metric) =>
      isLowered(group, base?.[group]?.[metric], current?.[group]?.[metric]),
    ).map((metric) => `${group}.${metric}`),
  )
}

const BASE_REF = 'origin/main'
const FLOOR_FILE = 'coverage-floor.json'

function runGit(args) {
  return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
}

function readBaseFloor() {
  runGit(['rev-parse', '--verify', '--quiet', `${BASE_REF}^{commit}`])
  const listed = runGit(['ls-tree', '--name-only', BASE_REF, '--', FLOOR_FILE])
  if (listed.trim() === '') return undefined
  return JSON.parse(runGit(['show', `${BASE_REF}:${FLOOR_FILE}`]))
}

function main() {
  const current = JSON.parse(readFileSync(FLOOR_FILE, 'utf8'))
  const base = readBaseFloor()
  if (!base) console.log('origin/main has no coverage-floor.json: skipping the comparison')
  const lowered = findLoweredFloors(base, current)
  for (const key of lowered) console.log(`lowered: ${key}`)
  if (lowered.length > 0) process.exit(1)
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main()
