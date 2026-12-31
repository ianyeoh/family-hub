import { InvokeCommand, LambdaClient } from '@aws-sdk/client-lambda'
import { fromNodeProviderChain } from '@aws-sdk/credential-providers'
import { Client, seg, sleep, tokens } from './lib'

// Step 9. Invoke is done with the profile role; the publish itself uses the function role.
const lambda = new LambdaClient({ region: 'us-east-1', credentials: fromNodeProviderChain() })
const ch = `/household/${seg(tokens.hhA)}/docs`
const sub = new Client(tokens.tokens.a1)
await sub.connect(); await sub.subscribe(`/household/${seg(tokens.hhA)}/*`)
const invoke = async (fn: string, msg: string) => {
  const r = await lambda.send(new InvokeCommand({ FunctionName: fn, Payload: Buffer.from(JSON.stringify({ channel: ch, message: msg })) }))
  return { status: r.StatusCode, fnError: r.FunctionError, out: Buffer.from(r.Payload ?? []).toString().slice(0, 300) }
}
const ok: unknown[] = []
for (let i = 0; i < 10; i++) ok.push(await invoke('family-hub-dev-spike32-publisher', `lambda-${i}`))
console.log('publisher', JSON.stringify(ok.map((o) => (o as { out: string }).out).slice(0, 2)), 'statuses', JSON.stringify(ok.map((o) => JSON.parse((o as { out: string }).out).status)))
await sleep(2000)
console.log('subscriber received from lambda publishes:', sub.received.filter((r) => r.event.includes('lambda-')).length, 'of 10')
const denied = await invoke('family-hub-dev-spike32-publisher-noperm', 'noperm')
console.log('no-permission copy:', JSON.stringify(denied))
sub.close()
