import { iamPublish, seg, tokens } from './lib'
for (const kb of [200, 230, 235, 239, 240, 241, 250]) {
  const r = await iamPublish(`/household/${seg(tokens.hhA)}/docs`, [JSON.stringify({ u: 'A'.repeat(kb * 1024 - 8) })])
  console.log(kb, 'KB', r.status, r.body.slice(0, 260))
}
