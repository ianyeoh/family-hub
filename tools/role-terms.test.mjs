import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const SCOPE = [
  'README.md',
  'AGENTS.md',
  'CONTRIBUTING.md',
  'docs/README.md',
  'docs/adr',
  'docs/contracts',
  'docs/operations',
  'docs/steering',
  'docs/testing',
  'docs/design/roles.md',
  '.github/ISSUE_TEMPLATE',
]

const STALE =
  /\b(adults?|child|children|guests?|LEGACY_ROLES|LAST_ADULT|ADULT_CONFIRMATION\w*)\b|X-Adult-Confirmation|confirm-adult|childs\b/i
const MIGRATION_GUIDE = 'docs/operations/migrate-roles.md'
const ALLOWED = /child maps?|Yjs child|child map/i

function trackedFiles() {
  const out = execFileSync('git', ['ls-files', '--', ...SCOPE], { encoding: 'utf8' })
  return out.split('\n').filter((name) => name !== '' && name !== MIGRATION_GUIDE)
}

test('no document uses the retired role names', () => {
  const found = []
  for (const file of trackedFiles()) {
    readFileSync(file, 'utf8')
      .split('\n')
      .forEach((line, index) => {
        if (STALE.test(line.replace(ALLOWED, ''))) found.push(`${file}:${String(index + 1)}`)
      })
  }
  assert.deepEqual(found, [])
})

const SOURCE_SCOPE = ['apps', 'packages', 'tools']

test('no source keeps the retired role alias map', () => {
  const out = execFileSync('git', ['grep', '-l', 'LEGACY_ROLES', '--', ...SOURCE_SCOPE], {
    encoding: 'utf8',
  }).split('\n')
  assert.deepEqual(
    out.filter((name) => name !== '' && name !== 'tools/role-terms.test.mjs'),
    [],
  )
})
