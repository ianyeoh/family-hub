import { createHash, createHmac, randomBytes } from 'node:crypto';

const N = BigInt(
  '0x' +
    'FFFFFFFFFFFFFFFFC90FDAA22168C234C4C6628B80DC1CD129024E088A67CC74020BBEA63B139B22514A08798E3404DDEF9519B3CD3A431B302B0A6DF25F14374FE1356D6D51C245E485B576625E7EC6F44C42E9A637ED6B0BFF5CB6F406B7EDEE386BFB5A899FA5AE9F24117C4B1FE649286651ECE45B3DC2007CB8A163BF0598DA48361C55D39A69163FA8FD24CF5F83655D23DCA3AD961C62F356208552BB9ED529077096966D670C354E4ABC9804F1746C08CA18217C32905E462E36CE3BE39E772C180E86039B2783A2EC07A28FB5C55DF06F4C52C9DE2BCBF6955817183995497CEA956AE515D2261898FA051015728E5A8AAAC42DAD33170D04507A33A85521ABDF1CBA64ECFB850458DBEF0A8AEA71575D060C7DB3970F85A6E1E4C7ABF5AE8CDB0933D71E8C94E04A25619DCEE3D2261AD2EE6BF12FFA06D98A0864D87602733EC86A64521F2B18177B200CBBE117577A615D6C770988C0BAD946E208E24FA074E5AB3143DB5BFCE0FD108E4B82D120A93AD2CAFFFFFFFFFFFFFFFF',
);
const g = 2n;

const sha256 = (b) => createHash('sha256').update(b).digest();
const toHex = (n) => {
  let h = n.toString(16);
  if (h.length % 2) h = '0' + h;
  return h;
};
const padHex = (n) => {
  let h = toHex(n);
  if (/^[89a-f]/i.test(h)) h = '00' + h;
  return h;
};
const modPow = (b, e, m) => {
  let r = 1n;
  b %= m;
  while (e > 0n) {
    if (e & 1n) r = (r * b) % m;
    b = (b * b) % m;
    e >>= 1n;
  }
  return r;
};
const k = BigInt('0x' + sha256(Buffer.from(padHex(N) + padHex(g), 'hex')).toString('hex'));

export const newSrp = () => {
  const a = BigInt('0x' + randomBytes(128).toString('hex'));
  const A = modPow(g, a, N);
  return { a, A, AHex: toHex(A) };
};

const hkdf = (ikm, salt) => {
  const prk = createHmac('sha256', salt).update(ikm).digest();
  return createHmac('sha256', prk)
    .update(Buffer.concat([Buffer.from('Caldera Derived Key', 'utf8'), Buffer.from([1])]))
    .digest()
    .subarray(0, 16);
};

const timestamp = () => {
  const d = new Date();
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const p = (n) => String(n).padStart(2, '0');
  return `${days[d.getUTCDay()]} ${months[d.getUTCMonth()]} ${d.getUTCDate()} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())} UTC ${d.getUTCFullYear()}`;
};

export const srpResponse = ({ srp, poolId, challengeParameters, password }) => {
  const B = BigInt('0x' + challengeParameters.SRP_B);
  const salt = BigInt('0x' + challengeParameters.SALT);
  const userIdForSrp = challengeParameters.USER_ID_FOR_SRP;
  const poolName = poolId.split('_')[1];
  const u = BigInt(
    '0x' + sha256(Buffer.from(padHex(srp.A) + padHex(B), 'hex')).toString('hex'),
  );
  const inner = sha256(Buffer.from(`${poolName}${userIdForSrp}:${password}`, 'utf8')).toString('hex');
  const x = BigInt(
    '0x' + sha256(Buffer.from(padHex(salt) + inner, 'hex')).toString('hex'),
  );
  const gx = modPow(g, x, N);
  const S = modPow((B - ((k * gx) % N) + N * k) % N, srp.a + u * x, N);
  const key = hkdf(Buffer.from(padHex(S), 'hex'), Buffer.from(padHex(u), 'hex'));
  const ts = timestamp();
  const msg = Buffer.concat([
    Buffer.from(poolName, 'utf8'),
    Buffer.from(userIdForSrp, 'utf8'),
    Buffer.from(challengeParameters.SECRET_BLOCK, 'base64'),
    Buffer.from(ts, 'utf8'),
  ]);
  const sig = createHmac('sha256', key).update(msg).digest('base64');
  return {
    USERNAME: userIdForSrp,
    PASSWORD_CLAIM_SECRET_BLOCK: challengeParameters.SECRET_BLOCK,
    PASSWORD_CLAIM_SIGNATURE: sig,
    TIMESTAMP: ts,
  };
};
