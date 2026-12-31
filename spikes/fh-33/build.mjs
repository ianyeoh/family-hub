import { build } from 'esbuild'

const result = await build({
  entryPoints: ['src/spike-append.ts'],
  outfile: 'dist/index.mjs',
  bundle: true,
  minify: true,
  format: 'esm',
  platform: 'node',
  target: 'node22',
  loader: { '.b64': 'text' },
  metafile: true,
})
console.log(JSON.stringify({ bundleBytes: Object.values(result.metafile.outputs)[0].bytes }))
