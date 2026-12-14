import crypto from 'node:crypto';

/**
 * Zoho Accounts OpenID Connect (ported from AlgoSpace Labs' oidc.js): PKCE, the authorize URL,
 * the code exchange and RS256 ID-token verification against Zoho's JWKS. Node built-ins only.
 */

export type AuthMode = 'zoho' | 'password';
/** AUTH_MODE=zoho in production; anything else keeps the username/password logins (dev). */
export const authMode = (): AuthMode => (process.env.AUTH_MODE === 'zoho' ? 'zoho' : 'password');

export const ZOHO_FLOW_COOKIE = 'tensor_zoho_flow';
/** One-time `<participantId>.<sessionId>` the contest page claims after Zoho sign-in */
export const STUDENT_HANDOFF_COOKIE = 'tensor_student_handoff';

export function zohoConfig() {
  const clientId = process.env.ZOHO_CLIENT_ID || '';
  const clientSecret = process.env.ZOHO_CLIENT_SECRET || '';
  const redirectUri = process.env.ZOHO_REDIRECT_URI || '';
  const accountsUrl = process.env.ZOHO_ACCOUNTS_URL || 'https://accounts.zoho.in';
  if (!clientId || !clientSecret || !redirectUri) return null;
  return { clientId, clientSecret, redirectUri, accountsUrl };
}
export type ZohoConfig = NonNullable<ReturnType<typeof zohoConfig>>;

// One accounts server per Zoho data center; the callback's `accounts-server` must be one
// of these before we send it our client secret.
const ACCOUNTS_SERVER_RE = /^https:\/\/accounts\.(zoho|zohocloud)\.[a-z]{2,4}(\.[a-z]{2})?$/;
export const isZohoAccountsServer = (url: string) => ACCOUNTS_SERVER_RE.test(url);

const CLOCK_SKEW_S = 60;
export const randomToken = () => crypto.randomBytes(32).toString('base64url');
export const pkceChallenge = (verifier: string) =>
  crypto.createHash('sha256').update(verifier).digest('base64url');

export function authorizeUrl(zoho: ZohoConfig, state: string, nonce: string, verifier: string) {
  const q = new URLSearchParams({
    response_type: 'code',
    client_id: zoho.clientId,
    redirect_uri: zoho.redirectUri,
    scope: 'openid email profile',
    state,
    nonce,
    // No `prompt`: Zoho answers prompt=select_account with a 400 error page.
    access_type: 'online',
    code_challenge: pkceChallenge(verifier),
    code_challenge_method: 'S256',
  });
  return `${zoho.accountsUrl}/oauth/v2/auth?${q}`;
}

export async function exchangeCode(zoho: ZohoConfig, server: string, code: string, verifier: string) {
  const res = await fetch(`${server}/oauth/v2/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: zoho.clientId,
      client_secret: zoho.clientSecret,
      redirect_uri: zoho.redirectUri,
      code,
      code_verifier: verifier,
    }).toString(),
    signal: AbortSignal.timeout(10000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error || !data.id_token) throw new Error(`Token exchange failed: ${data.error || res.status}`);
  return data as { id_token: string };
}

// JWKS per accounts server; refetched hourly, or when an unknown `kid` shows up (key rotation).
const jwksCache = new Map<string, { keys: any[]; at: number }>();
async function loadJwks(server: string) {
  const res = await fetch(`${server}/oauth/v2/keys`, { signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`JWKS fetch failed: ${res.status}`);
  const entry = { keys: ((await res.json()).keys || []) as any[], at: Date.now() };
  jwksCache.set(server, entry);
  return entry;
}
async function signingKey(server: string, kid: string) {
  let entry = jwksCache.get(server);
  if (!entry || Date.now() - entry.at > 60 * 60 * 1000) entry = await loadJwks(server);
  let jwk = entry.keys.find((k) => k.kid === kid);
  if (!jwk && Date.now() - entry.at > 30 * 1000) jwk = (await loadJwks(server)).keys.find((k) => k.kid === kid);
  if (!jwk) throw new Error(`No signing key for kid ${kid}`);
  return crypto.createPublicKey({ key: jwk, format: 'jwk' });
}

type KeyLookup = (server: string, kid: string) => Promise<crypto.KeyObject>;

/** Verifies signature, issuer, audience, expiry and nonce; returns the claims. */
export async function verifyIdToken(
  idToken: string,
  opts: { issuer: string; audience: string; nonce: string; getKey?: KeyLookup; nowMs?: number }
) {
  const parts = idToken.split('.');
  if (parts.length !== 3) throw new Error('Malformed ID token');
  const decode = (part: string) => JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));
  const header = decode(parts[0]);
  const claims = decode(parts[1]);
  if (header.alg !== 'RS256') throw new Error(`Unexpected ID token algorithm ${header.alg}`);
  const key = await (opts.getKey || signingKey)(opts.issuer, header.kid);
  const ok = crypto.verify(
    'RSA-SHA256',
    Buffer.from(`${parts[0]}.${parts[1]}`),
    key,
    Buffer.from(parts[2], 'base64url')
  );
  if (!ok) throw new Error('Bad ID token signature');
  const now = Math.floor((opts.nowMs ?? Date.now()) / 1000);
  if (claims.iss !== opts.issuer) throw new Error(`Unexpected issuer ${claims.iss}`);
  if (![].concat(claims.aud).includes(opts.audience as never)) throw new Error('ID token audience mismatch');
  if (typeof claims.exp !== 'number' || claims.exp + CLOCK_SKEW_S < now) throw new Error('ID token expired');
  if (typeof claims.iat === 'number' && claims.iat - CLOCK_SKEW_S > now) throw new Error('ID token issued in the future');
  if (claims.nonce !== opts.nonce) throw new Error('ID token nonce mismatch');

  const name =
    claims.name || [claims.given_name, claims.family_name].filter(Boolean).join(' ') || '';
  return {
    email: String(claims.email || '').trim().toLowerCase(),
    // Zoho sends email_verified as a boolean or the string "true"
    emailVerified: claims.email_verified === true || claims.email_verified === 'true',
    name: String(name).trim().slice(0, 200),
  };
}
