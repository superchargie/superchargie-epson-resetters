import { type CartItem } from '../types/orders';

export const SUPPORT_WHATSAPP_LOCAL = '0707 637 143';
export const SUPPORT_WHATSAPP_INTL = '254707637143';

const PENDING_PAYSTACK_KEY = 'epson_resetters_pending_paystack_v1';

declare global {
  interface Window {
    PaystackPop?: {
      setup: (options: {
        key: string;
        email: string;
        amount: number;
        currency?: string;
        ref?: string;
        metadata?: Record<string, unknown>;
        callback: (response: { reference: string }) => void;
        onClose: () => void;
      }) => {
        openIframe: () => void;
      };
    };
  }
}

export interface PaystackConfig {
  configured: boolean;
  publicKey: string;
}

export interface PaystackInitResult {
  reference: string;
  authorizationUrl: string;
  accessCode: string;
  amountKsh: number;
  publicKey?: string;
}

export interface PaystackMetadataItem {
  packageId?: string;
  title?: string;
  model?: string;
  type?: 'download' | 'remote';
  qty?: number;
  quantity?: number;
  unitPriceKsh?: number;
}

export interface PaystackVerifyResult {
  verified: boolean;
  status?: string;
  reference?: string;
  amountKsh?: number;
  currency?: string;
  channel?: string;
  paidAt?: string;
  email?: string;
  customerName?: string;
  phone?: string;
  anydeskId?: string;
  items?: PaystackMetadataItem[];
  error?: string;
}

export interface PaystackLedgerTransaction {
  id: number;
  reference: string;
  status: string;
  amountKsh: number;
  currency: string;
  channel: string;
  paidAt: string;
  createdAt: string;
  email: string;
  customerName: string;
  phone: string;
  anydeskId: string;
  items: PaystackMetadataItem[];
}

export interface PendingPaystackSnapshot {
  reference: string;
  customerName: string;
  phone: string;
  email: string;
  anydeskId?: string;
  items: CartItem[];
  totalKsh: number;
  source: 'cart_checkout' | 'direct_form';
  createdAt: string;
}

export function savePendingPaystackSnapshot(snapshot: PendingPaystackSnapshot): void {
  try {
    window.localStorage.setItem(PENDING_PAYSTACK_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage issues
  }
}

export function loadPendingPaystackSnapshot(): PendingPaystackSnapshot | null {
  try {
    const raw = window.localStorage.getItem(PENDING_PAYSTACK_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as PendingPaystackSnapshot;
  } catch {
    return null;
  }
}

export function clearPendingPaystackSnapshot(): void {
  try {
    window.localStorage.removeItem(PENDING_PAYSTACK_KEY);
  } catch {
    // Ignore storage issues
  }
}

export async function fetchPaystackConfig(): Promise<PaystackConfig> {
  try {
    const res = await fetch('/api/paystack/config');
    if (!res.ok) return { configured: false, publicKey: '' };
    return (await res.json()) as PaystackConfig;
  } catch {
    return { configured: false, publicKey: '' };
  }
}

export async function initializePaystackPayment(payload: {
  email: string;
  customerName: string;
  phone: string;
  anydeskId?: string;
  items: CartItem[];
}): Promise<PaystackInitResult> {
  const res = await fetch('/api/paystack/initialize', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: payload.email,
      customerName: payload.customerName,
      phone: payload.phone,
      anydeskId: payload.anydeskId,
      items: payload.items.map((item) => ({
        packageId: item.packageId,
        title: item.title,
        model: item.model,
        type: item.type,
        quantity: item.quantity,
      })),
    }),
  });

  const data = (await res.json()) as PaystackInitResult & { error?: string };
  if (!res.ok || data.error) {
    throw new Error(data.error || 'Could not start Paystack payment.');
  }
  return data;
}

export async function verifyPaystackPayment(reference: string): Promise<PaystackVerifyResult> {
  const res = await fetch(`/api/paystack/verify/${encodeURIComponent(reference)}`);
  const data = (await res.json()) as PaystackVerifyResult;
  if (!res.ok) {
    return { verified: false, error: data.error || 'Payment verification failed.' };
  }
  return data;
}

export async function fetchPaystackTransactions(
  idToken?: string | null,
  perPage = 100
): Promise<PaystackLedgerTransaction[]> {
  const headers: Record<string, string> = {};
  if (idToken) {
    headers['Authorization'] = `Bearer ${idToken}`;
  }
  const res = await fetch(`/api/paystack/transactions?perPage=${perPage}`, {
    credentials: 'include',
    headers,
  });
  const data = (await res.json()) as {
    transactions?: PaystackLedgerTransaction[];
    error?: string;
  };
  if (!res.ok || !Array.isArray(data.transactions)) {
    throw new Error(data.error || 'Could not load Paystack transactions.');
  }
  return data.transactions;
}

export function buildWhatsAppChatUrl(message: string): string {
  return `https://wa.me/${SUPPORT_WHATSAPP_INTL}?text=${encodeURIComponent(message)}`;
}

export function buildWhatsAppOrderMessage(params: {
  orderId?: string;
  customerName?: string;
  phone?: string;
  anydeskId?: string;
  items: CartItem[];
  totalKsh: number;
}): string {
  const itemLines = params.items.map(
    (item) =>
      `- Epson ${item.model} (${
        item.type === 'remote' ? 'AnyDesk Remote Reset' : 'AdjProg Resetter'
      }) x${item.quantity} — KSh ${item.unitPriceKsh * item.quantity}`
  );

  return [
    params.orderId
      ? `Hello, I would like to place an Epson Resetter order (${params.orderId}):`
      : 'Hello, I would like to place an Epson Resetter order:',
    ...itemLines,
    `Total: KSh ${params.totalKsh}`,
    params.customerName ? `Name: ${params.customerName}` : null,
    params.phone ? `Phone: ${params.phone}` : null,
    params.anydeskId ? `AnyDesk ID: ${params.anydeskId}` : null,
  ]
    .filter(Boolean)
    .join('\n');
}
