import { createDbContext } from '@family-hub/db'
import { loadPreSignUpConfig } from '../config/load-pre-sign-up-config'
import { createCognitoFederatedDirectory } from '../federation/cognito-federated-directory'
import { createPreSignUpHandler } from '../federation/create-pre-sign-up-handler'
import { linkFederatedSignIn } from '../federation/link-federated-sign-in'

const config = loadPreSignUpConfig(process.env)
const dbContext = createDbContext({ tableName: config.tableName, region: config.region })
const clock = { now: (): string => new Date().toISOString() }

export const handler = createPreSignUpHandler({
  link: (signIn, userPoolId) =>
    linkFederatedSignIn(
      { directory: createCognitoFederatedDirectory({ userPoolId }), dbContext, clock },
      signIn,
    ),
  writeLog: (entry) => {
    process.stdout.write(`${JSON.stringify(entry)}\n`)
  },
})
