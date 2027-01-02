import assert from 'node:assert/strict'
import { after, describe, it } from 'node:test'
import { removeTempDirectories, stub, violationsFor } from './depcruise-fixtures.mjs'

after(removeTempDirectories)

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

  it('rejects a cycle between two files', async () => {
    const names = await violationsFor({
      'packages/core/src/index.ts': "import './other'\n",
      'packages/core/src/other.ts': "import './index'\n",
    })

    assert.ok(names.includes('no-circular'))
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
