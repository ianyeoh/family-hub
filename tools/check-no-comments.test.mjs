import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'

const SCRIPT = resolve(import.meta.dirname, 'check-no-comments.mjs')

const runInRepo = (files) => {
  const root = mkdtempSync(join(tmpdir(), 'no-comments-'))
  try {
    spawnSync('git', ['init', '--quiet'], { cwd: root })
    Object.entries(files).forEach(([path, text]) => {
      mkdirSync(dirname(join(root, path)), { recursive: true })
      writeFileSync(join(root, path), text)
    })
    return spawnSync('node', [SCRIPT], { cwd: root, encoding: 'utf8' })
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

test('exits 1 and names the file and line when a yaml file has a comment', () => {
  const result = runInRepo({ '.github/dependabot.yml': 'version: 2\n# x\n' })
  assert.equal(result.status, 1)
  assert.equal(result.stdout, '.github/dependabot.yml:2: comment found\n')
})

test('exits 0 on a repo without comments', () => {
  const result = runInRepo({ 'a.yml': 'version: 2\n', 'b.css': 'a { color: red; }\n' })
  assert.equal(result.status, 0)
  assert.equal(result.stdout, 'no comments in 2 files\n')
})

test('skips pnpm-lock.yaml and markdown files', () => {
  const result = runInRepo({
    'pnpm-lock.yaml': '# lock\n',
    'notes.md': '<!-- note -->\n',
    'a.yml': 'version: 2\n',
  })
  assert.equal(result.status, 0)
  assert.equal(result.stdout, 'no comments in 1 files\n')
})

test('scans extensionless husky hooks and listed dotfiles', () => {
  const result = runInRepo({ '.husky/pre-commit': 'pnpm lint\n# x\n', '.gitignore': '# x\n' })
  assert.equal(result.status, 1)
  assert.equal(result.stdout, '.gitignore:1: comment found\n.husky/pre-commit:2: comment found\n')
})

test('scans a file whose name has non-ascii characters', () => {
  const result = runInRepo({ 'café.yml': '# x\n' })
  assert.equal(result.status, 1)
  assert.equal(result.stdout, 'café.yml:1: comment found\n')
})

test('scans shell scripts and husky hooks with shell rules', () => {
  const result = runInRepo({ 'a.sh': 'ls;# c\n' })
  assert.equal(result.status, 1)
  assert.equal(result.stdout, 'a.sh:1: comment found\n')
})
