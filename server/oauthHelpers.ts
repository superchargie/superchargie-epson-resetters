import crypto from 'node:crypto';

const STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_PENDING_STATES = 1000;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const MAX_SESSIONS = 5000;
const JWKS_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

export const STATE_COOKIE_NAME = 'oauth_state_nonce';
export const SESSION_COOKIE_NAME = 'oauth_session';

export const ADMIN_EMAILS = ['martin.mbuco@gmail.com', 'izzlamartin@gmail.com'];

export interface Auth0UserProfile {
  uid: string;
  email: string;
  emailVerified: boolean;
  displayName: string;
  picture?: string;
  isAdmin: boolean;
}

export interface Auth0SessionEntry {
  user: Auth0UserProfile;
  idToken: string;
  accessToken: string;
  expiresAt: number;
}

interface PendingStateEntry {
  nonceHash: string;
  codeVerifier: string;
  oidcNonce: string;
  expiresAt: number;
}

interface JwkKey {
  kid?: string;
  kty?: string;
  use?: string;
  alg?: string;
  n?: string;
  e?: string;
}

interface JwksCacheEntry {
  domain: string;
  keys: JwkKey[];
  fetchedAt: number;
}

const globalStore = globalThis as typeof globalThis & {
  __auth0PendingStates?: Map<string, PendingStateEntry>;
  __auth0Sessions?: Map<string, Auth0SessionEntry>;
  __auth0JwksCache?: JwksCacheEntry;
};

const pendingStates = (globalStore.__auth0PendingStates ??= new Map());
const sessions = (globalStore.__auth0Sessions ??= new Map());

export function getAuth0Domain(): string {
  const raw = (process.env['AUTH0_DOMAIN'] || '').trim();
  if (!raw) return '';
  return raw.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
}

export function getAuth0ClientId(): string {
  return (process.env['AUTH0_CLIENT_ID'] || '').trim();
}

export function getAuth0ClientSecret(): string {
  return (process.env['AUTH0_CLIENT_SECRET'] || '').trim();
}

export function getAuth0Connection(): string {
  return (process.env['AUTH0_CONNECTION'] || '').trim();
}

export function isAuth0Configured(): boolean {
  return Boolean(getAuth0Domain() && getAuth0ClientId() && getAuth0ClientSecret());
}

export function getAppUrl(): string {
  const raw = (process.env['APP_URL'] || 'http://localhost:3000').trim();
  return raw.replace(/\/+$/, '');
}

export function getExpectedOrigin(): string {
  return new URL(getAppUrl()).origin;
}

export function isAllowedRequestOrigin(originHeader: string | undefined): boolean {
  if (!originHeader) return false;
  try {
    return new URL(originHeader).origin === getExpectedOrigin();
  } catch {
    return false;
  }
}

export function getRedirectUri(callbackPath = '/auth/callback'): string {
  return `${getAppUrl()}${callbackPath}`;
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

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

function base64UrlEncode(buf: Buffer): string {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlDecode(segment: string): Buffer {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  return Buffer.from(normalized + '='.repeat(padLen), 'base64');
}

export function createOAuthState(): {
  state: string;
  cookieNonce: string;
  codeChallenge: string;
  oidcNonce: string;
} {
  const now = Date.now();
  for (const [key, entry] of pendingStates.entries()) {
    if (entry.expiresAt <= now) pendingStates.delete(key);
  }
  while (pendingStates.size >= MAX_PENDING_STATES) {
    const oldestKey = pendingStates.keys().next().value;
    if (!oldestKey) break;
    pendingStates.delete(oldestKey);
  }

  const state = crypto.randomBytes(32).toString('hex');
  const cookieNonce = crypto.randomBytes(32).toString('hex');
  const codeVerifier = base64UrlEncode(crypto.randomBytes(32));
  const codeChallenge = base64UrlEncode(
    crypto.createHash('sha256').update(codeVerifier, 'ascii').digest()
  );
  const oidcNonce = base64UrlEncode(crypto.randomBytes(24));

  pendingStates.set(state, {
    nonceHash: sha256Hex(cookieNonce),
    codeVerifier,
    oidcNonce,
    expiresAt: now + STATE_TTL_MS,
  });

  return { state, cookieNonce, codeChallenge, oidcNonce };
}

export function consumeOAuthState(
  incomingState: string | undefined,
  cookieNonce: string | undefined
): { codeVerifier: string; oidcNonce: string } | null {
  if (!incomingState || !cookieNonce) return null;
  const entry = pendingStates.get(incomingState);
  if (!entry) return null;
  pendingStates.delete(incomingState); // Single-use
  if (entry.expiresAt <= Date.now()) return null;

  const expectedBuf = Buffer.from(entry.nonceHash, 'utf8');
  const actualBuf = Buffer.from(sha256Hex(cookieNonce), 'utf8');
  if (
    expectedBuf.length !== actualBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, actualBuf)
  ) {
    return null;
  }

  return { codeVerifier: entry.codeVerifier, oidcNonce: entry.oidcNonce };
}

async function fetchAuth0Jwks(domain: string, forceRefresh = false): Promise<JwkKey[]> {
  const cached = globalStore.__auth0JwksCache;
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
  globalStore.__auth0JwksCache = {
    domain,
    keys: data.keys,
    fetchedAt: Date.now(),
  };
  return data.keys;
}

export interface VerifiedIdTokenClaims {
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

export async function verifyAuth0IdToken(
  idToken: string,
  expectedDomain: string,
  expectedClientId: string,
  expectedNonce: string
): Promise<VerifiedIdTokenClaims> {
  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed Auth0 ID token');
  }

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
  if (!jwk) {
    throw new Error('No matching Auth0 signing key found');
  }

  const publicKey = crypto.createPublicKey({
    key: jwk as crypto.JsonWebKey,
    format: 'jwk',
  });
  const signingInput = Buffer.from(`${headerB64}.${payloadB64}`, 'ascii');
  const signature = base64UrlDecode(signatureB64);

  const isValidSig = crypto.verify('RSA-SHA256', signingInput, publicKey, signature);
  if (!isValidSig) {
    throw new Error('Auth0 ID token signature verification failed');
  }

  const claims = JSON.parse(
    base64UrlDecode(payloadB64).toString('utf8')
  ) as VerifiedIdTokenClaims;

  const expectedIss = `https://${expectedDomain}/`;
  if (claims.iss !== expectedIss) {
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

export function isAdminEmailAddress(email: string | undefined, emailVerified: boolean): boolean {
  if (!email || !emailVerified) return false;
  return ADMIN_EMAILS.includes(email.trim().toLowerCase());
}

export function saveAuth0Session(
  sessionId: string,
  user: Auth0UserProfile,
  idToken: string,
  accessToken: string
): void {
  const now = Date.now();
  for (const [key, entry] of sessions.entries()) {
    if (entry.expiresAt <= now) sessions.delete(key);
  }
  while (sessions.size >= MAX_SESSIONS) {
    const oldestKey = sessions.keys().next().value;
    if (!oldestKey) break;
    sessions.delete(oldestKey);
  }
  sessions.set(sessionId, {
    user,
    idToken,
    accessToken,
    expiresAt: now + SESSION_TTL_MS,
  });
}

export function getAuth0Session(sessionId: string | undefined): Auth0SessionEntry | null {
  if (!sessionId) return null;
  const entry = sessions.get(sessionId);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    sessions.delete(sessionId);
    return null;
  }
  return entry;
}

export function deleteAuth0Session(sessionId: string | undefined): void {
  if (sessionId) sessions.delete(sessionId);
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
