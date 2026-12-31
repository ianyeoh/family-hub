import { randomBytes } from 'node:crypto';
import {
  AdminCreateUserCommand,
  AdminSetUserPasswordCommand,
  AdminUpdateUserAttributesCommand,
  AdminUserGlobalSignOutCommand,
  AdminGetUserCommand,
  CognitoIdentityProviderClient,
  DescribeUserPoolCommand,
  InitiateAuthCommand,
  RespondToAuthChallengeCommand,
  SignUpCommand,
} from '@aws-sdk/client-cognito-identity-provider';
import { newSrp, srpResponse } from './srp.mjs';

const poolId = process.env.POOL_ID;
const clientId = process.env.CLIENT_ID;
const c = new CognitoIdentityProviderClient({ region: 'us-east-1' });
const pw = () => `Aa1!${randomBytes(12).toString('base64url')}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = [];
const rec = (check, result, detail) => {
  const line = { check, result, detail };
  out.push(line);
  console.log(JSON.stringify(line));
};
const err = (e) => `${e.name}: ${e.message}`;

const signIn = async (username, password) => {
  const srp = newSrp();
  const first = await c.send(
    new InitiateAuthCommand({
      ClientId: clientId,
      AuthFlow: 'USER_AUTH',
      AuthParameters: { USERNAME: username, PREFERRED_CHALLENGE: 'PASSWORD_SRP', SRP_A: srp.AHex },
    }),
  );
  if (first.ChallengeName !== 'PASSWORD_VERIFIER') return { first };
  const second = await c.send(
    new RespondToAuthChallengeCommand({
      ClientId: clientId,
      ChallengeName: 'PASSWORD_VERIFIER',
      Session: first.Session,
      ChallengeResponses: srpResponse({
        srp,
        poolId,
        challengeParameters: first.ChallengeParameters,
        password,
      }),
    }),
  );
  return { first, second };
};
const newPasswordStep = async (username, session, newPassword) =>
  c.send(
    new RespondToAuthChallengeCommand({
      ClientId: clientId,
      ChallengeName: 'NEW_PASSWORD_REQUIRED',
      Session: session,
      ChallengeResponses: { USERNAME: username, NEW_PASSWORD: newPassword },
    }),
  );
const suffix = randomBytes(3).toString('hex');
const u1 = `spike147-a-${suffix}`;

try {
  const d = await c.send(new DescribeUserPoolCommand({ UserPoolId: poolId }));
  const p = d.UserPool;
  rec('pool settings', 'info', {
    AdminCreateUserConfig: p.AdminCreateUserConfig,
    UserPoolTier: p.UserPoolTier,
    MinimumLength: p.Policies.PasswordPolicy.MinimumLength,
    SignInPolicy: p.Policies.SignInPolicy,
    AliasAttributes: p.AliasAttributes,
    UsernameAttributes: p.UsernameAttributes,
  });
  rec(
    'AllowAdminCreateUserOnly true',
    p.AdminCreateUserConfig.AllowAdminCreateUserOnly === true ? 'pass' : 'fail',
    p.AdminCreateUserConfig,
  );
  try {
    await c.send(
      new SignUpCommand({ ClientId: clientId, Username: `spike147-su-${suffix}`, Password: pw() }),
    );
    rec('direct SignUp refused', 'fail', 'SignUp succeeded');
  } catch (e) {
    rec('direct SignUp refused', 'pass', err(e));
  }

  const temp1 = pw();
  const cr = await c.send(
    new AdminCreateUserCommand({
      UserPoolId: poolId,
      Username: u1,
      TemporaryPassword: temp1,
      MessageAction: 'SUPPRESS',
    }),
  );
  rec('AdminCreateUser SUPPRESS no email/phone', 'info', {
    status: cr.User.UserStatus,
    attributes: cr.User.Attributes.map((a) => a.Name),
  });
  try {
    await c.send(
      new AdminCreateUserCommand({
        UserPoolId: poolId,
        Username: u1,
        TemporaryPassword: pw(),
        MessageAction: 'SUPPRESS',
      }),
    );
    rec('duplicate AdminCreateUser', 'fail', 'no error');
  } catch (e) {
    rec('duplicate AdminCreateUser', e.name === 'UsernameExistsException' ? 'pass' : 'fail', err(e));
  }

  const temp2 = pw();
  await c.send(
    new AdminSetUserPasswordCommand({
      UserPoolId: poolId,
      Username: u1,
      Password: temp2,
      Permanent: false,
    }),
  );
  try {
    await signIn(u1, temp1);
    rec('old temp password after AdminSetUserPassword(false)', 'fail', 'old temp password still worked');
  } catch (e) {
    rec('old temp password after AdminSetUserPassword(false)', 'pass', err(e));
  }
  const s1 = await signIn(u1, temp2);
  rec('USER_AUTH first response', 'info', {
    challenge: s1.first.ChallengeName,
    availableChallenges: s1.first.AvailableChallenges,
  });
  rec(
    'sign-in with new temp password returns NEW_PASSWORD_REQUIRED',
    s1.second.ChallengeName === 'NEW_PASSWORD_REQUIRED' ? 'pass' : 'fail',
    s1.second.ChallengeName,
  );
  const typed = pw();
  const done = await newPasswordStep(u1, s1.second.Session, typed);
  rec(
    'NEW_PASSWORD_REQUIRED answered with typed password',
    done.AuthenticationResult ? 'pass' : 'fail',
    { tokens: Object.keys(done.AuthenticationResult ?? {}) },
  );

  const s2 = await signIn(u1, typed);
  rec(
    'USER_AUTH + PASSWORD_SRP sign-in (node, no browser)',
    s2.second.AuthenticationResult ? 'pass' : 'fail',
    { challenge: s2.second.ChallengeName, tokens: Object.keys(s2.second.AuthenticationResult ?? {}) },
  );
  const refresh = s2.second.AuthenticationResult.RefreshToken;
  const refreshOnce = () =>
    c.send(
      new InitiateAuthCommand({
        ClientId: clientId,
        AuthFlow: 'REFRESH_TOKEN_AUTH',
        AuthParameters: { REFRESH_TOKEN: refresh },
      }),
    );
  await refreshOnce();
  rec('refresh token works before sign-out', 'pass', 'ok');
  const t3 = pw();
  await c.send(
    new AdminSetUserPasswordCommand({ UserPoolId: poolId, Username: u1, Password: t3, Permanent: false }),
  );
  const g = await c.send(new AdminGetUserCommand({ UserPoolId: poolId, Username: u1 }));
  const s3 = await signIn(u1, t3);
  rec(
    'AdminSetUserPassword Permanent:false forces NEW_PASSWORD_REQUIRED',
    s3.second.ChallengeName === 'NEW_PASSWORD_REQUIRED' ? 'pass' : 'fail',
    { statusAfterSet: g.UserStatus, challenge: s3.second.ChallengeName },
  );
  const typed2 = pw();
  await newPasswordStep(u1, s3.second.Session, typed2);
  const s4 = await signIn(u1, typed2);
  const refresh2 = s4.second.AuthenticationResult.RefreshToken;
  await c.send(
    new InitiateAuthCommand({
      ClientId: clientId,
      AuthFlow: 'REFRESH_TOKEN_AUTH',
      AuthParameters: { REFRESH_TOKEN: refresh2 },
    }),
  );
  await c.send(new AdminUserGlobalSignOutCommand({ UserPoolId: poolId, Username: u1 }));
  try {
    await c.send(
      new InitiateAuthCommand({
        ClientId: clientId,
        AuthFlow: 'REFRESH_TOKEN_AUTH',
        AuthParameters: { REFRESH_TOKEN: refresh2 },
      }),
    );
    rec('AdminUserGlobalSignOut kills refresh token', 'fail', 'refresh still worked');
  } catch (e) {
    rec('AdminUserGlobalSignOut kills refresh token', 'pass', err(e));
  }
  try {
    await refreshOnce();
    rec('older refresh token after later reset and sign-out', 'info', 'still worked');
  } catch (e) {
    rec('older refresh token after later reset and sign-out', 'info', err(e));
  }

  const email = `spike147-${suffix}@example.com`;
  await c.send(
    new AdminUpdateUserAttributesCommand({
      UserPoolId: poolId,
      Username: u1,
      UserAttributes: [
        { Name: 'email', Value: email },
        { Name: 'email_verified', Value: 'true' },
      ],
    }),
  );
  try {
    const s5 = await signIn(email, typed2);
    rec(
      'sign in by email added later',
      s5.second.AuthenticationResult ? 'pass' : 'fail',
      { challenge: s5.second.ChallengeName, usedEmailAddress: '(example.com test address)' },
    );
  } catch (e) {
    rec('sign in by email added later', 'fail', err(e));
  }

  const u2 = `spike147-b-${suffix}`;
  const lockPw = pw();
  await c.send(
    new AdminCreateUserCommand({
      UserPoolId: poolId,
      Username: u2,
      TemporaryPassword: pw(),
      MessageAction: 'SUPPRESS',
    }),
  );
  await c.send(
    new AdminSetUserPasswordCommand({ UserPoolId: poolId, Username: u2, Password: lockPw, Permanent: true }),
  );
  const attempts = [];
  for (let i = 1; i <= 6; i += 1) {
    try {
      await signIn(u2, pw());
      attempts.push(`${i}: success?`);
    } catch (e) {
      attempts.push(`${i}: ${err(e)}`);
    }
  }
  rec('six wrong passwords', 'info', attempts);
  try {
    await signIn(u2, lockPw);
    rec('right password right after lockout', 'info', 'worked');
  } catch (e) {
    rec('right password right after lockout', 'info', err(e));
  }
  const waits = [];
  for (const secs of [1, 5, 10, 15]) {
    await sleep(secs * 1000);
    try {
      await signIn(u2, lockPw);
      waits.push(`worked after cumulative wait about ${[1, 6, 16, 31][[1, 5, 10, 15].indexOf(secs)]}s`);
      break;
    } catch (e) {
      waits.push(`still ${e.name}`);
    }
  }
  rec('lockout wait probe', 'info', waits);
  console.log(JSON.stringify({ users: [u1, u2], suffix }));
} catch (e) {
  rec('script error', 'fail', err(e));
}
