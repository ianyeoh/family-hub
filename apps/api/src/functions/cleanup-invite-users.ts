import { createDbContext } from '@family-hub/db'
import { createCleanupStore } from '../cleanup/cleanup-store'
import { deleteUnfinishedInviteUsers } from '../cleanup/delete-unfinished-invite-users'
import { loadCleanupConfig } from '../config/load-cleanup-config'
import { createCognitoIdentityProvider } from '../invites/cognito-identity-provider'

const config = loadCleanupConfig(process.env)
const dbContext = createDbContext({ tableName: config.tableName, region: config.region })
const identity = createCognitoIdentityProvider({
  region: config.region,
  userPoolId: config.userPoolId,
})
const writeLog = (entry: object): void => {
  process.stdout.write(`${JSON.stringify(entry)}\n`)
}

export const handler = (): ReturnType<typeof deleteUnfinishedInviteUsers> =>
  deleteUnfinishedInviteUsers(
    { store: createCleanupStore(dbContext), identity, writeLog },
    new Date().toISOString(),
  )
