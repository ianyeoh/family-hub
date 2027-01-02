import { readdirSync } from 'node:fs'
import path from 'node:path'
import { build } from 'esbuild'

const functionsDirectory = path.join(import.meta.dirname, '../src/functions')
const outputDirectory = path.join(import.meta.dirname, '../dist')

const REQUIRE_SHIM =
  "import { createRequire as __fhCreateRequire } from 'node:module'; const require = __fhCreateRequire(import.meta.url);"

const entries = readdirSync(functionsDirectory).filter((file) => file.endsWith('.ts'))

for (const entry of entries) {
  const name = path.basename(entry, '.ts')
  await build({
    entryPoints: [path.join(functionsDirectory, entry)],
    outfile: path.join(outputDirectory, name, 'index.mjs'),
    bundle: true,
    platform: 'node',
    target: 'node26',
    format: 'esm',
    minify: true,
    external: ['@aws-sdk/*'],
    banner: { js: REQUIRE_SHIM },
  })
}
