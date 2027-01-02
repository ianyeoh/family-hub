import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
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

export function packageManifest(name, dependencies = {}) {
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

export async function violationsFor(files) {
  return violationsIn(writeTree(files))
}

export async function violationsInLinkedWorkspace(files) {
  const root = writeTree(files)
  linkWorkspace(root)
  return violationsIn(root)
}

async function violationsIn(root) {
  const options = await extractDepcruiseOptions(CONFIG_PATH)
  const result = await cruise(['.'], { ...options, validate: true, baseDir: root }, {})
  return result.output.summary.violations.map((violation) => violation.rule.name)
}

export const stub = 'export const value = 1\n'

export function removeTempDirectories() {
  for (const directory of tempDirectories) rmSync(directory, { recursive: true, force: true })
}
