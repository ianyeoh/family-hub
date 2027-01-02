import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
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

function packageManifest(name, dependencies = {}) {
  return JSON.stringify({
    name,
    version: '0.0.0',
    private: true,
    type: 'module',
    exports: { '.': './src/index.ts' },
    dependencies,
  })
}

function linkWorkspace(root) {
  writeFileSync(join(root, 'pnpm-workspace.yaml'), "packages:\n  - 'apps/*'\n  - 'packages/*'\n")
  writeFileSync(join(root, 'package.json'), '{"name":"root","private":true}')
  execFileSync('pnpm', ['install', '--offline', '--ignore-scripts'], { cwd: root, stdio: 'pipe' })
}

async function violationsFor(files) {
  return violationsIn(writeTree(files))
}

async function violationsInLinkedWorkspace(files) {
  const root = writeTree(files)
  linkWorkspace(root)
  return violationsIn(root)
}

async function violationsIn(root) {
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

  it('allows tools importing infra', async () => {
    const names = await violationsFor({
      'tools/restore-drill.mjs': "import '../infra/scripts/check-aws-account.mjs'\n",
      'infra/scripts/check-aws-account.mjs': stub,
    })

    assert.deepEqual(names, [])
  })

  it('rejects tools importing infra lib', async () => {
    const names = await violationsFor({
      'tools/restore-drill.mjs': "import '../infra/lib/data-stack.ts'\n",
      'infra/lib/data-stack.ts': stub,
    })

    assert.deepEqual(names, ['tools-allowed-imports'])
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

  it('rejects db importing yjs when the package entry is in a dist folder', async () => {
    const names = await violationsFor({
      'packages/db/src/index.ts': "import 'yjs'\n",
      'node_modules/yjs/package.json': '{"name":"yjs","exports":{".":{"import":"./dist/yjs.mjs"}}}',
      'node_modules/yjs/dist/yjs.mjs': 'export const value = 1\n',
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

  it('allows the core raw document edit helper importing yjs', async () => {
    const names = await violationsFor({
      'packages/core/src/testing/raw-document-edit.ts': "import 'yjs'\n",
      'node_modules/yjs/package.json': '{"name":"yjs","main":"index.js"}',
      'node_modules/yjs/index.js': '',
    })

    assert.deepEqual(names, [])
  })

  it('rejects another core testing file importing yjs', async () => {
    const names = await violationsFor({
      'packages/core/src/testing/build-member.ts': "import 'yjs'\n",
      'node_modules/yjs/package.json': '{"name":"yjs","main":"index.js"}',
      'node_modules/yjs/index.js': '',
    })

    assert.deepEqual(names, ['crdt-only-in-core-documents'])
  })

  it('rejects a cycle between two files', async () => {
    const names = await violationsFor({
      'packages/core/src/index.ts': "import './other'\n",
      'packages/core/src/other.ts': "import './index'\n",
    })

    assert.ok(names.includes('no-circular'))
  })

  it('rejects core importing db by package name through a pnpm workspace link', async () => {
    const names = await violationsInLinkedWorkspace({
      'packages/core/package.json': packageManifest('@family-hub/core', {
        '@family-hub/db': 'workspace:*',
      }),
      'packages/core/src/index.ts': "import '@family-hub/db'\n",
      'packages/db/package.json': packageManifest('@family-hub/db'),
      'packages/db/src/index.ts': stub,
    })

    assert.deepEqual(names, ['packages-core-allowed-imports'])
  })

  it('allows web importing core by package name through a pnpm workspace link', async () => {
    const names = await violationsInLinkedWorkspace({
      'apps/web/package.json': packageManifest('@family-hub/app-web', {
        '@family-hub/core': 'workspace:*',
      }),
      'apps/web/src/main.ts': "import '@family-hub/core'\n",
      'packages/core/package.json': packageManifest('@family-hub/core'),
      'packages/core/src/index.ts': stub,
    })

    assert.deepEqual(names, [])
  })

  it('rejects an import of a relative file that does not exist', async () => {
    const names = await violationsFor({ 'packages/core/src/index.ts': "import './missing'\n" })

    assert.deepEqual(names, ['not-resolvable'])
  })

  it('rejects an import of a package that is not installed', async () => {
    const names = await violationsFor({
      'packages/core/src/index.ts': "import '@family-hub/typo'\n",
    })

    assert.deepEqual(names, ['not-resolvable'])
  })

  it('allows web importing the public entry of core', async () => {
    const names = await violationsFor({
      'apps/web/src/main.ts': "import '../../../packages/core/src/index'\n",
      'packages/core/src/index.ts': stub,
    })

    assert.deepEqual(names, [])
  })

  it('allows web importing a stylesheet that ui exports', async () => {
    const names = await violationsFor({
      'apps/web/src/main.ts': "import '../../../packages/ui/src/tokens/theme.css'\n",
      'packages/ui/src/tokens/theme.css': '',
    })

    assert.deepEqual(names, [])
  })
})
