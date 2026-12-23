import crypto from 'node:crypto';

export const STATE_COOKIE_NAME = 'oauth_state_nonce';
export const SESSION_COOKIE_NAME = 'oauth_session';
export const BRIDGE_COOKIE_NAME = 'oauth_bridge';

export const ADMIN_EMAILS = ['martin.mbuco@gmail.com', 'izzlamartin@gmail.com'];

const STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const JWKS_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
const MAX_BRIDGE_COOKIE_LEN = 3800;

export interface VercelReq {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
  query?: Record<string, string | string[] | undefined>;
}

export interface VercelRes {
  setHeader: (name: string, value: string | string[]) => void;
  status: (code: number) => VercelRes;
  json: (body: unknown) => void;
  send: (body: string) => void;
}

export interface Auth0UserProfile {
  uid: string;
  email: string;
  emailVerified: boolean;
  displayName: string;
  picture?: string;
  isAdmin: boolean;
}

interface SealedStatePayload {
  stateHash: string;
  codeVerifier: string;
  oidcNonce: string;
  expiresAt: number;
}

interface SealedSessionPayload {
  user: Auth0UserProfile;
  expiresAt: number;
}

interface SealedBridgePayload {
  idToken: string;
  expiresAt: number;
}

interface JwkKey {
  kid?: string;
  kty?: string;
  n?: string;
  e?: string;
}

interface VerifiedIdTokenClaims {
  sub: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  nickname?: string;
  picture?: string;
  iss: string;
  aud: string | string[];
  exp: number;
  nonce?: string;
}

const globalStore = globalThis as typeof globalThis & {
  __vercelAuth0JwksCache?: { domain: string; keys: JwkKey[]; fetchedAt: number };
};

export function getHeader(req: VercelReq, name: string): string | undefined {
  const val = req.headers?.[name.toLowerCase()];
  return Array.isArray(val) ? val[0] : val;
}

export function getQuery(req: VercelReq, name: string): string | undefined {
  const val = req.query?.[name];
  return Array.isArray(val) ? val[0] : val;
}

export function getAuth0Domain(): string {
  const raw = (process.env.AUTH0_DOMAIN || '').trim();
  if (!raw) return '';
  return raw.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
}

export function getAuth0ClientId(): string {
  return (process.env.AUTH0_CLIENT_ID || '').trim();
}

export function getAuth0ClientSecret(): string {
  return (process.env.AUTH0_CLIENT_SECRET || '').trim();
}

export function isAuth0Configured(): boolean {
  return Boolean(getAuth0Domain() && getAuth0ClientId() && getAuth0ClientSecret());
}

export function isAdminEmailAddress(email: string | undefined, emailVerified: boolean): boolean {
  if (!email || !emailVerified) return false;
  return ADMIN_EMAILS.includes(email.trim().toLowerCase());
}

