import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { compile } from 'tailwindcss'

const require = createRequire(import.meta.url)
const THEME_PATH = join(import.meta.dirname, 'theme.css')

function loadStylesheet(
  id: string,
  base: string,
): Promise<{ path: string; base: string; content: string }> {
  const path = id === 'tailwindcss' ? require.resolve('tailwindcss/index.css') : resolve(base, id)
  return Promise.resolve({ path, base: dirname(path), content: readFileSync(path, 'utf8') })
}

export async function buildUtilities(candidates: string[]): Promise<string> {
  const compiler = await compile(readFileSync(THEME_PATH, 'utf8'), {
    base: dirname(THEME_PATH),
    loadStylesheet,
  })
  return compiler.build(candidates)
}
