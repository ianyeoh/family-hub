import { build } from 'esbuild'
for (const n of ['spike-authorizer', 'spike-publisher', 'spike-harness']) {
  await build({ entryPoints: [`src/functions/${n}.ts`], bundle: true, platform: 'node', target: 'node24', format: 'cjs', external: [], outfile: `dist/${n}/index.js` })
}