export function getAllowedOrigin(req: VercelReq): string {
  const configuredAppUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (configuredAppUrl) {
    try {
      return new URL(configuredAppUrl).origin;
    } catch {
      // Fall through to strict Vercel allowlist
    }
  }

  const allowedHosts = new Set<string>(['epsonservice.co.ke']);
  for (const envHost of [process.env.VERCEL_PROJECT_PRODUCTION_URL, process.env.VERCEL_URL]) {
    if (envHost) {
      allowedHosts.add(envHost.replace(/^https?:\/\//i, '').split('/')[0].toLowerCase());
    }
  }

  const forwardedHost = (getHeader(req, 'x-forwarded-host') || getHeader(req, 'host') || '')
    .split(':')[0]
    .trim()
    .toLowerCase();

  if (forwardedHost && allowedHosts.has(forwardedHost)) {
    return `https://${forwardedHost}`;
  }

  return 'https://epsonservice.co.ke';
}

export function getRedirectUri(req: VercelReq): string {
  return `${getAllowedOrigin(req)}/auth/callback`;
}

export function isAllowedRequestOrigin(req: VercelReq): boolean {
  const originHeader = getHeader(req, 'origin');
  if (!originHeader) return false;
  try {
    return new URL(originHeader).origin === getAllowedOrigin(req);
  } catch {
    return false;
  }
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = part.slice(0, eqIndex).trim();
    const rawVal = part.slice(eqIndex + 1).trim();
    if (!key) continue;
    try {
      result[key] = decodeURIComponent(rawVal);
    } catch {
      result[key] = rawVal;
    }
  }
  return result;
}

export function appendSetCookie(res: VercelRes, cookie: string): void {
  res.setHeader('Set-Cookie', cookie);
}

export function setCookies(res: VercelRes, cookies: string[]): void {
  res.setHeader('Set-Cookie', cookies);
}

export function formatCookie(
  name: string,
  value: string,
  options: { path: string; maxAge: number }
): string {
  return [
    `${name}=${encodeURIComponent(value)}`,
    `Path=${options.path}`,
    `Max-Age=${options.maxAge}`,
    'HttpOnly',
    'Secure',
    'SameSite=None',
  ].join('; ');
}

function base64UrlEncode(buf: Buffer): string {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlDecode(segment: string): Buffer {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  return Buffer.from(normalized + '='.repeat(padLen), 'base64');
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

function getEncryptionKey(purpose: string): Buffer | null {
  const secret = (process.env.AUTH0_SESSION_SECRET || process.env.AUTH0_CLIENT_SECRET || '').trim();
  if (!secret) return null;
  return crypto.createHash('sha256').update(`epsonservice:${purpose}:${secret}`, 'utf8').digest();
}

function sealPayload(payload: object, purpose: string): string {
  const key = getEncryptionKey(purpose);
  if (!key) throw new Error('Auth0 server secret is missing');
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const plaintext = Buffer.from(JSON.stringify(payload), 'utf8');
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${base64UrlEncode(iv)}.${base64UrlEncode(tag)}.${base64UrlEncode(ciphertext)}`;
}

function unsealPayload<T>(token: string | undefined, purpose: string): T | null {
  if (!token) return null;
  const key = getEncryptionKey(purpose);
  if (!key) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const [ivB64, tagB64, dataB64] = parts;
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, base64UrlDecode(ivB64));
    decipher.setAuthTag(base64UrlDecode(tagB64));
    const plaintext = Buffer.concat([
      decipher.update(base64UrlDecode(dataB64)),
      decipher.final(),
    ]);
    return JSON.parse(plaintext.toString('utf8')) as T;
  } catch {
    return null;
  }
}

export function createSealedOAuthState(): {
  state: string;
  cookieValue: string;
  codeChallenge: string;
  oidcNonce: string;
} {
  const state = crypto.randomBytes(32).toString('hex');
  const codeVerifier = base64UrlEncode(crypto.randomBytes(32));
  const codeChallenge = base64UrlEncode(
    crypto.createHash('sha256').update(codeVerifier, 'ascii').digest()
  );
  const oidcNonce = base64UrlEncode(crypto.randomBytes(24));

  const payload: SealedStatePayload = {
    stateHash: sha256Hex(state),
    codeVerifier,
    oidcNonce,
    expiresAt: Date.now() + STATE_TTL_MS,
  };

  return {
    state,
    cookieValue: sealPayload(payload, 'oauth-state'),
    codeChallenge,
    oidcNonce,
  };
}

export function verifySealedOAuthState(
  incomingState: string | undefined,
  cookieValue: string | undefined
): { codeVerifier: string; oidcNonce: string } | null {
  if (!incomingState || !cookieValue) return null;
  const payload = unsealPayload<SealedStatePayload>(cookieValue, 'oauth-state');
  if (!payload || payload.expiresAt <= Date.now()) return null;

  const expectedBuf = Buffer.from(payload.stateHash, 'utf8');
  const actualBuf = Buffer.from(sha256Hex(incomingState), 'utf8');
  if (
    expectedBuf.length !== actualBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, actualBuf)
  ) {
    return null;
  }

  return { codeVerifier: payload.codeVerifier, oidcNonce: payload.oidcNonce };
}

export function createSessionCookieValue(user: Auth0UserProfile): string {
  const payload: SealedSessionPayload = {
    user,
    expiresAt: Date.now() + SESSION_TTL_MS,
  };
  return sealPayload(payload, 'oauth-session');
}

export function readSessionFromRequest(req: VercelReq): Auth0UserProfile | null {
  const cookies = parseCookies(getHeader(req, 'cookie'));
  const payload = unsealPayload<SealedSessionPayload>(
    cookies[SESSION_COOKIE_NAME],
    'oauth-session'
  );
  if (!payload || payload.expiresAt <= Date.now() || !payload.user?.email) {
    return null;
  }
  return payload.user;
}

export function createBridgeCookieValue(idToken: string): string | null {
  const payload: SealedBridgePayload = {
    idToken,
    expiresAt: Date.now() + SESSION_TTL_MS,
  };
  const sealed = sealPayload(payload, 'oauth-bridge');
  if (sealed.length > MAX_BRIDGE_COOKIE_LEN) return null;
  return sealed;
}

export function readBridgeTokenFromRequest(req: VercelReq): string | null {
  const cookies = parseCookies(getHeader(req, 'cookie'));
  const payload = unsealPayload<SealedBridgePayload>(
    cookies[BRIDGE_COOKIE_NAME],
    'oauth-bridge'
  );
  if (!payload || payload.expiresAt <= Date.now() || !payload.idToken) {
    return null;
  }
  return payload.idToken;
}

async function fetchAuth0Jwks(domain: string, forceRefresh = false): Promise<JwkKey[]> {
  const cached = globalStore.__vercelAuth0JwksCache;
  if (
    !forceRefresh &&
    cached &&
    cached.domain === domain &&
    Date.now() - cached.fetchedAt < JWKS_TTL_MS
  ) {
    return cached.keys;
  }

  const resp = await fetch(`https://${domain}/.well-known/jwks.json`);
  if (!resp.ok) {
    throw new Error(`Failed to fetch Auth0 JWKS (${resp.status})`);
  }
  const data = (await resp.json()) as { keys?: JwkKey[] };
  if (!Array.isArray(data.keys) || data.keys.length === 0) {
    throw new Error('Auth0 JWKS response contained no keys');
  }
  globalStore.__vercelAuth0JwksCache = {
    domain,
    keys: data.keys,
    fetchedAt: Date.now(),
  };
  return data.keys;
}

export async function verifyAuth0IdToken(
  idToken: string,
  expectedDomain: string,
  expectedClientId: string,
  expectedNonce: string
): Promise<VerifiedIdTokenClaims> {
  const parts = idToken.split('.');
  if (parts.length !== 3) throw new Error('Malformed Auth0 ID token');

  const [headerB64, payloadB64, signatureB64] = parts;
  const header = JSON.parse(base64UrlDecode(headerB64).toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported Auth0 ID token algorithm');
  }

  let keys = await fetchAuth0Jwks(expectedDomain, false);
  let jwk = keys.find((k) => k.kid === header.kid && k.kty === 'RSA');
  if (!jwk) {
    keys = await fetchAuth0Jwks(expectedDomain, true);
    jwk = keys.find((k) => k.kid === header.kid && k.kty === 'RSA');
  }
  if (!jwk) throw new Error('No matching Auth0 signing key found');

  const publicKey = crypto.createPublicKey({
    key: jwk as crypto.JsonWebKey,
    format: 'jwk',
  });
  const isValidSig = crypto.verify(
    'RSA-SHA256',
    Buffer.from(`${headerB64}.${payloadB64}`, 'ascii'),
    publicKey,
    base64UrlDecode(signatureB64)
  );
  if (!isValidSig) throw new Error('Auth0 ID token signature verification failed');

  const claims = JSON.parse(
    base64UrlDecode(payloadB64).toString('utf8')
  ) as VerifiedIdTokenClaims;

  if (claims.iss !== `https://${expectedDomain}/`) {
    throw new Error('Auth0 ID token issuer mismatch');
  }

  const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!audiences.includes(expectedClientId)) {
    throw new Error('Auth0 ID token audience mismatch');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (typeof claims.exp !== 'number' || claims.exp <= nowSec - 30) {
    throw new Error('Auth0 ID token expired');
  }

  if (!claims.nonce || claims.nonce !== expectedNonce) {
    throw new Error('Auth0 ID token nonce mismatch');
  }

  if (!claims.sub || typeof claims.sub !== 'string') {
    throw new Error('Auth0 ID token missing subject');
  }

  return claims;
}

export function renderOAuthCallbackHtml(success: boolean, errorMessage?: string): string {
  const payload = success
    ? { type: 'OAUTH_AUTH_SUCCESS' }
    : { type: 'OAUTH_AUTH_ERROR', error: errorMessage || 'Authentication failed' };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const statusText = success
    ? 'Sign-in successful. This window will close automatically.'
    : 'Sign-in could not be completed. You can close this window and try again.';

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Epson Service Sign-In</title>
  </head>
  <body style="font-family:system-ui,-apple-system,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;background:#F8FAFC;color:#0F172A;text-align:center;padding:24px;">
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(msg, window.location.origin);
          window.close();
        } else {
          window.location.href = '/';
        }
      })();
    </script>
    <p>${statusText}</p>
  </body>
</html>`;
}
