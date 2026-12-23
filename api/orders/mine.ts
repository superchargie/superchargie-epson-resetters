import {
  type VercelReq,
  type VercelRes,
  readSessionFromRequest,
} from '../auth/_lib';

interface PaystackTransactionItem {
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

export default async function handler(req: VercelReq, res: VercelRes) {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const user = readSessionFromRequest(req);
  if (!user || !user.emailVerified || !user.email) {
    res.status(401).json({ error: 'Verified Auth0 sign-in required.' });
    return;
  }

  const secretKey = (process.env.PAYSTACK_SECRET_KEY || '').trim();
  if (!secretKey) {
    res.status(200).json({ orders: [] });
    return;
  }

  const targetEmail = user.email.trim().toLowerCase();
  try {
    const rawItems: PaystackTransactionItem[] = [];
    for (let page = 1; page <= 3; page += 1) {
      const response = await fetch(
        `https://api.paystack.co/transaction?perPage=100&page=${page}`,
        {
          headers: {
            Authorization: `Bearer ${secretKey}`,
          },
        }
      );
      const payload = (await response.json()) as {
        status: boolean;
        data?: PaystackTransactionItem[];
      };
      if (!response.ok || !payload.status || !Array.isArray(payload.data)) {
        break;
      }
      rawItems.push(...payload.data);
      if (payload.data.length < 100) break;
    }

    const matched = rawItems
      .filter((tx) => {
        if (typeof tx.reference !== 'string' || !/^EPS-\d+/i.test(tx.reference.trim())) {
          return false;
        }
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
          customerName: meta.customer_name || fallbackName || user.displayName || 'Customer',
          phone: meta.phone || cust.phone || 'N/A',
          email: targetEmail,
          anydeskId: meta.anydesk_id || '',
          items: Array.isArray(meta.items) ? meta.items : [],
        };
      });

    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ orders: matched });
  } catch {
    res.status(200).json({ orders: [] });
  }
}
