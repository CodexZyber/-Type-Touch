// Self-check for Zoho ID-token verification. Run: node scripts/zoho-idtoken.check.mjs
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { verifyIdToken } from '../src/lib/auth/zoho.ts';

const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const other = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const now = Math.floor(Date.now() / 1000);
const issuer = 'https://accounts.zoho.in';
const base = { iss: issuer, aud: 'client-1', exp: now + 300, iat: now, nonce: 'n1', email: 'A@Tensorschool.com', email_verified: 'true', name: 'Asha' };
const sign = (claims, key = privateKey, alg = 'RS256') => {
  const head = b64({ alg, kid: 'k1' }) + '.' + b64(claims);
  return head + '.' + crypto.sign('RSA-SHA256', Buffer.from(head), key).toString('base64url');
};
const opts = { issuer, audience: 'client-1', nonce: 'n1', getKey: async () => publicKey };

const id = await verifyIdToken(sign(base), opts);
assert.deepEqual(id, { email: 'a@tensorschool.com', emailVerified: true, name: 'Asha' });

const rejects = async (token, why) => assert.rejects(verifyIdToken(token, opts), undefined, why);
await rejects(sign(base, other.privateKey), 'forged signature');
await rejects(sign({ ...base, nonce: 'n2' }), 'nonce');
await rejects(sign({ ...base, aud: 'client-2' }), 'audience');
await rejects(sign({ ...base, iss: 'https://evil.example' }), 'issuer');
await rejects(sign({ ...base, exp: now - 120 }), 'expired');
await rejects(sign(base, privateKey, 'none'), 'alg');
await rejects('a.b', 'malformed');
assert.equal((await verifyIdToken(sign({ ...base, email_verified: false }), opts)).emailVerified, false);
console.log('zoho id-token checks passed');
