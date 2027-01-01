import { createDbContext, putFoundInvite } from '@family-hub/db'
import { parseArgs } from 'node:util'
import { createFoundingInvite, parseHours } from '../src/invites/create-founding-invite'

const { values } = parseArgs({ options: { hours: { type: 'string' } } })
const tableName = process.env['FH_TABLE_NAME']
const region = process.env['FH_REGION'] ?? process.env['AWS_REGION']
const webOrigin = process.env['FH_WEB_ORIGIN'] ?? ''
if (tableName === undefined || region === undefined) {
  throw new Error('Set FH_TABLE_NAME and FH_REGION')
}
const { token, invite } = createFoundingInvite(new Date().toISOString(), parseHours(values.hours))
await putFoundInvite(createDbContext({ tableName, region }), null, invite)
process.stdout.write(`${webOrigin}/join/${token}\nexpires ${invite.expiresAt}\n`)
