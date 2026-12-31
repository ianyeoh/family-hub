import { build } from 'esbuild'

const result = await build({
  entryPoints: ['src/log-handler.ts'],
  outfile: 'dist-log/index.mjs',
  bundle: true,
  external: ["@aws-sdk/*"],
  minify: true,
  format: 'esm',
  platform: 'node',
  target: 'node22',
  loader: { '.b64': 'text' },
  metafile: true,
})
console.log(JSON.stringify({ bundleBytes: Object.values(result.metafile.outputs)[0].bytes }))
