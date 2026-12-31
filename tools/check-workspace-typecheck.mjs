import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const WORKSPACE_FILE = 'pnpm-workspace.yaml'
const PATTERN_LINE = /^\s*-\s*['"]?([^'"\s]+)['"]?\s*$/

const readPatterns = (root) =>
  readFileSync(join(root, WORKSPACE_FILE), 'utf8')
    .split('\n')
    .map((line) => PATTERN_LINE.exec(line)?.[1])
    .filter((pattern) => pattern !== undefined)

const expandPattern = (root, pattern) => {
  if (!pattern.endsWith('/*')) return [pattern]
  const parent = pattern.slice(0, -2)
  return readdirSync(join(root, parent), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => `${parent}/${entry.name}`)
}

const describeWorkspace = (root, dir) => {
  const manifest = JSON.parse(readFileSync(join(root, dir, 'package.json'), 'utf8'))
  return {
    dir,
    tsconfig: existsSync(join(root, dir, 'tsconfig.json')),
    scripts: manifest.scripts ?? {},
  }
}

export const readWorkspaces = (root) =>
  readPatterns(root)
    .flatMap((pattern) => expandPattern(root, pattern))
    .filter((dir) => existsSync(join(root, dir, 'package.json')))
    .map((dir) => describeWorkspace(root, dir))

export const findWorkspacesWithoutTypecheck = (workspaces) =>
  workspaces
    .filter((workspace) => workspace.tsconfig && workspace.scripts.typecheck === undefined)
    .map((workspace) => workspace.dir)

const main = () => {
  const missing = findWorkspacesWithoutTypecheck(readWorkspaces(process.cwd()))
  if (missing.length === 0)
    return process.stdout.write('every TypeScript workspace has typecheck\n')
  process.stdout.write(`${missing.map((dir) => `${dir}: no typecheck script`).join('\n')}\n`)
  process.exitCode = 1
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main()
