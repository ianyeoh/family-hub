import { InvokeCommand, LambdaClient } from '@aws-sdk/client-lambda'
import { fromNodeProviderChain } from '@aws-sdk/credential-providers'
import { seg, tokens } from './lib'
const lambda = new LambdaClient({ region: 'us-east-1', credentials: fromNodeProviderChain(), requestHandler: { requestTimeout: 170000 } as never })
const payload = { tokens: tokens.tokens, chA: `/household/${seg(tokens.hhA)}/*`, chB: `/household/${seg(tokens.hhB)}/*`, n: 200, intervalMs: 250 }
const r = await lambda.send(new InvokeCommand({ FunctionName: 'family-hub-dev-spike32-harness', Payload: Buffer.from(JSON.stringify(payload)) }))
console.log('FunctionError', r.FunctionError ?? 'none')
console.log(Buffer.from(r.Payload ?? []).toString())
