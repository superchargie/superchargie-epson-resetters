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

interface VercelReq {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
}

interface VercelRes {
  status: (code: number) => VercelRes;
  json: (body: unknown) => void;
}

export default async function handler(req: VercelReq, res: VercelRes) {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const secretKey = (process.env.PAYSTACK_SECRET_KEY || '').trim();
  if (!secretKey) {
    res.status(503).json({ verified: false, error: 'Paystack secret key is not configured.' });
    return;
  }

  const rawRef = req.query?.reference;
  const reference = Array.isArray(rawRef) ? rawRef[0] : rawRef;

  if (!reference || !/^[A-Za-z0-9_.-]{6,80}$/.test(reference)) {
    res.status(400).json({ verified: false, error: 'Invalid transaction reference.' });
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
    res.status(200).json({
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
}
