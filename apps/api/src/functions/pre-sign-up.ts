import { createCognitoFederatedDirectory } from '../federation/cognito-federated-directory'
import { createPreSignUpHandler } from '../federation/create-pre-sign-up-handler'
import { linkFederatedSignIn } from '../federation/link-federated-sign-in'

export const handler = createPreSignUpHandler({
  link: (signIn, userPoolId) =>
    linkFederatedSignIn({ directory: createCognitoFederatedDirectory({ userPoolId }) }, signIn),
  writeLog: (entry) => {
    process.stdout.write(`${JSON.stringify(entry)}\n`)
  },
})
