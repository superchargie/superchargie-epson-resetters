import crypto from 'node:crypto';
import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { RESETTER_CATALOG } from './src/data/epsonResetters.ts';
import { resolveRouteSeo } from './src/lib/seoMetadata.ts';
import { injectSeoIntoHtml } from './src/lib/htmlPrerender.ts';
import {
  buildSitemapXml,
  fetchLiveFirestoreExtraModels,
} from './src/lib/sitemapGenerator.ts';
import {
  ADMIN_EMAILS,
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  deleteAuth0Session,
  getAuth0ClientId,
  getAuth0ClientSecret,
  getAuth0Connection,
  getAuth0Domain,
  getAuth0Session,
  getRedirectUri,
  isAdminEmailAddress,
  isAllowedRequestOrigin,
  isAuth0Configured,
  parseCookies,
  renderOAuthCallbackHtml,
  saveAuth0Session,
  verifyAuth0IdToken,
} from './server/oauthHelpers.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const RESETTER_PRICE_KSH = 300;
const ANYDESK_RESET_PRICE_KSH = 500;

const BASE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/',
};

const STATE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/auth/callback',
};

interface IncomingOrderItem {
  packageId?: string;
  title: string;
  model: string;
  type: 'download' | 'remote';
  quantity: number;
}

interface PaystackInitializeResponse {
  status: boolean;
  message: string;
  data?: {
    authorization_url: string;
    access_code: string;
    reference: string;
  };
}

interface PaystackMetadataItem {
  packageId?: string;
  title?: string;
  model?: string;
  type?: 'download' | 'remote';
  qty?: number;
  quantity?: number;
  unitPriceKsh?: number;
}

interface PaystackVerifyResponse {
  status: boolean;
  message: string;
  data?: {
    id?: number;
    status: string;
    reference: string;
    amount: number;
    currency: string;
    channel?: string;
    paid_at?: string;
    created_at?: string;
    customer?: {
      email?: string;
      first_name?: string;
      last_name?: string;
      phone?: string;
    };
    metadata?: {
      customer_name?: string;
      phone?: string;
      anydesk_id?: string;
      items?: PaystackMetadataItem[];
    };
  };
}

function readFirebaseProjectInfo(): { projectId?: string; firestoreDatabaseId?: string } {
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) return {};
    return JSON.parse(fs.readFileSync(configPath, 'utf8')) as {
      projectId?: string;
      firestoreDatabaseId?: string;
    };
  } catch {
    return {};
  }
}

function getFirebaseApiKey(): string {
  if (process.env.FIREBASE_WEB_API_KEY) {
    return process.env.FIREBASE_WEB_API_KEY.trim();
  }
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    const raw = fs.readFileSync(configPath, 'utf8');
    const parsed = JSON.parse(raw) as { apiKey?: string };
    return (parsed.apiKey || '').trim();
  } catch {
    return '';
  }
}

async function verifyAdminBearerToken(authHeader: string | undefined): Promise<string | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const idToken = authHeader.slice(7).trim();
  if (!idToken) return null;

  const apiKey = getFirebaseApiKey();
  if (!apiKey) return null;

  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    }
  );
  if (!res.ok) return null;
  const data = (await res.json()) as {
    users?: Array<{ email?: string; emailVerified?: boolean }>;
  };
  const user = data.users?.[0];
  if (!user?.email || !user.emailVerified) return null;
  if (!ADMIN_EMAILS.includes(user.email.toLowerCase())) return null;
  return user.email.toLowerCase();
}

function getRequestAuth0Session(req: express.Request) {
  const cookies = parseCookies(req.headers.cookie);
  return getAuth0Session(cookies[SESSION_COOKIE_NAME]);
}

async function verifyAdminRequest(req: express.Request): Promise<string | null> {
  // 1. Primary: verified Auth0 HttpOnly session cookie
  const auth0Session = getRequestAuth0Session(req);
  if (
    auth0Session?.user.emailVerified &&
    isAdminEmailAddress(auth0Session.user.email, auth0Session.user.emailVerified)
  ) {
    return auth0Session.user.email.toLowerCase();
  }

  // 2. Compatibility fallback: verified Firebase Bearer ID token (e.g., bridged OIDC token)
  return verifyAdminBearerToken(req.headers.authorization);
}

