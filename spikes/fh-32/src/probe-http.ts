import { httpDns, now, tokens, seg, iamPublish } from './lib'
// Baseline: how long does the Events HTTP endpoint take to answer at all (unsigned -> 401, wrong-token Lambda-auth -> 401, signed -> 200)?
const t = async (label: string, f: () => Promise<number>) => { const xs: number[] = []; for (let i = 0; i < 10; i++) xs.push(await f()); xs.sort((a, b) => a - b); console.log(label, 'p50', Math.round(xs[4]), 'min', Math.round(xs[0]), 'max', Math.round(xs[9])) }
await t('unsigned POST /event', async () => { const s = now(); const r = await fetch(`https://${httpDns}/event`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }); await r.text(); return now() - s })
await t('lambda-auth POST (a1 token, presence)', async () => { const s = now(); const r = await fetch(`https://${httpDns}/event`, { method: 'POST', headers: { 'content-type': 'application/json', Authorization: tokens.tokens.a1 }, body: JSON.stringify({ channel: `/household/${seg(tokens.hhA)}/presence`, events: ['{"p":1}'] }) }); await r.text(); return now() - s })
await t('SigV4 POST docs', async () => (await iamPublish(`/household/${seg(tokens.hhA)}/docs`, ['{"p":1}'])).ms)
