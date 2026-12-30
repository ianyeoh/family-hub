import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { after, describe, it } from 'node:test'
import { cruise } from 'dependency-cruiser'
import extractDepcruiseOptions from 'dependency-cruiser/config-utl/extract-depcruise-options'

const REPO_ROOT = resolve(import.meta.dirname, '..')
const CONFIG_PATH = join(REPO_ROOT, '.dependency-cruiser.cjs')
const TSCONFIG_BASE = readTsconfigBase()
const tempDirectories = []

function readTsconfigBase() {
  return JSON.stringify({ compilerOptions: { moduleResolution: 'Bundler', allowJs: true } })
}

function writeTree(files) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'depcruise-')))
  tempDirectories.push(root)
  writeFileSync(join(root, 'tsconfig.base.json'), TSCONFIG_BASE)
  for (const [relativePath, content] of Object.entries(files)) {
    const target = join(root, relativePath)
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, content)
  }
  return root
}

async function violationsFor(files) {
  const root = writeTree(files)
  const options = await extractDepcruiseOptions(CONFIG_PATH)
  const result = await cruise(['.'], { ...options, validate: true, baseDir: root }, {})
  return result.output.summary.violations.map((violation) => violation.rule.name)
}

const stub = 'export const value = 1\n'

after(() => {
  for (const directory of tempDirectories) rmSync(directory, { recursive: true, force: true })
})

describe('FH-10 dependency-cruiser architecture rules', () => {
  it('rejects core importing db', async () => {
    const names = await violationsFor({
      'packages/core/src/index.ts': "import '../../db/src/index'\n",
      'packages/db/src/index.ts': stub,
    })

    assert.deepEqual(names, ['packages-core-allowed-imports'])
  })

  it('rejects web importing db', async () => {
    const names = await violationsFor({
      'apps/web/src/main.ts': "import '../../../packages/db/src/index'\n",
      'packages/db/src/index.ts': stub,
    })

    assert.deepEqual(names, ['apps-web-allowed-imports'])
  })

  it('rejects api importing ui', async () => {
    const names = await violationsFor({
      'apps/api/src/main.ts': "import '../../../packages/ui/src/index'\n",
      'packages/ui/src/index.ts': stub,
    })

    assert.deepEqual(names, ['apps-api-allowed-imports'])
  })

  it('rejects infra importing core', async () => {
    const names = await violationsFor({
      'infra/lib/stack.ts': "import '../../packages/core/src/index'\n",
      'packages/core/src/index.ts': stub,
    })

    assert.deepEqual(names, ['infra-allowed-imports'])
  })

  it('rejects web importing an inner file of ui', async () => {
    const names = await violationsFor({
      'apps/web/src/main.ts': "import '../../../packages/ui/src/button'\n",
      'packages/ui/src/button.ts': stub,
    })

    assert.deepEqual(names, ['public-entry-only'])
  })

  it('rejects db importing yjs', async () => {
    const names = await violationsFor({
      'packages/db/src/index.ts': "import 'yjs'\n",
      'node_modules/yjs/package.json': '{"name":"yjs","main":"index.js"}',
      'node_modules/yjs/index.js': '',
    })

    assert.deepEqual(names, ['crdt-only-in-core-documents'])
  })

  it('allows core documents importing yjs', async () => {
    const names = await violationsFor({
      'packages/core/src/documents/list-document.ts': "import 'yjs'\n",
      'node_modules/yjs/package.json': '{"name":"yjs","main":"index.js"}',
      'node_modules/yjs/index.js': '',
    })

    assert.deepEqual(names, [])
  })

  it('rejects a cycle between two files', async () => {
    const names = await violationsFor({
      'packages/core/src/index.ts': "import './other'\n",
      'packages/core/src/other.ts': "import './index'\n",
    })

    assert.ok(names.includes('no-circular'))
  })

  it('allows web importing the public entry of core', async () => {
    const names = await violationsFor({
      'apps/web/src/main.ts': "import '../../../packages/core/src/index'\n",
      'packages/core/src/index.ts': stub,
    })

    assert.deepEqual(names, [])
  })
})
