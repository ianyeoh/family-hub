import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ESLint } from 'eslint'
import tseslint from 'typescript-eslint'

const eslint = new ESLint({ overrideConfig: tseslint.configs.disableTypeChecked })

const lint = async (code, filePath) => {
  const [result] = await eslint.lintText(code, { filePath })
  return result.messages
}

const ruleIds = (messages) => messages.map((message) => message.ruleId)

test('flags a line comment in a ts file', async () => {
  const messages = await lint('export const a = 1 // note\n', 'packages/core/src/x.ts')
  assert.ok(ruleIds(messages).includes('family-hub/no-comments'))
})

test('flags a block comment in a ts file', async () => {
  const messages = await lint('/* note */\nexport const a = 1\n', 'packages/core/src/x.ts')
  assert.ok(ruleIds(messages).includes('family-hub/no-comments'))
})

test('flags eslint-disable and ts-ignore comments', async () => {
  const disabled = await lint(
    '// eslint-disable-next-line no-console\nconsole.log(1)\nexport {}\n',
    'packages/core/src/x.ts',
  )
  const ignored = await lint('// @ts-ignore\nexport const a = 1\n', 'packages/core/src/x.ts')
  assert.ok(ruleIds(disabled).includes('family-hub/no-comments'))
  assert.ok(ruleIds(disabled).includes('no-console'))
  assert.ok(ruleIds(ignored).includes('family-hub/no-comments'))
})

test('allows a shebang line', async () => {
  const messages = await lint('#!/usr/bin/env node\nexport const a = 1\n', 'packages/core/src/x.ts')
  assert.ok(!ruleIds(messages).includes('family-hub/no-comments'))
})

test('flags a string literal child in a jsx file under apps/web', async () => {
  const messages = await lint('export const A = () => <p>Hello</p>\n', 'apps/web/src/x.tsx')
  assert.ok(ruleIds(messages).includes('no-restricted-syntax'))
})

test('flags an aria-label literal in a jsx file under packages/ui', async () => {
  const messages = await lint(
    'export const A = () => <button aria-label="Close" />\n',
    'packages/ui/src/x.tsx',
  )
  assert.ok(ruleIds(messages).includes('no-restricted-syntax'))
})

test('allows a string literal in a tsx test file', async () => {
  const messages = await lint(
    'export const A = () => <p aria-label="Close">Hello</p>\n',
    'apps/web/src/x.test.tsx',
  )
  assert.ok(!ruleIds(messages).includes('no-restricted-syntax'))
})

test('flags a default export', async () => {
  const messages = await lint('export default 1\n', 'packages/core/src/x.ts')
  assert.ok(ruleIds(messages).includes('no-restricted-exports'))
})

test('flags an any type', async () => {
  const messages = await lint('export const a: any = 1\n', 'packages/core/src/x.ts')
  assert.ok(ruleIds(messages).includes('@typescript-eslint/no-explicit-any'))
})

test('flags console.log', async () => {
  const messages = await lint('console.log(1)\nexport {}\n', 'packages/core/src/x.ts')
  assert.ok(ruleIds(messages).includes('no-console'))
})

test('flags an import cycle between two ts files in packages/core', async () => {
  const sourceDirectory = join(process.cwd(), 'packages/core/src')
  await mkdir(sourceDirectory, { recursive: true })
  const directory = await mkdtemp(join(sourceDirectory, 'cycle-'))
  try {
    await writeFile(
      join(directory, 'first.ts'),
      "import { second } from './second.ts'\nexport const first = second\n",
    )
    await writeFile(
      join(directory, 'second.ts'),
      "import { first } from './first.ts'\nexport const second = first\n",
    )
    const [result] = await new ESLint().lintFiles([join(directory, 'first.ts')])
    assert.ok(ruleIds(result.messages).includes('import-x/no-cycle'))
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
})
