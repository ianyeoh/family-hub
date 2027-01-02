import assert from 'node:assert/strict'
import { after, describe, it } from 'node:test'
import {
  packageManifest,
  removeTempDirectories,
  stub,
  violationsFor,
  violationsInLinkedWorkspace,
} from './depcruise-fixtures.mjs'

after(removeTempDirectories)

describe('FH-10 dependency-cruiser crdt boundary and workspace links', () => {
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
})
