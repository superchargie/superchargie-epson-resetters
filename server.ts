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

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const RESETTER_PRICE_KSH = 300;
const ANYDESK_RESET_PRICE_KSH = 500;
const ADMIN_EMAILS = ['martin.mbuco@gmail.com', 'izzlamartin@gmail.com'];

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

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json());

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
    const adminEmail = await verifyAdminBearerToken(req.headers.authorization);
    if (!adminEmail) {
      res.status(403).json({ error: 'Admin Google authentication required to fetch Paystack ledger.' });
      return;
    }

    const secretKey = (process.env.PAYSTACK_SECRET_KEY || '').trim();
    if (!secretKey) {
      res.status(503).json({ error: 'Paystack secret key is not configured on the server.' });
      return;
    }

    const perPage = Math.max(10, Math.min(100, Number(req.query.perPage) || 100));

    try {
      const rawItems: NonNullable<PaystackVerifyResponse['data']>[] = [];
      for (let page = 1; page <= 3; page += 1) {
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
            res.status(400).json({
              error: payload.message || 'Could not fetch Paystack transaction ledger.',
            });
            return;
          }
          break;
        }

        rawItems.push(...payload.data);
        if (payload.data.length < perPage) break;
      }

      const ownTransactions = rawItems.filter(
        (tx) => typeof tx.reference === 'string' && /^EPS-\d+/i.test(tx.reference.trim())
      );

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
    } catch {
      res.status(502).json({ error: 'Failed to reach Paystack transaction API.' });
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
        res.status(resolved.statusCode).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(finalHtml);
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
      res.status(resolved.statusCode).set({ 'Content-Type': 'text/html; charset=utf-8' }).send(html);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
