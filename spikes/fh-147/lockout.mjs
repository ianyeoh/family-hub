import { randomBytes } from 'node:crypto';
import { AdminCreateUserCommand, AdminSetUserPasswordCommand, CognitoIdentityProviderClient, InitiateAuthCommand, RespondToAuthChallengeCommand } from '@aws-sdk/client-cognito-identity-provider';
import { newSrp, srpResponse } from './srp.mjs';
const poolId = process.env.POOL_ID, clientId = process.env.CLIENT_ID;
const c = new CognitoIdentityProviderClient({ region: 'us-east-1' });
const pw = () => `Aa1!${randomBytes(12).toString('base64url')}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const u = `spike147-c-${randomBytes(3).toString('hex')}`; const good = pw();
await c.send(new AdminCreateUserCommand({ UserPoolId: poolId, Username: u, TemporaryPassword: pw(), MessageAction: 'SUPPRESS' }));
await c.send(new AdminSetUserPasswordCommand({ UserPoolId: poolId, Username: u, Password: good, Permanent: true }));
const attempt = async (p) => {
  const srp = newSrp();
  try {
    const f = await c.send(new InitiateAuthCommand({ ClientId: clientId, AuthFlow: 'USER_AUTH', AuthParameters: { USERNAME: u, PREFERRED_CHALLENGE: 'PASSWORD_SRP', SRP_A: srp.AHex } }));
    await c.send(new RespondToAuthChallengeCommand({ ClientId: clientId, ChallengeName: 'PASSWORD_VERIFIER', Session: f.Session, ChallengeResponses: srpResponse({ srp, poolId, challengeParameters: f.ChallengeParameters, password: p }) }));
    return 'ok';
  } catch (e) { return e.message; }
};
const t0 = Date.now(); const log = [];
for (let i = 1; i <= 5; i++) log.push(`${((Date.now() - t0) / 1000).toFixed(1)}s wrong#${i}: ${await attempt(pw())}`);
for (let i = 6; i <= 9; i++) { log.push(`${((Date.now() - t0) / 1000).toFixed(1)}s wrong#${i}: ${await attempt(pw())}`); await sleep(1500); }
for (let i = 0; i < 12; i++) { const r = await attempt(good); log.push(`${((Date.now() - t0) / 1000).toFixed(1)}s right: ${r}`); if (r === 'ok') break; await sleep(3000); }
console.log(log.join('\n'));
