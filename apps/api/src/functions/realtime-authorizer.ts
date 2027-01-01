import { createDbContext, findMembershipByUserId } from '@family-hub/db'
import { CognitoJwtVerifier } from 'aws-jwt-verify'
import { createRealtimeAuthorizer } from '../realtime/create-realtime-authorizer'
import { loadRealtimeConfig } from '../realtime/load-realtime-config'

const config = loadRealtimeConfig(process.env)
const db = createDbContext({ tableName: config.tableName })
const verifier = CognitoJwtVerifier.create({
  userPoolId: config.userPoolId,
  clientId: config.userPoolClientId,
  tokenUse: 'access',
})

export const handler = createRealtimeAuthorizer({
  verifyMember: async (jwt) => ({ sub: (await verifier.verify(jwt)).sub }),
  findHouseholdOfMember: (userId) => findMembershipByUserId(db, userId),
  lookupDevice: () => Promise.resolve(null),
  log: (entry) => {
    process.stdout.write(`${JSON.stringify(entry)}\n`)
  },
})
