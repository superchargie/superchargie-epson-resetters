import {
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Timestamp,
} from 'firebase/firestore';
import { type User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType, syncCustomerProfile } from './firebase';
import {
  ANYDESK_RESET_PRICE_KSH,
  RESETTER_PRICE_KSH,
  type ResetterPackage,
  type ResetterSeries,
} from '../data/epsonResetters';
import { type CartItem, type CompletedOrder } from '../types/orders';
import { type PaystackLedgerTransaction } from './paystack';

export type OrderStatus = 'pending' | 'paid' | 'in_progress' | 'completed' | 'cancelled';
export type PaymentStatus = 'initialized' | 'success' | 'failed' | 'abandoned' | 'pending' | 'recovered';
export type FormSubmissionType =
  | 'hero_search'
  | 'catalog_search'
  | 'cart_paystack'
  | 'cart_whatsapp'
  | 'direct_paystack'
  | 'direct_whatsapp';

export interface FirestoreOrderItem {
  packageId: string;
  title: string;
  model: string;
  type: 'download' | 'remote';
  unitPriceKsh: number;
  quantity: number;
}

export interface FirestoreOrderRecord {
  orderId: string;
  ownerUid: string;
  customerName: string;
  phone: string;
  email: string;
  paymentMethod: 'paystack' | 'whatsapp';
  paymentRef: string;
  anydeskId?: string;
  itemsSummary: string;
  models: string[];
  items?: FirestoreOrderItem[];
  totalKsh: number;
  status: OrderStatus;
  whatsappForwarded: boolean;
  source?: string;
  recovered?: boolean;
  paidAt?: string;
  adminNotes?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface FirestorePaymentRecord {
  paymentId: string;
  orderId?: string;
  ownerUid: string;
  provider: 'paystack' | 'whatsapp';
  reference: string;
  status: PaymentStatus;
  amountKsh: number;
  currency: string;
  channel?: string;
  customerName: string;
  email: string;
  phone: string;
  itemsSummary: string;
  paidAt?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface FirestoreFormSubmissionRecord {
  submissionId: string;
  ownerUid: string;
  formType: FormSubmissionType;
  customerName?: string;
  phone?: string;
  email?: string;
  printerModel?: string;
  anydeskId?: string;
  serviceMode?: string;
  itemsSummary?: string;
  totalKsh?: number;
  reference?: string;
  status: string;
  pageUrl?: string;
  createdAt?: Timestamp | null;
}

export interface FirestoreActivityLogRecord {
  logId: string;
  sessionId: string;
  ownerUid: string;
  actorEmail?: string;
  action: string;
  details: string;
  model?: string;
  orderId?: string;
  reference?: string;
  path?: string;
  device?: string;
  createdAt?: Timestamp | null;
}

export interface FirestoreCustomerRecord {
  uid: string;
  displayName: string;
  email: string;
  phone?: string;
  lastOrderAt?: Timestamp | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ResetterFormInput {
  id: string;
  title: string;
  series: Exclude<ResetterSeries, 'all'>;
  seriesLabel: string;
  primaryModels: string[];
  allSupportedModels: string[];
  priceKsh: number;
  remoteResetKsh: number;
  osSupport: string;
  connection: string;
  fileSize: string;
  countersSupported: string[];
  notes: string;
  downloadUrl?: string;
  instructionsPdfUrl?: string;
  popular?: boolean;
}

const SESSION_KEY = 'epson_resetters_session_id_v1';

function sanitizeId(raw: string, maxLen = 80): string {
  const cleaned = raw
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, maxLen);
  return cleaned.length >= 2 ? cleaned : `id_${Date.now()}`;
}

function makeUniqueDocId(prefix: string, maxLen = 58): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return sanitizeId(`${prefix}_${Date.now()}_${rand}`, maxLen);
}

export function getSessionId(): string {
  try {
    const existing = window.sessionStorage.getItem(SESSION_KEY);
    if (existing && existing.length >= 6) return existing;
    const created = `SES_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    window.sessionStorage.setItem(SESSION_KEY, created);
    return created;
  } catch {
    return `SES_${Date.now().toString(36)}`;
  }
}

function getDeviceLabel(): string {
  try {
    const ua = navigator.userAgent || '';
    if (/Android/i.test(ua)) return 'Android';
    if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS';
    if (/Windows/i.test(ua)) return 'Windows';
    if (/Mac/i.test(ua)) return 'Mac';
    return 'Web';
  } catch {
    return 'Web';
  }
}

function normalizeEmail(raw: string | undefined | null, fallback: string): string {
  const trimmed = (raw || '').trim().toLowerCase();
  return trimmed.length >= 3 ? trimmed.slice(0, 120) : fallback;
}

function sanitizeStructuredItems(items: CartItem[]): FirestoreOrderItem[] {
  return items.slice(0, 20).map((it) => ({
    packageId: String(it.packageId || 'direct-order').slice(0, 80),
    title: String(it.title || `Epson ${it.model || 'Printer'} Adjustment Program`).slice(0, 140),
    model: String(it.model || 'L3210').trim().slice(0, 30),
    type: it.type === 'remote' ? 'remote' : 'download',
    unitPriceKsh: Math.max(50, Math.min(50000, Number(it.unitPriceKsh) || RESETTER_PRICE_KSH)),
    quantity: Math.max(1, Math.min(20, Math.floor(Number(it.quantity) || 1))),
  }));
}

export function firestoreOrderToCompletedOrder(
  rec: FirestoreOrderRecord,
  catalog: ResetterPackage[]
): CompletedOrder {
  const createdIso = rec.paidAt
    ? rec.paidAt
    : rec.createdAt && typeof rec.createdAt.toDate === 'function'
    ? rec.createdAt.toDate().toISOString()
    : new Date().toISOString();

  let items: CartItem[] = [];
  if (Array.isArray(rec.items) && rec.items.length > 0) {
    items = rec.items.map((it, idx) => {
      const matchedPkg =
        catalog.find((p) => p.id === it.packageId) ||
        catalog.find((p) =>
          p.allSupportedModels.some((m) => m.toUpperCase() === (it.model || '').toUpperCase())
        );
      return {
        key: `${it.packageId || matchedPkg?.id || 'direct'}:${it.model}:${it.type}:${idx}`,
        packageId: matchedPkg?.id || it.packageId || 'direct-order',
        title: it.title || matchedPkg?.title || `Epson ${it.model} Adjustment Program`,
        model: it.model || 'L3210',
        type: it.type === 'remote' ? 'remote' : 'download',
        unitPriceKsh:
          it.unitPriceKsh ||
          (it.type === 'remote' ? ANYDESK_RESET_PRICE_KSH : RESETTER_PRICE_KSH),
        quantity: it.quantity || 1,
        downloadUrl: matchedPkg?.downloadUrl,
        instructionsPdfUrl: matchedPkg?.instructionsPdfUrl,
      };
    });
  } else {
    const models = Array.isArray(rec.models) && rec.models.length > 0 ? rec.models : ['L3210'];
    const isRemote = /anydesk/i.test(rec.itemsSummary || '');
    items = models.map((model, idx) => {
      const matchedPkg = catalog.find((p) =>
        p.allSupportedModels.some((m) => m.toUpperCase() === model.toUpperCase())
      );
      return {
        key: `${matchedPkg?.id || 'direct'}:${model}:${isRemote ? 'remote' : 'download'}:${idx}`,
        packageId: matchedPkg?.id || 'direct-order',
        title: matchedPkg?.title || `Epson ${model} Adjustment Program`,
        model,
        type: isRemote ? 'remote' : 'download',
        unitPriceKsh: isRemote ? ANYDESK_RESET_PRICE_KSH : RESETTER_PRICE_KSH,
        quantity: 1,
        downloadUrl: matchedPkg?.downloadUrl,
        instructionsPdfUrl: matchedPkg?.instructionsPdfUrl,
      };
    });
  }

  return {
    orderId: rec.orderId,
    createdAt: createdIso,
    customerName: rec.customerName,
    phone: rec.phone,
    email: rec.email,
    mpesaRef: rec.paymentRef,
    anydeskId: rec.anydeskId,
    items,
    totalKsh: rec.totalKsh,
    status: rec.status,
    paymentMethod: rec.paymentMethod,
    source: rec.source,
  };
}

export async function saveOrderToFirestore(
  user: User | null,
  order: CompletedOrder,
  paymentMethod: 'paystack' | 'whatsapp',
  options?: {
    source?: string;
    recovered?: boolean;
    paidAt?: string;
  }
): Promise<void> {
  const safeOrderId = sanitizeId(order.orderId || `ORD-${Date.now()}`, 40);
  const path = `orders/${safeOrderId}`;
  const ownerUid = user?.uid || 'guest';

  const models = Array.from(
    new Set(order.items.map((i) => i.model.trim().slice(0, 30)).filter(Boolean))
  ).slice(0, 15);

  const itemsSummary = order.items
    .map(
      (i) =>
        `Epson ${i.model} (${i.type === 'remote' ? 'AnyDesk' : 'AdjProg'}) x${i.quantity}`
    )
    .join('; ')
    .slice(0, 500);

  const structuredItems = sanitizeStructuredItems(order.items);

  const customerName =
    (
      order.customerName ||
      user?.displayName ||
      (paymentMethod === 'whatsapp' ? 'WhatsApp Customer' : 'Online Customer')
    )
      .trim()
      .slice(0, 100) || 'Customer';

  const phone = (order.phone || 'N/A').trim().slice(0, 30) || 'N/A';
  const fallbackEmail = paymentMethod === 'whatsapp' ? 'whatsapp@order.local' : 'guest@order.local';
  const email = normalizeEmail(order.email || user?.email, fallbackEmail);

  const payload: Record<string, unknown> = {
    orderId: safeOrderId,
    ownerUid,
    customerName,
    phone,
    email,
    paymentMethod,
    paymentRef: (order.mpesaRef || safeOrderId).trim().slice(0, 80),
    itemsSummary: itemsSummary.length >= 3 ? itemsSummary : 'Epson Resetter Order',
    models: models.length > 0 ? models : ['L3210'],
    ...(structuredItems.length > 0 ? { items: structuredItems } : {}),
    totalKsh: Math.max(50, Math.min(500000, Number(order.totalKsh) || 300)),
    status: paymentMethod === 'paystack' ? 'paid' : 'pending',
    whatsappForwarded: paymentMethod === 'whatsapp',
    source: (
      options?.source ||
      (paymentMethod === 'whatsapp' ? 'whatsapp_checkout' : 'paystack_checkout')
    ).slice(0, 40),
    recovered: Boolean(options?.recovered),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (order.anydeskId && order.anydeskId.trim()) {
    payload.anydeskId = order.anydeskId.trim().slice(0, 40);
  }
  if (options?.paidAt && options.paidAt.trim()) {
    payload.paidAt = options.paidAt.trim().slice(0, 60);
  }

  try {
    await setDoc(doc(db, 'orders', safeOrderId), payload);
    if (user) {
      await syncCustomerProfile(user, order.phone);
      await updateDoc(doc(db, 'customers', user.uid), {
        lastOrderAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    console.warn('Firestore order save failed:', path, error);
  }
}

export async function recordPaymentToFirestore(
  user: User | null,
  params: {
    paymentId: string;
    orderId?: string;
    provider: 'paystack' | 'whatsapp';
    reference: string;
    status: PaymentStatus;
    amountKsh: number;
    currency?: string;
    channel?: string;
    customerName?: string;
    email?: string;
    phone?: string;
    itemsSummary: string;
    paidAt?: string;
  }
): Promise<void> {
  const safePaymentId = sanitizeId(params.paymentId, 80);
  const ownerUid = user?.uid || 'guest';

  const payload: Record<string, unknown> = {
    paymentId: safePaymentId,
    ownerUid,
    provider: params.provider,
    reference: (params.reference || safePaymentId).trim().slice(0, 80),
    status: params.status,
    amountKsh: Math.max(50, Math.min(500000, Number(params.amountKsh) || 300)),
    currency: (params.currency || 'KES').trim().slice(0, 10),
    customerName:
      (params.customerName || user?.displayName || 'Customer').trim().slice(0, 100) || 'Customer',
    email: normalizeEmail(params.email || user?.email, 'guest@order.local'),
    phone: (params.phone || 'N/A').trim().slice(0, 30) || 'N/A',
    itemsSummary: (params.itemsSummary || 'Epson Resetter Payment').trim().slice(0, 500),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (params.orderId && params.orderId.trim()) {
    payload.orderId = sanitizeId(params.orderId, 40);
  }
  if (params.channel && params.channel.trim()) {
    payload.channel = params.channel.trim().slice(0, 40);
  }
  if (params.paidAt && params.paidAt.trim()) {
    payload.paidAt = params.paidAt.trim().slice(0, 60);
  }

  try {
    await setDoc(doc(db, 'payments', safePaymentId), payload);
  } catch (error) {
    console.warn('Could not record payment to Firestore:', safePaymentId, error);
  }
}

export async function recordFormSubmission(
  user: User | null,
  params: {
    formType: FormSubmissionType;
    customerName?: string;
    phone?: string;
    email?: string;
    printerModel?: string;
    anydeskId?: string;
    serviceMode?: string;
    itemsSummary?: string;
    totalKsh?: number;
    reference?: string;
    status: string;
  }
): Promise<void> {
  const submissionId = makeUniqueDocId(`FRM_${params.formType}`, 60);
  const ownerUid = user?.uid || 'guest';

  const payload: Record<string, unknown> = {
    submissionId,
    ownerUid,
    formType: params.formType,
    status: params.status.trim().slice(0, 40) || 'submitted',
    pageUrl: typeof window !== 'undefined' ? window.location.pathname.slice(0, 300) : '/',
    createdAt: serverTimestamp(),
  };

  if (params.customerName?.trim()) payload.customerName = params.customerName.trim().slice(0, 100);
  if (params.phone?.trim()) payload.phone = params.phone.trim().slice(0, 30);
  if (params.email?.trim()) payload.email = params.email.trim().toLowerCase().slice(0, 120);
  if (params.printerModel?.trim()) payload.printerModel = params.printerModel.trim().slice(0, 80);
  if (params.anydeskId?.trim()) payload.anydeskId = params.anydeskId.trim().slice(0, 40);
  if (params.serviceMode?.trim()) payload.serviceMode = params.serviceMode.trim().slice(0, 30);
  if (params.itemsSummary?.trim()) payload.itemsSummary = params.itemsSummary.trim().slice(0, 500);
  if (typeof params.totalKsh === 'number' && !Number.isNaN(params.totalKsh)) {
    payload.totalKsh = Math.max(0, Math.min(500000, params.totalKsh));
  }
  if (params.reference?.trim()) payload.reference = params.reference.trim().slice(0, 80);

  try {
    await setDoc(doc(db, 'formSubmissions', submissionId), payload);
  } catch (error) {
    console.warn('Could not record form submission:', params.formType, error);
  }
}

export async function logUserActivity(
  user: User | null,
  params: {
    action: string;
    details: string;
    model?: string;
    orderId?: string;
    reference?: string;
  }
): Promise<void> {
  const logId = makeUniqueDocId('LOG', 60);
  const ownerUid = user?.uid || 'guest';

  const payload: Record<string, unknown> = {
    logId,
    sessionId: getSessionId().slice(0, 60),
    ownerUid,
    action: params.action.trim().slice(0, 60) || 'event',
    details: params.details.trim().slice(0, 400) || 'User interaction',
    path:
      typeof window !== 'undefined'
        ? `${window.location.pathname}${window.location.search}`.slice(0, 200)
        : '/',
    device: getDeviceLabel(),
    createdAt: serverTimestamp(),
  };

  if (user?.email) payload.actorEmail = user.email.toLowerCase().slice(0, 120);
  if (params.model?.trim()) payload.model = params.model.trim().slice(0, 40);
  if (params.orderId?.trim()) payload.orderId = params.orderId.trim().slice(0, 40);
  if (params.reference?.trim()) payload.reference = params.reference.trim().slice(0, 80);

  try {
    await setDoc(doc(db, 'activityLogs', logId), payload);
  } catch (error) {
    console.warn('Activity log skipped:', params.action, error);
  }
}

export async function adminRecoverPaystackOrder(
  tx: PaystackLedgerTransaction
): Promise<string> {
  const cleanRef = sanitizeId(tx.reference || `PS_${tx.id}`, 76);
  const orderId = sanitizeId(`REC_${cleanRef}`, 40);

  const models = Array.from(
    new Set(
      (tx.items || [])
        .map((i) => (i.model || '').trim().toUpperCase().slice(0, 30))
        .filter(Boolean)
    )
  ).slice(0, 15);

  const structuredItems: FirestoreOrderItem[] =
    tx.items && tx.items.length > 0
      ? tx.items.slice(0, 20).map((i) => ({
          packageId: String(i.packageId || 'direct-order').slice(0, 80),
          title: String(i.title || `Epson ${i.model || 'Printer'} Adjustment Program`).slice(0, 140),
          model: String(i.model || 'L3210').trim().toUpperCase().slice(0, 30),
          type: i.type === 'remote' ? 'remote' : 'download',
          unitPriceKsh: Math.max(
            50,
            Math.min(
              50000,
              Number(i.unitPriceKsh) ||
                (i.type === 'remote' ? ANYDESK_RESET_PRICE_KSH : RESETTER_PRICE_KSH)
            )
          ),
          quantity: Math.max(1, Math.min(20, Math.floor(Number(i.qty || i.quantity) || 1))),
        }))
      : [
          {
            packageId: 'direct-order',
            title: `Recovered Paystack Order (${tx.reference})`,
            model: models[0] || 'L3210',
            type: 'download',
            unitPriceKsh: Math.max(50, Math.min(50000, Number(tx.amountKsh) || RESETTER_PRICE_KSH)),
            quantity: 1,
          },
        ];

  const itemsSummary =
    tx.items && tx.items.length > 0
      ? tx.items
          .map(
            (i) =>
              `Epson ${i.model || 'Printer'} (${
                i.type === 'remote' ? 'AnyDesk' : 'AdjProg'
              }) x${i.qty || i.quantity || 1}`
          )
          .join('; ')
          .slice(0, 500)
      : `Recovered Paystack Payment (${tx.reference})`;

  const orderStatus: OrderStatus = tx.status === 'success' ? 'paid' : 'pending';
  const amountKsh = Math.max(50, Math.min(500000, Number(tx.amountKsh) || 300));
  const customerName = (tx.customerName || tx.email || 'Paystack Customer').trim().slice(0, 100);
  const phone = (tx.phone || 'N/A').trim().slice(0, 30) || 'N/A';
  const email = normalizeEmail(tx.email, 'recovered@paystack.local');

  const orderPayload: Record<string, unknown> = {
    orderId,
    ownerUid: 'paystack-recovered',
    customerName,
    phone,
    email,
    paymentMethod: 'paystack',
    paymentRef: tx.reference.slice(0, 80),
    itemsSummary,
    models: models.length > 0 ? models : ['EPSON'],
    items: structuredItems,
    totalKsh: amountKsh,
    status: orderStatus,
    whatsappForwarded: false,
    source: 'paystack_recovery',
    recovered: true,
    adminNotes: `Recovered from Paystack (${tx.channel || 'online'}) on ${new Date().toISOString().slice(0, 10)}`,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (tx.anydeskId && tx.anydeskId.trim()) {
    orderPayload.anydeskId = tx.anydeskId.trim().slice(0, 40);
  }
  if (tx.paidAt && tx.paidAt.trim()) {
    orderPayload.paidAt = tx.paidAt.trim().slice(0, 60);
  }

  const paymentPayload: Record<string, unknown> = {
    paymentId: cleanRef,
    orderId,
    ownerUid: 'paystack-recovered',
    provider: 'paystack',
    reference: tx.reference.slice(0, 80),
    status: tx.status === 'success' ? 'recovered' : (tx.status as PaymentStatus) || 'pending',
    amountKsh,
    currency: (tx.currency || 'KES').slice(0, 10),
    customerName,
    email,
    phone,
    itemsSummary,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (tx.channel && tx.channel.trim()) paymentPayload.channel = tx.channel.trim().slice(0, 40);
  if (tx.paidAt && tx.paidAt.trim()) paymentPayload.paidAt = tx.paidAt.trim().slice(0, 60);

  try {
    await setDoc(doc(db, 'orders', orderId), orderPayload);
    await setDoc(doc(db, 'payments', cleanRef), paymentPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `orders/${orderId}`);
  }

  return orderId;
}

export async function adminRecoverLocalOrders(
  localOrders: CompletedOrder[],
  existingOrderIds: Set<string>,
  existingPaymentRefs: Set<string>
): Promise<number> {
  let recoveredCount = 0;
  for (const ord of localOrders) {
    const safeId = sanitizeId(ord.orderId, 40);
    const ref = (ord.mpesaRef || safeId).trim();
    if (existingOrderIds.has(safeId) || (ref && existingPaymentRefs.has(ref.toLowerCase()))) {
      continue;
    }

    const isWhatsApp = ref.startsWith('WA-') || ref.startsWith('WA_');
    await saveOrderToFirestore(null, ord, isWhatsApp ? 'whatsapp' : 'paystack', {
      source: 'local_cache_recovery',
      recovered: true,
      paidAt: ord.createdAt,
    });
    await recordPaymentToFirestore(null, {
      paymentId: sanitizeId(ref || `LOC_${safeId}`, 80),
      orderId: safeId,
      provider: isWhatsApp ? 'whatsapp' : 'paystack',
      reference: ref || safeId,
      status: isWhatsApp ? 'pending' : 'recovered',
      amountKsh: ord.totalKsh,
      customerName: ord.customerName,
      email: ord.email,
      phone: ord.phone,
      itemsSummary: ord.items.map((i) => `Epson ${i.model} x${i.quantity}`).join('; '),
      paidAt: ord.createdAt,
    });
    recoveredCount += 1;
  }
  return recoveredCount;
}

export async function markOrderForwardedToWhatsApp(orderId: string): Promise<void> {
  const safeId = sanitizeId(orderId, 40);
  if (!safeId) return;
  const path = `orders/${safeId}`;
  try {
    await updateDoc(doc(db, 'orders', safeId), {
      whatsappForwarded: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Could not update whatsappForwarded in Firestore:', path, error);
  }
}

export async function adminUpdateOrder(
  orderId: string,
  updates: { status: OrderStatus; adminNotes?: string; whatsappForwarded?: boolean }
): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    const payload: Record<string, unknown> = {
      status: updates.status,
      updatedAt: serverTimestamp(),
    };
    if (updates.adminNotes !== undefined) {
      payload.adminNotes = updates.adminNotes.trim().slice(0, 400);
    }
    if (updates.whatsappForwarded !== undefined) {
      payload.whatsappForwarded = updates.whatsappForwarded;
    }
    await updateDoc(doc(db, 'orders', orderId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminDeleteOrder(orderId: string): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await deleteDoc(doc(db, 'orders', orderId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminSaveResetter(
  input: ResetterFormInput,
  isNew: boolean
): Promise<ResetterPackage> {
  const id = sanitizeId(input.id || input.title).toLowerCase();
  const path = `resetters/${id}`;

  const allModels = input.allSupportedModels
    .map((m) => m.trim().toUpperCase().slice(0, 30))
    .filter(Boolean)
    .slice(0, 30);

  const primaryModels = (input.primaryModels.length > 0 ? input.primaryModels : allModels.slice(0, 4))
    .map((m) => m.trim().toUpperCase().slice(0, 30))
    .filter(Boolean)
    .slice(0, 8);

  const counters = input.countersSupported
    .map((c) => c.trim().slice(0, 60))
    .filter(Boolean)
    .slice(0, 6);

  const cleanDownloadUrl = (input.downloadUrl ?? '').trim().slice(0, 500);
  const cleanPdfUrl = (input.instructionsPdfUrl ?? '').trim().slice(0, 500);

  const docPayload: Record<string, unknown> = {
    title: input.title.trim().slice(0, 140),
    series: input.series,
    seriesLabel: input.seriesLabel.trim().slice(0, 40),
    primaryModels: primaryModels.length > 0 ? primaryModels : ['L3210'],
    allSupportedModels: allModels.length > 0 ? allModels : ['L3210'],
    priceKsh: Math.max(50, Math.min(50000, Number(input.priceKsh) || 300)),
    remoteResetKsh: Math.max(50, Math.min(50000, Number(input.remoteResetKsh) || 500)),
    osSupport: input.osSupport.trim().slice(0, 60) || 'Windows 7 / 10 / 11',
    connection: input.connection.trim().slice(0, 40) || 'Direct USB 2.0',
    fileSize: input.fileSize.trim().slice(0, 30) || '3.8 MB (.zip)',
    countersSupported: counters.length > 0 ? counters : ['Main pad counter'],
    notes: input.notes.trim().slice(0, 500),
    downloadUrl: cleanDownloadUrl,
    instructionsPdfUrl: cleanPdfUrl,
    popular: Boolean(input.popular),
    updatedAt: serverTimestamp(),
  };

  try {
    if (isNew) {
      docPayload.createdAt = serverTimestamp();
      await setDoc(doc(db, 'resetters', id), docPayload);
    } else {
      await updateDoc(doc(db, 'resetters', id), docPayload);
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }

  return {
    id,
    title: docPayload.title as string,
    series: input.series,
    seriesLabel: docPayload.seriesLabel as string,
    primaryModels: docPayload.primaryModels as string[],
    allSupportedModels: docPayload.allSupportedModels as string[],
    priceKsh: docPayload.priceKsh as number,
    remoteResetKsh: docPayload.remoteResetKsh as number,
    osSupport: docPayload.osSupport as string,
    connection: docPayload.connection as string,
    fileSize: docPayload.fileSize as string,
    countersSupported: docPayload.countersSupported as string[],
    notes: docPayload.notes as string,
    downloadUrl: cleanDownloadUrl || undefined,
    instructionsPdfUrl: cleanPdfUrl || undefined,
    popular: Boolean(input.popular),
  };
}

export async function adminDeleteResetter(resetterId: string): Promise<void> {
  const path = `resetters/${resetterId}`;
  try {
    await deleteDoc(doc(db, 'resetters', resetterId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
