import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { findWorkspacesWithoutTypecheck, readWorkspaces } from './check-workspace-typecheck.mjs'

const workspace = (dir, { tsconfig = true, scripts = {} } = {}) => ({ dir, tsconfig, scripts })

test('reports a workspace with a tsconfig and no typecheck script', () => {
  const found = findWorkspacesWithoutTypecheck([
    workspace('packages/core', { scripts: { typecheck: 'tsc --noEmit' } }),
    workspace('packages/new'),
  ])

  assert.deepEqual(found, ['packages/new'])
})

test('ignores a workspace that has no tsconfig', () => {
  const found = findWorkspacesWithoutTypecheck([workspace('tools', { tsconfig: false })])

  assert.deepEqual(found, [])
})

test('reads workspaces from the globs in pnpm-workspace.yaml', () => {
  const root = mkdtempSync(join(tmpdir(), 'fh-workspaces-'))
  writeFileSync(join(root, 'pnpm-workspace.yaml'), "packages:\n  - 'apps/*'\n  - 'infra'\n")
  mkdirSync(join(root, 'apps/web'), { recursive: true })
  writeFileSync(
    join(root, 'apps/web/package.json'),
    JSON.stringify({ scripts: { typecheck: 'tsc --noEmit' } }),
  )
  writeFileSync(join(root, 'apps/web/tsconfig.json'), '{}')
  mkdirSync(join(root, 'infra'))
  writeFileSync(join(root, 'infra/package.json'), '{}')

  const workspaces = readWorkspaces(root)

  assert.deepEqual(workspaces, [
    { dir: 'apps/web', tsconfig: true, scripts: { typecheck: 'tsc --noEmit' } },
    { dir: 'infra', tsconfig: false, scripts: {} },
  ])
})

test('finds a typecheck script in every TypeScript workspace of this repository', () => {
  const found = findWorkspacesWithoutTypecheck(readWorkspaces(process.cwd()))

  assert.deepEqual(found, [])
})
