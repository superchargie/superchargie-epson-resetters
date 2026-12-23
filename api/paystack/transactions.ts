import fs from 'fs';
import path from 'path';
import {
  isAdminEmailAddress,
  readSessionFromRequest,
} from '../auth/_lib';

const ADMIN_EMAILS = ['martin.mbuco@gmail.com', 'izzlamartin@gmail.com'];

interface VercelReq {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
  query?: Record<string, string | string[] | undefined>;
}

interface VercelRes {
  setHeader: (name: string, value: string | string[]) => void;
  status: (code: number) => VercelRes;
  json: (body: unknown) => void;
  send: (body: string) => void;
}

interface FirebaseLookupUser {
  localId?: string;
  email?: string;
  emailVerified?: boolean;
}

interface PaystackTransactionItem {
  id: number;
  reference: string;
  status: string;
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
    items?: Array<{
      packageId?: string;
      title?: string;
      model?: string;
      type?: 'download' | 'remote';
      qty?: number;
      quantity?: number;
      unitPriceKsh?: number;
    }>;
  };
}

function getFirebaseApiKey(): string {
  if (process.env.FIREBASE_WEB_API_KEY) {
    return process.env.FIREBASE_WEB_API_KEY.trim();
  }
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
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
  const data = (await res.json()) as { users?: FirebaseLookupUser[] };
  const user = data.users?.[0];
  if (!user?.email || !user.emailVerified) return null;
  if (!ADMIN_EMAILS.includes(user.email.toLowerCase())) return null;
  return user.email.toLowerCase();
}

export default async function handler(req: VercelReq, res: VercelRes) {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  // 1. Primary: verified Auth0 HttpOnly session cookie
  const auth0User = readSessionFromRequest(req);
  let adminEmail: string | null =
    auth0User && isAdminEmailAddress(auth0User.email, auth0User.emailVerified)
      ? auth0User.email.toLowerCase()
      : null;

  // 2. Compatibility fallback: verified Firebase Bearer ID token
  if (!adminEmail) {
    const rawAuth = req.headers?.authorization;
    const authHeader = Array.isArray(rawAuth) ? rawAuth[0] : rawAuth;
    adminEmail = await verifyAdminBearerToken(authHeader);
  }

  if (!adminEmail) {
    res.status(403).json({ error: 'Admin Auth0 authentication required to fetch Paystack ledger.' });
    return;
  }

  const secretKey = (process.env.PAYSTACK_SECRET_KEY || '').trim();
  if (!secretKey) {
    res.status(503).json({ error: 'Paystack secret key is not configured.' });
    return;
  }

  const rawPerPage = Array.isArray(req.query?.perPage) ? req.query?.perPage[0] : req.query?.perPage;
  const perPage = Math.max(10, Math.min(100, Number(rawPerPage) || 100));

  try {
    const rawItems: PaystackTransactionItem[] = [];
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
        data?: PaystackTransactionItem[];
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

    // Only list transactions whose references were created by this portal (EPS-*)
    const ownTransactions = rawItems.filter(
      (tx) => typeof tx.reference === 'string' && /^EPS-\d+/i.test(tx.reference.trim())
    );

    const transactions = ownTransactions.map((tx) => {
      const meta = tx.metadata || {};
      const cust = tx.customer || {};
      const fallbackName = [cust.first_name, cust.last_name].filter(Boolean).join(' ').trim();
      return {
        id: tx.id,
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

    res.status(200).json({ transactions });
  } catch {
    res.status(502).json({ error: 'Failed to reach Paystack transaction API.' });
  }
}