async function fetchPortalPaystackTransactions(secretKey: string, perPage = 100, maxPages = 3) {
  const rawItems: NonNullable<PaystackVerifyResponse['data']>[] = [];
  for (let page = 1; page <= maxPages; page += 1) {
    const response = await fetch(
      `https://api.paystack.co/transaction?perPage=${perPage}&page=${page}`,
      {
        headers: {
          Authorization: `Bearer ${secretKey}`,
        },
      }
    );
    const payload = (await response.json()) as {
      status: boolean;
      message: string;
      data?: NonNullable<PaystackVerifyResponse['data']>[];
    };

    if (!response.ok || !payload.status || !Array.isArray(payload.data)) {
      if (page === 1) {
        throw new Error(payload.message || 'Could not fetch Paystack transaction ledger.');
      }
      break;
    }

    rawItems.push(...payload.data);
    if (payload.data.length < perPage) break;
  }

  return rawItems.filter(
    (tx) => typeof tx.reference === 'string' && /^EPS-\d+/i.test(tx.reference.trim())
  );
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  // CRITICAL: Reverse proxy terminates TLS and forwards X-Forwarded-Proto: https.
  app.set('trust proxy', 1);
  app.use(express.json());

  // 301 domain migration redirect from legacy host to primary domain epsonservice.co.ke
  app.use((req, res, next) => {
    const rawHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(':')[0].toLowerCase();
    if (
      (rawHost === 'resetepson.mwashcyber.co.ke' || rawHost === 'www.epsonservice.co.ke') &&
      !req.path.startsWith('/api/paystack') &&
      !req.path.startsWith('/api/auth') &&
      !req.path.startsWith('/auth/callback')
    ) {
      res.redirect(301, `https://epsonservice.co.ke${req.originalUrl}`);
      return;
    }
    next();
  });

  // --- Auth0 OAuth 2.0 + OIDC Authorization Code (PKCE) Routes ---
  app.get('/api/auth/url', (_req, res) => {
    const domain = getAuth0Domain();
    const clientId = getAuth0ClientId();
    if (!domain || !clientId || !getAuth0ClientSecret()) {
      res.status(503).json({
        error:
          'Auth0 is not configured yet. Add AUTH0_DOMAIN, AUTH0_CLIENT_ID, and AUTH0_CLIENT_SECRET in Settings > Secrets.',
      });
      return;
    }

    const { state, cookieNonce, codeChallenge, oidcNonce } = createOAuthState();
    res.cookie(STATE_COOKIE_NAME, cookieNonce, {
      ...STATE_COOKIE_OPTIONS,
      maxAge: 10 * 60 * 1000,
    });

    const connection = getAuth0Connection();
    const params = new URLSearchParams({
      response_type: 'code',
      client_id: clientId,
      redirect_uri: getRedirectUri('/auth/callback'),
      scope: 'openid profile email',
      state,
      nonce: oidcNonce,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
      prompt: 'login',
      ...(connection ? { connection } : {}),
    });

    res.json({ url: `https://${domain}/authorize?${params.toString()}` });
  });

  app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
    const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
    const errorDesc =
      typeof req.query['error_description'] === 'string'
        ? req.query['error_description']
        : undefined;
    const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
    const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
    const cookies = parseCookies(req.headers.cookie);
    const stateNonce = cookies[STATE_COOKIE_NAME];

    res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_OPTIONS);

    const stateEntry = consumeOAuthState(state, stateNonce);
    if (error || !code || !stateEntry) {
      res
        .status(400)
        .type('html')
        .send(renderOAuthCallbackHtml(false, errorDesc || error || 'Invalid or expired sign-in state'));
      return;
    }

    const domain = getAuth0Domain();
    const clientId = getAuth0ClientId();
    const clientSecret = getAuth0ClientSecret();
    if (!domain || !clientId || !clientSecret) {
      res
        .status(500)
        .type('html')
        .send(renderOAuthCallbackHtml(false, 'Auth0 server configuration is incomplete.'));
      return;
    }

    try {
      const tokenResp = await fetch(`https://${domain}/oauth/token`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          client_id: clientId,
          client_secret: clientSecret,
          code,
          code_verifier: stateEntry.codeVerifier,
          redirect_uri: getRedirectUri('/auth/callback'),
        }),
      });

      const tokenData = (await tokenResp.json()) as {
        access_token?: string;
        id_token?: string;
        error?: string;
        error_description?: string;
      };

      if (!tokenResp.ok || !tokenData.id_token || !tokenData.access_token) {
        throw new Error(tokenData.error_description || tokenData.error || 'Token exchange failed');
      }

      // Cryptographically verify ID token signature (RS256 via JWKS), issuer, audience, expiry & nonce
      const claims = await verifyAuth0IdToken(
        tokenData.id_token,
        domain,
        clientId,
        stateEntry.oidcNonce
      );

      let email = (claims.email || '').trim().toLowerCase();
      let emailVerified = Boolean(claims.email_verified);
      let displayName = (claims.name || claims.nickname || '').trim();
      let picture = claims.picture;

      // Fallback to /userinfo if email was omitted from ID token claims
      if (!email) {
        const userInfoResp = await fetch(`https://${domain}/userinfo`, {
          headers: { Authorization: `Bearer ${tokenData.access_token}` },
        });
        if (userInfoResp.ok) {
          const info = (await userInfoResp.json()) as {
            email?: string;
            email_verified?: boolean;
            name?: string;
            nickname?: string;
            picture?: string;
          };
          email = (info.email || '').trim().toLowerCase();
          emailVerified = Boolean(info.email_verified);
          if (!displayName) displayName = (info.name || info.nickname || '').trim();
          if (!picture) picture = info.picture;
        }
      }

      if (!email) {
        throw new Error('Auth0 did not return an email address for this account.');
      }

      const userProfile = {
        uid: claims.sub,
        email,
        emailVerified,
        displayName: displayName || email.split('@')[0] || 'Customer',
        picture,
        isAdmin: isAdminEmailAddress(email, emailVerified),
      };

      const sessionId = crypto.randomBytes(32).toString('hex');
      saveAuth0Session(sessionId, userProfile, tokenData.id_token, tokenData.access_token);

      res.cookie(SESSION_COOKIE_NAME, sessionId, {
        ...BASE_COOKIE_OPTIONS,
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });
      res.type('html').send(renderOAuthCallbackHtml(true));
    } catch (err) {
      console.error('Auth0 callback error:', err instanceof Error ? err.message : err);
      // Avoid 502/503/504: reverse proxy intercepts them with warmup.html.
      res
        .status(500)
        .type('html')
        .send(renderOAuthCallbackHtml(false, 'Could not complete Auth0 sign-in.'));
    }
  });

  app.get('/api/auth/status', (req, res) => {
    const session = getRequestAuth0Session(req);
    if (!session) {
      res.json({
        authenticated: false,
        configured: isAuth0Configured(),
        user: null,
      });
      return;
    }

    res.json({
      authenticated: true,
      configured: isAuth0Configured(),
      user: session.user,
    });
  });

  // Strict origin-checked bridge returning the current session's Auth0 OIDC tokens
  // solely so the client can link Firebase Auth `oidc.auth0` when enabled in Firebase Console.
  app.post('/api/auth/firebase-bridge', (req, res) => {
    if (!isAllowedRequestOrigin(req.headers.origin)) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }
    const session = getRequestAuth0Session(req);
    if (!session) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    res.json({
      providerId: 'oidc.auth0',
      idToken: session.idToken,
      accessToken: session.accessToken,
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    if (!isAllowedRequestOrigin(req.headers.origin)) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }
    const cookies = parseCookies(req.headers.cookie);
    deleteAuth0Session(cookies[SESSION_COOKIE_NAME]);
    res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
    res.json({ ok: true });
  });

  // Returns verified Paystack EPS-* purchases belonging STRICTLY to the signed-in verified Auth0 email
  app.get('/api/orders/mine', async (req, res) => {
    const session = getRequestAuth0Session(req);
    if (!session || !session.user.emailVerified || !session.user.email) {
      res.status(401).json({ error: 'Verified Auth0 sign-in required.' });
      return;
    }

    const secretKey = (process.env.PAYSTACK_SECRET_KEY || '').trim();
    if (!secretKey) {
      res.json({ orders: [] });
      return;
    }

    const targetEmail = session.user.email.trim().toLowerCase();
    try {
      const ownTransactions = await fetchPortalPaystackTransactions(secretKey, 100, 3);
      const matched = ownTransactions
        .filter((tx) => {
          const txEmail = (tx.customer?.email || '').trim().toLowerCase();
          return tx.status === 'success' && txEmail === targetEmail;
        })
        .map((tx) => {
          const meta = tx.metadata || {};
          const cust = tx.customer || {};
          const fallbackName = [cust.first_name, cust.last_name].filter(Boolean).join(' ').trim();
          const cleanRef = String(tx.reference || '').replace(/[^a-zA-Z0-9_-]+/g, '_');
          return {
            orderId: `PS_${cleanRef}`.slice(0, 40),
            reference: tx.reference,
            amountKsh: Math.round((tx.amount || 0) / 100),
            currency: tx.currency || 'KES',
            channel: tx.channel || 'paystack',
            paidAt: tx.paid_at || tx.created_at || new Date().toISOString(),
            customerName: meta.customer_name || fallbackName || session.user.displayName || 'Customer',
            phone: meta.phone || cust.phone || 'N/A',
            email: targetEmail,
            anydeskId: meta.anydesk_id || '',
            items: Array.isArray(meta.items) ? meta.items : [],
          };
        });

      res.json({ orders: matched });
    } catch {
      res.json({ orders: [] });
    }
  });

  // Public Paystack config endpoint (never exposes secret key)
  app.get('/api/paystack/config', (_req, res) => {
    const publicKey = (
      process.env.PAYSTACK_PUBLIC_KEY ||
      process.env.VITE_PAYSTACK_PUBLIC_KEY ||
      ''
    ).trim();
    const hasSecretKey = Boolean((process.env.PAYSTACK_SECRET_KEY || '').trim());
    res.json({
      configured: Boolean(publicKey && hasSecretKey),
      hasPublicKey: Boolean(publicKey),
      hasSecretKey,
      publicKey,
    });
  });

  // Initialize a real Paystack KES transaction server-side
  app.post('/api/paystack/initialize', async (req, res) => {
    const secretKey = (process.env.PAYSTACK_SECRET_KEY || '').trim();
    const publicKey = (
      process.env.PAYSTACK_PUBLIC_KEY ||
      process.env.VITE_PAYSTACK_PUBLIC_KEY ||
      ''
    ).trim();

    if (!secretKey) {
      res.status(503).json({
        error:
          'Paystack secret key is not configured on the server yet. Add PAYSTACK_SECRET_KEY and PAYSTACK_PUBLIC_KEY in Secrets, or order via WhatsApp.',
      });
      return;
    }

    const { email, customerName, phone, anydeskId, items } = req.body as {
      email?: string;
      customerName?: string;
      phone?: string;
      anydeskId?: string;
      items?: IncomingOrderItem[];
    };

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'A valid email address is required for Paystack checkout.' });
      return;
    }

    if (!Array.isArray(items) || items.length === 0) {
      res.status(400).json({ error: 'At least one order item is required.' });
      return;
    }

    // Recompute authoritative total on the server (KSh 300 resetter / KSh 500 AnyDesk)
    let totalKsh = 0;
    const normalizedItems = items.map((item) => {
      const qty = Math.max(1, Math.min(20, Math.floor(Number(item.quantity) || 1)));
      const unitPrice = item.type === 'remote' ? ANYDESK_RESET_PRICE_KSH : RESETTER_PRICE_KSH;
      totalKsh += unitPrice * qty;
      return {
        packageId: String(item.packageId || 'direct-order').slice(0, 60),
        title: String(item.title || `Epson ${item.model} Resetter`).slice(0, 120),
        model: String(item.model || 'L3210').slice(0, 30),
        type: item.type === 'remote' ? ('remote' as const) : ('download' as const),
        qty,
        unitPriceKsh: unitPrice,
      };
    });

    const reference = `EPS-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const appUrl = process.env.APP_URL || '';

    try {
      const response = await fetch('https://api.paystack.co/transaction/initialize', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${secretKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: email.trim(),
          amount: totalKsh * 100, // Paystack KES amount in cents
          currency: 'KES',
          reference,
          channels: ['mobile_money', 'card', 'bank', 'apple_pay'],
          ...(appUrl
            ? { callback_url: `${appUrl.replace(/\/$/, '')}/?paystack_ref=${reference}` }
            : {}),
          metadata: {
            customer_name: (customerName || '').trim().slice(0, 100),
            phone: (phone || '').trim().slice(0, 30),
            anydesk_id: (anydeskId || '').trim().slice(0, 40),
            items: normalizedItems,
          },
        }),
      });

      const payload = (await response.json()) as PaystackInitializeResponse;
      if (!response.ok || !payload.status || !payload.data) {
        res.status(400).json({
          error: payload.message || 'Paystack could not initialize the transaction.',
        });
        return;
      }

      res.json({
        reference: payload.data.reference,
        authorizationUrl: payload.data.authorization_url,
        accessCode: payload.data.access_code,
        amountKsh: totalKsh,
        publicKey,
      });
    } catch {
      res.status(502).json({
        error: 'Unable to reach Paystack right now. Please try again or order via WhatsApp.',
      });
    }
  });

  // Verify a Paystack transaction server-side
  app.get('/api/paystack/verify/:reference', async (req, res) => {
    const secretKey = (process.env.PAYSTACK_SECRET_KEY || '').trim();
    if (!secretKey) {
      res.status(503).json({ error: 'Paystack secret key is not configured on the server.' });
      return;
    }

    const { reference } = req.params;
    if (!reference || !/^[A-Za-z0-9_.-]{6,80}$/.test(reference)) {
      res.status(400).json({ error: 'Invalid transaction reference.' });
      return;
    }

    try {
      const response = await fetch(
        `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
        {
          headers: {
            Authorization: `Bearer ${secretKey}`,
          },
        }
      );

      const payload = (await response.json()) as PaystackVerifyResponse;
      if (!response.ok || !payload.status || !payload.data) {
        res.status(400).json({
          verified: false,
          error: payload.message || 'Transaction verification failed.',
        });
        return;
      }

      const d = payload.data;
      const meta = d.metadata || {};
      const cust = d.customer || {};
      const fallbackName = [cust.first_name, cust.last_name].filter(Boolean).join(' ').trim();

      const verified = d.status === 'success';
      res.json({
        verified,
        status: d.status,
        reference: d.reference,
        amountKsh: Math.round((d.amount || 0) / 100),
        currency: d.currency || 'KES',
        channel: d.channel || 'paystack',
        paidAt: d.paid_at || d.created_at || new Date().toISOString(),
        email: cust.email || '',
        customerName: meta.customer_name || fallbackName || '',
        phone: meta.phone || cust.phone || '',
        anydeskId: meta.anydesk_id || '',
        items: Array.isArray(meta.items) ? meta.items : [],
      });
    } catch {
      res.status(502).json({
        verified: false,
        error: 'Could not verify payment with Paystack.',
      });
    }
  });

  // Admin-authenticated endpoint to fetch Paystack transaction ledger for recovering unrecorded orders
  app.get('/api/paystack/transactions', async (req, res) => {
    const adminEmail = await verifyAdminRequest(req);
    if (!adminEmail) {
      res.status(403).json({ error: 'Admin Auth0 authentication required to fetch Paystack ledger.' });
      return;
    }

    const secretKey = (process.env.PAYSTACK_SECRET_KEY || '').trim();
    if (!secretKey) {
      res.status(503).json({ error: 'Paystack secret key is not configured on the server.' });
      return;
    }

    const perPage = Math.max(10, Math.min(100, Number(req.query.perPage) || 100));

    try {
      const ownTransactions = await fetchPortalPaystackTransactions(secretKey, perPage, 3);

      const transactions = ownTransactions.map((tx) => {
        const meta = tx.metadata || {};
        const cust = tx.customer || {};
        const fallbackName = [cust.first_name, cust.last_name].filter(Boolean).join(' ').trim();
        return {
          id: tx.id ?? 0,
          reference: tx.reference,
          status: tx.status,
          amountKsh: Math.round((tx.amount || 0) / 100),
          currency: tx.currency || 'KES',
          channel: tx.channel || 'paystack',
          paidAt: tx.paid_at || tx.created_at || new Date().toISOString(),
          createdAt: tx.created_at || new Date().toISOString(),
          email: cust.email || 'customer@example.com',
          customerName:
            meta.customer_name || fallbackName || cust.email?.split('@')[0] || 'Paystack Customer',
          phone: meta.phone || cust.phone || 'N/A',
          anydeskId: meta.anydesk_id || '',
          items: Array.isArray(meta.items) ? meta.items : [],
        };
      });

      res.json({ transactions });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Failed to reach Paystack transaction API.',
      });
    }
  });

  // Dynamic XML Sitemap route
  app.get('/sitemap.xml', async (_req, res) => {
    const fbConfig = readFirebaseProjectInfo();
    const extraModels = await fetchLiveFirestoreExtraModels(fbConfig);
    const xml = buildSitemapXml(extraModels);
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.status(200).send(xml);
  });

  // Mount Vite middleware in development or serve prerendered dist/ in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);

    app.use('*', async (req, res, next) => {
      const reqPath = req.originalUrl.split('?')[0];
      if (
        req.method !== 'GET' ||
        reqPath.startsWith('/api/') ||
        reqPath.startsWith('/@') ||
        reqPath.startsWith('/node_modules/') ||
        /\.[a-z0-9]{1,8}$/i.test(reqPath)
      ) {
        return next();
      }

      try {
        if (
          reqPath !== '/' &&
          !reqPath.endsWith('/') &&
          !/\.[a-z0-9]{1,8}$/i.test(reqPath)
        ) {
          const parsedUrl = new URL(req.originalUrl, 'http://localhost');
          const resolvedCheck = resolveRouteSeo(`${reqPath}/`, parsedUrl.search, RESETTER_CATALOG);
          if (resolvedCheck.statusCode === 200) {
            res.redirect(301, `${reqPath}/${parsedUrl.search}`);
            return;
          }
        }
        const indexHtml = fs.readFileSync(path.resolve(__dirname, 'index.html'), 'utf8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, indexHtml);
        const parsedUrl = new URL(req.originalUrl, 'http://localhost');
        const resolved = resolveRouteSeo(parsedUrl.pathname, parsedUrl.search, RESETTER_CATALOG);
        const finalHtml = injectSeoIntoHtml(transformed, resolved);
        res
          .status(resolved.statusCode)
          .set({
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'no-cache, must-revalidate',
          })
          .end(finalHtml);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    const baseTemplateHtml = fs.existsSync(path.join(distPath, 'index.html'))
      ? fs.readFileSync(path.join(distPath, 'index.html'), 'utf8')
      : '';

    app.use(express.static(distPath, { index: false }));

    app.get('*', (req, res) => {
      const parsedUrl = new URL(req.originalUrl, 'http://localhost');
      if (
        parsedUrl.pathname !== '/' &&
        !parsedUrl.pathname.endsWith('/') &&
        !/\.[a-z0-9]{1,8}$/i.test(parsedUrl.pathname)
      ) {
        const resolvedCheck = resolveRouteSeo(
          `${parsedUrl.pathname}/`,
          parsedUrl.search,
          RESETTER_CATALOG
        );
        if (resolvedCheck.statusCode === 200) {
          res.redirect(301, `${parsedUrl.pathname}/${parsedUrl.search}`);
          return;
        }
      }
      const resolved = resolveRouteSeo(parsedUrl.pathname, parsedUrl.search, RESETTER_CATALOG);
      if (!baseTemplateHtml) {
        res.status(404).send('Build output not found.');
        return;
      }
      const html = injectSeoIntoHtml(baseTemplateHtml, resolved);
      res
        .status(resolved.statusCode)
        .set({
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-cache, must-revalidate',
        })
        .send(html);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
