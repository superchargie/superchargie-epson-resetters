import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { collection, limit, onSnapshot, orderBy, query, type Timestamp } from 'firebase/firestore';
import {
  Activity,
  AlertCircle,
  Check,
  CreditCard,
  FileSpreadsheet,
  FileText,
  Link2,
  Loader2,
  MessageCircle,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { auth, db } from '../lib/firebase';
import {
  adminDeleteOrder,
  adminDeleteResetter,
  adminRecoverLocalOrders,
  adminRecoverPaystackOrder,
  adminSaveResetter,
  adminUpdateOrder,
  type FirestoreActivityLogRecord,
  type FirestoreCustomerRecord,
  type FirestoreFormSubmissionRecord,
  type FirestoreOrderRecord,
  type FirestorePaymentRecord,
  type OrderStatus,
} from '../lib/firestoreStore';
import {
  ANYDESK_RESET_PRICE_KSH,
  RESETTER_CATALOG,
  RESETTER_PRICE_KSH,
  type ResetterPackage,
  type ResetterSeries,
} from '../data/epsonResetters';
import { fetchPaystackTransactions, type PaystackLedgerTransaction } from '../lib/paystack';
import { loadOrders } from '../types/orders';

interface AdminDashboardModalProps {
  isOpen: boolean;
  adminEmail: string;
  allResetters: ResetterPackage[];
  firestoreResetterIds: Set<string>;
  onClose: () => void;
}

type AdminTab = 'orders' | 'payments' | 'forms' | 'activity' | 'customers' | 'resetters';

const STATUS_OPTIONS: { value: OrderStatus; label: string }[] = [
  { value: 'pending', label: 'Pending' },
  { value: 'paid', label: 'Paid' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
];

const BUILT_IN_IDS = new Set(RESETTER_CATALOG.map((pkg) => pkg.id));

function formatTimestamp(ts?: Timestamp | string | null): string {
  if (!ts) return 'Just now';
  if (typeof ts === 'string') {
    const d = new Date(ts);
    return Number.isNaN(d.getTime()) ? ts : d.toLocaleString();
  }
  if (typeof ts.toDate === 'function') {
    return ts.toDate().toLocaleString();
  }
  return '—';
}

export function AdminDashboardModal({
  isOpen,
  adminEmail,
  allResetters,
  firestoreResetterIds,
  onClose,
}: AdminDashboardModalProps) {
  const [tab, setTab] = useState<AdminTab>('orders');
  const [orders, setOrders] = useState<FirestoreOrderRecord[]>([]);
  const [payments, setPayments] = useState<FirestorePaymentRecord[]>([]);
  const [formSubmissions, setFormSubmissions] = useState<FirestoreFormSubmissionRecord[]>([]);
  const [activityLogs, setActivityLogs] = useState<FirestoreActivityLogRecord[]>([]);
  const [customers, setCustomers] = useState<FirestoreCustomerRecord[]>([]);
  const [savingOrderId, setSavingOrderId] = useState<string | null>(null);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  // Paystack & local cache recovery state
  const [paystackLedger, setPaystackLedger] = useState<PaystackLedgerTransaction[]>([]);
  const [scanningPaystack, setScanningPaystack] = useState(false);
  const [recoveringRef, setRecoveringRef] = useState<string | null>(null);
  const [recoveryError, setRecoveryError] = useState<string | null>(null);
  const [recoverySuccess, setRecoverySuccess] = useState<string | null>(null);
  const [customerSearch, setCustomerSearch] = useState('');

  // Add / Edit Resetter Form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [catalogSearch, setCatalogSearch] = useState('');
  const [title, setTitle] = useState('');
  const [series, setSeries] = useState<Exclude<ResetterSeries, 'all'>>('ecotank-l');
  const [seriesLabel, setSeriesLabel] = useState('EcoTank');
  const [modelsInput, setModelsInput] = useState('');
  const [priceKsh, setPriceKsh] = useState(String(RESETTER_PRICE_KSH));
  const [remoteResetKsh, setRemoteResetKsh] = useState(String(ANYDESK_RESET_PRICE_KSH));
  const [osSupport, setOsSupport] = useState('Windows 7 / 10 / 11');
  const [fileSize, setFileSize] = useState('3.8 MB (.zip)');
  const [downloadUrl, setDownloadUrl] = useState('');
  const [instructionsPdfUrl, setInstructionsPdfUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [popular, setPopular] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [savingResetter, setSavingResetter] = useState(false);

  const isFirebaseBridged = Boolean(auth.currentUser?.emailVerified);

  useEffect(() => {
    if (!isOpen || !isFirebaseBridged) return;

    const ordersQuery = query(collection(db, 'orders'), orderBy('createdAt', 'desc'));
    const unsubOrders = onSnapshot(
      ordersQuery,
      (snap) => {
        setOrders(snap.docs.map((d) => d.data() as FirestoreOrderRecord));
      },
      (err) => console.warn('Admin orders listener warning:', err.message)
    );

    const paymentsQuery = query(collection(db, 'payments'), orderBy('createdAt', 'desc'));
    const unsubPayments = onSnapshot(
      paymentsQuery,
      (snap) => {
        setPayments(snap.docs.map((d) => d.data() as FirestorePaymentRecord));
      },
      (err) => console.warn('Admin payments listener warning:', err.message)
    );

    const formsQuery = query(collection(db, 'formSubmissions'), orderBy('createdAt', 'desc'));
    const unsubForms = onSnapshot(
      formsQuery,
      (snap) => {
        setFormSubmissions(snap.docs.map((d) => d.data() as FirestoreFormSubmissionRecord));
      },
      (err) => console.warn('Admin formSubmissions listener warning:', err.message)
    );

    const activityQuery = query(
      collection(db, 'activityLogs'),
      orderBy('createdAt', 'desc'),
      limit(200)
    );
    const unsubActivity = onSnapshot(
      activityQuery,
      (snap) => {
        setActivityLogs(snap.docs.map((d) => d.data() as FirestoreActivityLogRecord));
      },
      (err) => console.warn('Admin activityLogs listener warning:', err.message)
    );

    const customersQuery = query(collection(db, 'customers'), orderBy('createdAt', 'desc'));
    const unsubCustomers = onSnapshot(
      customersQuery,
      (snap) => {
        setCustomers(snap.docs.map((d) => d.data() as FirestoreCustomerRecord));
      },
      (err) => console.warn('Admin customers listener warning:', err.message)
    );

    return () => {
      unsubOrders();
      unsubPayments();
      unsubForms();
      unsubActivity();
      unsubCustomers();
    };
  }, [isOpen, isFirebaseBridged]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const recordedOrderRefs = useMemo(() => {
    const refs = new Set<string>();
    for (const o of orders) {
      if (o.paymentRef) refs.add(o.paymentRef.trim().toLowerCase());
      if (o.orderId) refs.add(o.orderId.trim().toLowerCase());
    }
    return refs;
  }, [orders]);

  const unrecordedPaystackTxs = useMemo(
    () =>
      paystackLedger.filter(
        (tx) => tx.reference && !recordedOrderRefs.has(tx.reference.trim().toLowerCase())
      ),
    [paystackLedger, recordedOrderRefs]
  );

  const unrecordedPaidPaystackTxs = useMemo(
    () => unrecordedPaystackTxs.filter((tx) => tx.status === 'success'),
    [unrecordedPaystackTxs]
  );

  const unrecordedLocalCount = useMemo(() => {
    if (!isOpen) return 0;
    const localList = loadOrders();
    return localList.filter((ord) => {
      const idMatch = recordedOrderRefs.has(ord.orderId.trim().toLowerCase());
      const refMatch = ord.mpesaRef && recordedOrderRefs.has(ord.mpesaRef.trim().toLowerCase());
      return !idMatch && !refMatch;
    }).length;
  }, [isOpen, recordedOrderRefs]);

  const filteredAdminCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    if (!q) return allResetters;
    return allResetters.filter(
      (pkg) =>
        pkg.title.toLowerCase().includes(q) ||
        pkg.seriesLabel.toLowerCase().includes(q) ||
        pkg.allSupportedModels.some((m) => m.toLowerCase().includes(q))
    );
  }, [allResetters, catalogSearch]);

  const unifiedCustomers = useMemo(() => {
    const PLACEHOLDER_EMAILS = new Set([
      'guest@order.local',
      'whatsapp@order.local',
      'recovered@paystack.local',
    ]);

    const toMillis = (ts?: Timestamp | string | null): number => {
      if (!ts) return 0;
      if (typeof ts === 'string') {
        const ms = new Date(ts).getTime();
        return Number.isNaN(ms) ? 0 : ms;
      }
      if (typeof ts.toDate === 'function') return ts.toDate().getTime();
      return 0;
    };

    const normalizePhoneDigits = (p?: string | null): string => {
      const digits = (p || '').replace(/\D/g, '');
      if (digits.startsWith('254') && digits.length === 12) return `0${digits.slice(3)}`;
      return digits;
    };

    type CustomerSummary = {
      key: string;
      name: string;
      email: string;
      phone: string;
      accountType: 'Verified Account' | 'Guest Buyer' | 'Paystack Recovered' | 'Form Lead';
      orderIds: Set<string>;
      paidOrderIds: Set<string>;
      totalSpentKsh: number;
      models: Set<string>;
      lastActivityMs: number;
      lastActivityRaw?: Timestamp | string | null;
    };

    const map = new Map<string, CustomerSummary>();
    const emailToKey = new Map<string, string>();
    const phoneToKey = new Map<string, string>();

    const resolveKey = (uid?: string | null, rawEmail?: string | null, rawPhone?: string | null) => {
      const cleanUid = uid && uid !== 'guest' && uid !== 'recovered' ? uid : '';
      const cleanEmail = (rawEmail || '').trim().toLowerCase();
      const validEmail = cleanEmail && !PLACEHOLDER_EMAILS.has(cleanEmail) ? cleanEmail : '';
      const cleanPhone = normalizePhoneDigits(rawPhone);
      const validPhone = cleanPhone.length >= 9 ? cleanPhone : '';

      if (cleanUid && map.has(`uid:${cleanUid}`)) return `uid:${cleanUid}`;
      if (validEmail && emailToKey.has(validEmail)) return emailToKey.get(validEmail)!;
      if (validPhone && phoneToKey.has(validPhone)) return phoneToKey.get(validPhone)!;

      if (cleanUid) return `uid:${cleanUid}`;
      if (validEmail) return `email:${validEmail}`;
      if (validPhone) return `phone:${validPhone}`;
      return '';
    };

    const upsert = (
      uid: string | null | undefined,
      rawName: string | null | undefined,
      rawEmail: string | null | undefined,
      rawPhone: string | null | undefined,
      accountType: CustomerSummary['accountType'],
      activityTs?: Timestamp | string | null
    ): CustomerSummary | null => {
      const key = resolveKey(uid, rawEmail, rawPhone);
      if (!key) return null;

      const cleanEmail = (rawEmail || '').trim().toLowerCase();
      const validEmail = cleanEmail && !PLACEHOLDER_EMAILS.has(cleanEmail) ? cleanEmail : '';
      const cleanPhone = (rawPhone || '').trim();
      const validPhoneDigits = normalizePhoneDigits(cleanPhone);

      let entry = map.get(key);
      if (!entry) {
        entry = {
          key,
          name: (rawName || '').trim() || validEmail || cleanPhone || 'Guest Customer',
          email: validEmail,
          phone: cleanPhone && cleanPhone !== 'N/A' ? cleanPhone : '',
          accountType,
          orderIds: new Set<string>(),
          paidOrderIds: new Set<string>(),
          totalSpentKsh: 0,
          models: new Set<string>(),
          lastActivityMs: 0,
          lastActivityRaw: activityTs,
        };
        map.set(key, entry);
      } else {
        if (
          rawName &&
          rawName.trim() &&
          (entry.name === 'Guest Customer' ||
            entry.name === 'Online Customer' ||
            entry.name === 'Paystack Customer' ||
            entry.name === entry.email)
        ) {
          entry.name = rawName.trim();
        }
        if (!entry.email && validEmail) entry.email = validEmail;
        if ((!entry.phone || entry.phone === 'N/A') && cleanPhone && cleanPhone !== 'N/A') {
          entry.phone = cleanPhone;
        }
        if (accountType === 'Verified Account') entry.accountType = 'Verified Account';
        else if (accountType === 'Guest Buyer' && entry.accountType === 'Form Lead') {
          entry.accountType = 'Guest Buyer';
        }
      }

      if (validEmail && !emailToKey.has(validEmail)) emailToKey.set(validEmail, key);
      if (validPhoneDigits.length >= 9 && !phoneToKey.has(validPhoneDigits)) {
        phoneToKey.set(validPhoneDigits, key);
      }

      const ms = toMillis(activityTs);
      if (ms >= entry.lastActivityMs) {
        entry.lastActivityMs = ms;
        entry.lastActivityRaw = activityTs;
      }

      return entry;
    };

    // 1. Registered verified accounts (Auth0 & legacy Google)
    for (const c of customers) {
      upsert(
        c.uid,
        c.displayName,
        c.email,
        c.phone,
        'Verified Account',
        c.lastOrderAt || c.updatedAt || c.createdAt
      );
    }

    // 2. All recorded orders (Verified, Guest, WhatsApp, Recovered)
    for (const o of orders) {
      const type: CustomerSummary['accountType'] =
        o.ownerUid && o.ownerUid !== 'guest' && o.ownerUid !== 'recovered'
          ? 'Verified Account'
          : o.recovered
          ? 'Paystack Recovered'
          : 'Guest Buyer';
      const entry = upsert(o.ownerUid, o.customerName, o.email, o.phone, type, o.paidAt || o.createdAt);
      if (!entry) continue;

      if (!entry.orderIds.has(o.orderId)) {
        entry.orderIds.add(o.orderId);
        const isPaid = o.status === 'paid' || o.status === 'in_progress' || o.status === 'completed';
        if (isPaid) {
          entry.paidOrderIds.add(o.orderId);
          entry.totalSpentKsh += Number(o.totalKsh) || 0;
        }
      }
      if (Array.isArray(o.items) && o.items.length > 0) {
        for (const item of o.items) {
          if (item.model) entry.models.add(item.model);
        }
      } else if (o.itemsSummary) {
        entry.models.add(o.itemsSummary);
      }
    }

    // 3. Payment attempts & Paystack receipts
    for (const p of payments) {
      const type: CustomerSummary['accountType'] =
        p.ownerUid && p.ownerUid !== 'guest' && p.ownerUid !== 'recovered'
          ? 'Verified Account'
          : p.status === 'recovered'
          ? 'Paystack Recovered'
          : 'Guest Buyer';
      const entry = upsert(p.ownerUid, p.customerName, p.email, p.phone, type, p.paidAt || p.createdAt);
      if (entry && p.itemsSummary && entry.models.size === 0) {
        entry.models.add(p.itemsSummary);
      }
    }

    // 4. Form submissions with contact details
    for (const f of formSubmissions) {
      if (!f.customerName && !f.email && !f.phone) continue;
      const type: CustomerSummary['accountType'] =
        f.ownerUid && f.ownerUid !== 'guest' && f.ownerUid !== 'recovered'
          ? 'Verified Account'
          : 'Form Lead';
      const entry = upsert(f.ownerUid, f.customerName, f.email, f.phone, type, f.createdAt);
      if (entry && f.printerModel) entry.models.add(f.printerModel);
    }

    return Array.from(map.values())
      .map((item) => ({
        key: item.key,
        name: item.name,
        email: item.email,
        phone: item.phone,
        accountType: item.accountType,
        orderCount: item.orderIds.size,
        paidOrderCount: item.paidOrderIds.size,
        totalSpentKsh: item.totalSpentKsh,
        models: Array.from(item.models),
        lastActivityMs: item.lastActivityMs,
        lastActivityRaw: item.lastActivityRaw,
      }))
      .sort((a, b) => b.lastActivityMs - a.lastActivityMs || b.totalSpentKsh - a.totalSpentKsh);
  }, [customers, orders, payments, formSubmissions]);

  const filteredUnifiedCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return unifiedCustomers;
    return unifiedCustomers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.models.some((m) => m.toLowerCase().includes(q))
    );
  }, [unifiedCustomers, customerSearch]);

  if (!isOpen) return null;

  const totalRevenueKsh = orders
    .filter((o) => o.status === 'paid' || o.status === 'completed' || o.status === 'in_progress')
    .reduce((sum, o) => sum + (o.totalKsh || 0), 0);

  const handleScanPaystack = async (switchToPaymentsTab = false) => {
    setRecoveryError(null);
    setRecoverySuccess(null);
    if (switchToPaymentsTab) setTab('payments');

    setScanningPaystack(true);
    try {
      const token = auth.currentUser ? await auth.currentUser.getIdToken().catch(() => null) : null;
      const rawTxs = await fetchPaystackTransactions(token, 100);
      const txs = rawTxs.filter((tx) => /^EPS-\d+/i.test(tx.reference.trim()));
      setPaystackLedger(txs);
      const missingPaid = txs.filter(
        (tx) => tx.status === 'success' && !recordedOrderRefs.has(tx.reference.trim().toLowerCase())
      ).length;
      setRecoverySuccess(
        missingPaid > 0
          ? `Found ${missingPaid} unrecorded paid EPS-* Paystack order${missingPaid === 1 ? '' : 's'} out of ${txs.length} portal transactions.`
          : `Scanned ${txs.length} EPS-* Paystack transactions from this portal. All paid orders are already recorded.`
      );
    } catch (err) {
      setRecoveryError(
        err instanceof Error ? err.message : 'Could not fetch Paystack transaction history.'
      );
    } finally {
      setScanningPaystack(false);
    }
  };

  const handleRecoverSinglePaystack = async (tx: PaystackLedgerTransaction) => {
    setRecoveryError(null);
    setRecoverySuccess(null);
    setRecoveringRef(tx.reference);
    try {
      const orderId = await adminRecoverPaystackOrder(tx);
      setRecoverySuccess(`Recovered Paystack transaction ${tx.reference} as order ${orderId}.`);
    } catch (err) {
      setRecoveryError(
        err instanceof Error ? err.message : `Failed to recover ${tx.reference}.`
      );
    } finally {
      setRecoveringRef(null);
    }
  };

  const handleRecoverAllPaidPaystack = async () => {
    if (unrecordedPaidPaystackTxs.length === 0) return;
    setRecoveryError(null);
    setRecoverySuccess(null);
    setRecoveringRef('__ALL__');
    try {
      let count = 0;
      for (const tx of unrecordedPaidPaystackTxs) {
        await adminRecoverPaystackOrder(tx);
        count += 1;
      }
      setRecoverySuccess(`Recovered ${count} unrecorded paid Paystack order(s) into Firestore.`);
    } catch (err) {
      setRecoveryError(
        err instanceof Error ? err.message : 'Failed while recovering unrecorded Paystack orders.'
      );
    } finally {
      setRecoveringRef(null);
    }
  };

  const handleRecoverLocalCache = async () => {
    setRecoveryError(null);
    setRecoverySuccess(null);
    setRecoveringRef('__LOCAL__');
    try {
      const existingIds = new Set(orders.map((o) => o.orderId));
      const count = await adminRecoverLocalOrders(loadOrders(), existingIds, recordedOrderRefs);
      setRecoverySuccess(
        count > 0
          ? `Recovered ${count} cached browser order(s) into Firestore.`
          : 'No unrecorded orders remaining in this browser cache.'
      );
    } catch (err) {
      setRecoveryError(
        err instanceof Error ? err.message : 'Could not recover browser cached orders.'
      );
    } finally {
      setRecoveringRef(null);
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setSeries('ecotank-l');
    setSeriesLabel('EcoTank');
    setModelsInput('');
    setPriceKsh(String(RESETTER_PRICE_KSH));
    setRemoteResetKsh(String(ANYDESK_RESET_PRICE_KSH));
    setOsSupport('Windows 7 / 10 / 11');
    setFileSize('3.8 MB (.zip)');
    setDownloadUrl('');
    setInstructionsPdfUrl('');
    setNotes('');
    setPopular(false);
    setFormError(null);
  };

  const handleStartEdit = (pkg: ResetterPackage) => {
    setEditingId(pkg.id);
    setTitle(pkg.title);
    setSeries(pkg.series);
    setSeriesLabel(pkg.seriesLabel);
    setModelsInput(pkg.allSupportedModels.join(', '));
    setPriceKsh(String(pkg.priceKsh));
    setRemoteResetKsh(String(pkg.remoteResetKsh));
    setOsSupport(pkg.osSupport);
    setFileSize(pkg.fileSize);
    setDownloadUrl(pkg.downloadUrl ?? '');
    setInstructionsPdfUrl(pkg.instructionsPdfUrl ?? '');
    setNotes(pkg.notes);
    setPopular(Boolean(pkg.popular));
    setFormError(null);
    setFormSuccess(null);
  };

  const handleStatusChange = async (order: FirestoreOrderRecord, newStatus: OrderStatus) => {
    setSavingOrderId(order.orderId);
    try {
      await adminUpdateOrder(order.orderId, {
        status: newStatus,
        adminNotes: noteDrafts[order.orderId] ?? order.adminNotes ?? '',
      });
    } finally {
      setSavingOrderId(null);
    }
  };

  const handleSaveNote = async (order: FirestoreOrderRecord) => {
    setSavingOrderId(order.orderId);
    try {
      await adminUpdateOrder(order.orderId, {
        status: order.status,
        adminNotes: noteDrafts[order.orderId] ?? order.adminNotes ?? '',
      });
    } finally {
      setSavingOrderId(null);
    }
  };

  const handleSaveResetter = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    const parsedModels = modelsInput
      .split(/[,\s]+/)
      .map((m) => m.trim().toUpperCase())
      .filter(Boolean);

    if (title.trim().length < 4) {
      setFormError('Enter a descriptive package title (e.g. Epson L3255 / L3260 AdjProg).');
      return;
    }

    if (parsedModels.length === 0) {
      setFormError('Enter at least one Epson model number separated by commas (e.g. L3255, L3260).');
      return;
    }

    if (notes.trim().length < 6) {
      setFormError('Add a short description of what this Adjustment Program supports.');
      return;
    }

    const existingPkg = editingId ? allResetters.find((p) => p.id === editingId) : undefined;
    const targetId = editingId ?? `${parsedModels[0].toLowerCase()}-${Date.now().toString().slice(-4)}`;
    const isNewFirestoreDoc = !firestoreResetterIds.has(targetId);

    setSavingResetter(true);
    try {
      await adminSaveResetter(
        {
          id: targetId,
          title: title.trim(),
          series,
          seriesLabel: seriesLabel.trim() || 'EcoTank',
          primaryModels: parsedModels.slice(0, 4),
          allSupportedModels: parsedModels,
          priceKsh: Number(priceKsh) || RESETTER_PRICE_KSH,
          remoteResetKsh: Number(remoteResetKsh) || ANYDESK_RESET_PRICE_KSH,
          osSupport: osSupport.trim() || 'Windows 7 / 10 / 11',
          connection: existingPkg?.connection || 'Direct USB 2.0',
          fileSize: fileSize.trim() || '3.8 MB (.zip)',
          countersSupported: existingPkg?.countersSupported || [
            'Main pad counter',
            'Platen pad counter',
          ],
          notes: notes.trim(),
          downloadUrl: downloadUrl.trim(),
          instructionsPdfUrl: instructionsPdfUrl.trim(),
          popular,
        },
        isNewFirestoreDoc
      );

      setFormSuccess(
        editingId
          ? `Saved changes to "${title.trim()}". Live catalog & automated links updated.`
          : `Added "${title.trim()}" to the live storefront catalog.`
      );
      resetForm();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save resetter.');
    } finally {
      setSavingResetter(false);
    }
  };

  const formatPhoneForWhatsApp = (phone: string) => {
    const digits = phone.replace(/\D/g, '');
    if (digits.startsWith('0') && digits.length === 10) return `254${digits.slice(1)}`;
    return digits;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-0 sm:p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Admin dashboard"
      onClick={onClose}
    >
      <div
        className="flex h-[100dvh] sm:h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-none sm:rounded-xl border-0 sm:border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-200 px-4 sm:px-6 py-3.5 sm:py-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-slate-500 truncate">Admin Console · {adminEmail}</p>
              <h2 className="text-base sm:text-lg font-bold tracking-tight text-slate-900">
                Orders, Payments, Forms &amp; Activity
              </h2>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close admin dashboard"
              className="flex lg:hidden h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex items-center gap-3 max-w-full">
            <div className="flex items-center gap-1 overflow-x-auto rounded-lg bg-slate-100 p-1 w-full lg:w-auto">
              <button
                type="button"
                onClick={() => setTab('orders')}
                className={`min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  tab === 'orders'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Orders ({orders.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('payments')}
                className={`min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  tab === 'payments'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Payments &amp; Recovery ({payments.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('forms')}
                className={`min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  tab === 'forms'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Forms ({formSubmissions.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('activity')}
                className={`min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  tab === 'activity'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Activity Log ({activityLogs.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('customers')}
                className={`min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  tab === 'customers'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Customers ({unifiedCustomers.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('resetters')}
                className={`min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  tab === 'resetters'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Edit Catalog ({allResetters.length})
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close admin dashboard"
              className="hidden lg:flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-4 border-b border-slate-200 bg-slate-50 px-4 sm:px-6 py-3 text-xs">
          <div>
            <span className="text-[11px] sm:text-xs text-slate-500">Orders</span>
            <p className="font-mono text-sm sm:text-base font-bold text-slate-900 tabular-nums">
              {orders.length}
            </p>
          </div>
          <div>
            <span className="text-[11px] sm:text-xs text-slate-500">Paid Revenue</span>
            <p className="font-mono text-sm sm:text-base font-bold text-[#003399] tabular-nums">
              KSh {totalRevenueKsh.toLocaleString()}
            </p>
          </div>
          <div>
            <span className="text-[11px] sm:text-xs text-slate-500">Form Entries</span>
            <p className="font-mono text-sm sm:text-base font-bold text-slate-900 tabular-nums">
              {formSubmissions.length}
            </p>
          </div>
          <div>
            <span className="text-[11px] sm:text-xs text-slate-500">Catalog Linked</span>
            <p className="font-mono text-sm sm:text-base font-bold text-slate-900 tabular-nums">
              {allResetters.filter((r) => Boolean(r.downloadUrl)).length}/{allResetters.length}
            </p>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          {!isFirebaseBridged && (
            <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950">
              <div className="space-y-0.5">
                <p className="font-semibold">
                  Signed in via Auth0 · Live Paystack Ledger Ready
                </p>
                <p className="text-amber-900/90 leading-relaxed">
                  Click &ldquo;Scan Paystack&rdquo; in the Payments &amp; Recovery tab to inspect
                  all portal transactions right away. To stream legacy Firestore orders, forms, and
                  catalog editing live here, enable the <strong>oidc.auth0</strong> provider in
                  Firebase Console.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleScanPaystack(true)}
                className="shrink-0 rounded-lg bg-amber-900 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-950 transition-colors"
              >
                Scan Paystack Now
              </button>
            </div>
          )}
          {tab === 'orders' && (
            <div className="space-y-4">
              {/* Recovery Banner on Orders Tab */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                <div className="text-xs text-slate-700">
                  <p className="font-semibold text-slate-900">
                    Recover Missing / Unrecorded Orders
                  </p>
                  <p className="mt-0.5 text-slate-600">
                    Scan Paystack <span className="font-mono">EPS-*</span> transactions created by
                    this portal to restore any past payments not saved in Firestore
                    {unrecordedLocalCount > 0
                      ? `, plus ${unrecordedLocalCount} local order(s) found in this browser.`
                      : '.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={scanningPaystack}
                    onClick={() => void handleScanPaystack(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#003399] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#00287A] transition-colors disabled:opacity-60"
                  >
                    {scanningPaystack ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" />
                    )}
                    Scan &amp; Recover Paystack Orders
                  </button>
                  {unrecordedLocalCount > 0 && (
                    <button
                      type="button"
                      disabled={recoveringRef === '__LOCAL__'}
                      onClick={() => void handleRecoverLocalCache()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-60"
                    >
                      Recover {unrecordedLocalCount} Browser Order(s)
                    </button>
                  )}
                </div>
              </div>

              {orders.length === 0 ? (
                <div className="py-12 text-center text-sm text-slate-600">
                  No customer orders recorded in Firestore yet. All guest, WhatsApp, and Paystack
                  orders now save here automatically—click &ldquo;Scan &amp; Recover Paystack
                  Orders&rdquo; above to pull past Paystack payments.
                </div>
              ) : (
                orders.map((order) => {
                  const customerWaPhone = formatPhoneForWhatsApp(order.phone);
                  const replyHref = `https://wa.me/${customerWaPhone}?text=${encodeURIComponent(
                    `Hello ${order.customerName}, regarding your Epson Resetter order ${order.orderId} (${order.itemsSummary}): `
                  )}`;

                  return (
                    <div
                      key={order.orderId}
                      className="rounded-xl border border-slate-200 bg-white p-5 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-mono text-xs font-bold text-slate-900">
                              {order.orderId} · Ref {order.paymentRef} ·{' '}
                              {order.paymentMethod.toUpperCase()}
                            </p>
                            {order.recovered && (
                              <span className="text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                                Recovered
                              </span>
                            )}
                            {order.ownerUid === 'guest' && (
                              <span className="text-[11px] font-medium text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                                Guest
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-sm font-semibold text-slate-900">
                            {order.customerName}{' '}
                            <span className="font-normal text-slate-500">
                              ({order.phone} · {order.email})
                            </span>
                          </p>
                          <p className="mt-1 text-xs text-slate-600">{order.itemsSummary}</p>
                          <p className="mt-1 text-[11px] text-slate-400">
                            {formatTimestamp(order.paidAt || order.createdAt)}
                            {order.source ? ` · Source: ${order.source}` : ''}
                          </p>
                          {order.anydeskId && (
                            <p className="mt-1 text-xs text-slate-700">
                              AnyDesk ID:{' '}
                              <span className="font-mono font-semibold">{order.anydeskId}</span>
                            </p>
                          )}
                        </div>

                        <div className="text-right">
                          <p className="font-mono text-base font-bold text-slate-900 tabular-nums">
                            KSh {order.totalKsh}
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            WhatsApp: {order.whatsappForwarded ? 'Forwarded' : 'Not yet forwarded'}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <label
                            htmlFor={`status-${order.orderId}`}
                            className="text-xs font-medium text-slate-600"
                          >
                            Status:
                          </label>
                          <select
                            id={`status-${order.orderId}`}
                            value={order.status}
                            disabled={savingOrderId === order.orderId}
                            onChange={(e) =>
                              handleStatusChange(order, e.target.value as OrderStatus)
                            }
                            className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-[#003399] focus:outline-none"
                          >
                            {STATUS_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>

                          <input
                            type="text"
                            value={noteDrafts[order.orderId] ?? order.adminNotes ?? ''}
                            onChange={(e) =>
                              setNoteDrafts((prev) => ({
                                ...prev,
                                [order.orderId]: e.target.value,
                              }))
                            }
                            placeholder="Admin note (e.g. sent file link)"
                            className="w-56 rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#003399] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveNote(order)}
                            disabled={savingOrderId === order.orderId}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Save
                          </button>
                        </div>

                        <div className="flex items-center gap-2">
                          {customerWaPhone.length >= 9 && (
                            <a
                              href={replyHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-md bg-[#15803D] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#166534]"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                              WhatsApp Customer
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => adminDeleteOrder(order.orderId)}
                            aria-label={`Delete order ${order.orderId}`}
                            className="rounded-md border border-slate-200 p-1.5 text-slate-400 hover:text-rose-700 hover:border-rose-200"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {tab === 'payments' && (
            <div className="space-y-6">
              {/* Live Paystack Recovery Panel */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <CreditCard className="h-4 w-4 text-[#003399]" />
                      Paystack Portal Transactions (<span className="font-mono">EPS-*</span>)
                    </h3>
                    <p className="mt-1 text-xs text-slate-600 max-w-2xl">
                      Lists only Paystack transactions with <span className="font-mono">EPS-*</span>{' '}
                      references generated by this Epson Resetter portal and detects any paid
                      orders missing from Firestore for one-click recovery.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={scanningPaystack}
                      onClick={() => void handleScanPaystack(false)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#003399] px-4 py-2 text-xs font-semibold text-white hover:bg-[#00287A] transition-colors disabled:opacity-60"
                    >
                      {scanningPaystack ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RefreshCw className="h-3.5 w-3.5" />
                      )}
                      {paystackLedger.length > 0 ? 'Rescan Paystack' : 'Check & Recover Paystack Orders'}
                    </button>

                    {unrecordedPaidPaystackTxs.length > 0 && (
                      <button
                        type="button"
                        disabled={recoveringRef === '__ALL__'}
                        onClick={() => void handleRecoverAllPaidPaystack()}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#15803D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534] transition-colors disabled:opacity-60"
                      >
                        {recoveringRef === '__ALL__' && (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        )}
                        Recover All Unrecorded Paid ({unrecordedPaidPaystackTxs.length})
                      </button>
                    )}

                    {unrecordedLocalCount > 0 && (
                      <button
                        type="button"
                        disabled={recoveringRef === '__LOCAL__'}
                        onClick={() => void handleRecoverLocalCache()}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-60"
                      >
                        Recover Browser Cache ({unrecordedLocalCount})
                      </button>
                    )}
                  </div>
                </div>

                {recoveryError && (
                  <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{recoveryError}</span>
                  </div>
                )}

                {recoverySuccess && (
                  <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900">
                    <Check className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{recoverySuccess}</span>
                  </div>
                )}

                {paystackLedger.length > 0 && (
                  <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                        <tr>
                          <th className="px-3.5 py-2.5">Date</th>
                          <th className="px-3.5 py-2.5">Reference</th>
                          <th className="px-3.5 py-2.5">Customer</th>
                          <th className="px-3.5 py-2.5">Items</th>
                          <th className="px-3.5 py-2.5">Paystack Status</th>
                          <th className="px-3.5 py-2.5 text-right">Amount</th>
                          <th className="px-3.5 py-2.5 text-right">Firestore</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {paystackLedger.map((tx) => {
                          const isRecorded = recordedOrderRefs.has(
                            tx.reference.trim().toLowerCase()
                          );
                          const itemLabel =
                            tx.items && tx.items.length > 0
                              ? tx.items
                                  .map(
                                    (i) =>
                                      `Epson ${i.model || 'Printer'} (${
                                        i.type === 'remote' ? 'AnyDesk' : 'AdjProg'
                                      })`
                                  )
                                  .join(', ')
                              : 'Paystack Checkout';

                          return (
                            <tr key={tx.reference}>
                              <td className="px-3.5 py-2.5 text-slate-500 whitespace-nowrap">
                                {formatTimestamp(tx.paidAt || tx.createdAt)}
                              </td>
                              <td className="px-3.5 py-2.5 font-mono text-slate-800 whitespace-nowrap">
                                {tx.reference}
                              </td>
                              <td className="px-3.5 py-2.5">
                                <p className="font-medium text-slate-900">
                                  {tx.customerName || '—'}
                                </p>
                                <p className="text-[11px] text-slate-500">
                                  {tx.email} {tx.phone ? `· ${tx.phone}` : ''}
                                </p>
                              </td>
                              <td className="px-3.5 py-2.5 text-slate-700">{itemLabel}</td>
                              <td className="px-3.5 py-2.5">
                                <span
                                  className={`font-mono font-semibold ${
                                    tx.status === 'success'
                                      ? 'text-emerald-700'
                                      : 'text-slate-500'
                                  }`}
                                >
                                  {tx.status.toUpperCase()}
                                  {tx.channel ? ` (${tx.channel})` : ''}
                                </span>
                              </td>
                              <td className="px-3.5 py-2.5 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                                {tx.currency} {tx.amountKsh}
                              </td>
                              <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                                {isRecorded ? (
                                  <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                                    <Check className="h-3.5 w-3.5" />
                                    Recorded
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={recoveringRef === tx.reference}
                                    onClick={() => void handleRecoverSinglePaystack(tx)}
                                    className="inline-flex items-center gap-1 rounded border border-[#003399] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#003399] hover:bg-[#003399]/5 disabled:opacity-60"
                                  >
                                    {recoveringRef === tx.reference ? 'Saving...' : 'Recover Order'}
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Recorded Payments Ledger */}
              <div>
                <h3 className="text-sm font-bold text-slate-900 mb-3">
                  Recorded Payment Attempts &amp; Receipts ({payments.length})
                </h3>
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                      <tr>
                        <th className="px-4 py-3">Date</th>
                        <th className="px-4 py-3">Provider / Ref</th>
                        <th className="px-4 py-3">Customer</th>
                        <th className="px-4 py-3">Items</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 bg-white">
                      {payments.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                            No payment attempts logged yet.
                          </td>
                        </tr>
                      ) : (
                        payments.map((p) => (
                          <tr key={p.paymentId}>
                            <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                              {formatTimestamp(p.paidAt || p.createdAt)}
                            </td>
                            <td className="px-4 py-3">
                              <p className="font-mono font-semibold text-slate-900">
                                {p.reference}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {p.provider.toUpperCase()}
                                {p.orderId ? ` · Order ${p.orderId}` : ''}
                              </p>
                            </td>
                            <td className="px-4 py-3">
                              <p className="font-medium text-slate-900">{p.customerName}</p>
                              <p className="text-[11px] text-slate-500">
                                {p.phone} · {p.email}
                              </p>
                            </td>
                            <td className="px-4 py-3 text-slate-700 max-w-xs truncate">
                              {p.itemsSummary}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`font-mono font-semibold ${
                                  p.status === 'success' || p.status === 'recovered'
                                    ? 'text-emerald-700'
                                    : p.status === 'initialized' || p.status === 'pending'
                                    ? 'text-amber-700'
                                    : 'text-rose-700'
                                }`}
                              >
                                {p.status.toUpperCase()}
                                {p.channel ? ` (${p.channel})` : ''}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                              {p.currency} {p.amountKsh}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {tab === 'forms' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <FileSpreadsheet className="h-4 w-4 text-[#003399]" />
                  All Form &amp; Search Submissions ({formSubmissions.length})
                </h3>
              </div>
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                    <tr>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Form</th>
                      <th className="px-4 py-3">Customer / Contact</th>
                      <th className="px-4 py-3">Printer / Items</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {formSubmissions.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                          Every hero search, model selection, cart checkout form, and direct reset
                          form submission will appear here.
                        </td>
                      </tr>
                    ) : (
                      formSubmissions.map((f) => (
                        <tr key={f.submissionId}>
                          <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                            {formatTimestamp(f.createdAt)}
                          </td>
                          <td className="px-4 py-3 font-mono font-semibold text-slate-800 whitespace-nowrap">
                            {f.formType}
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-medium text-slate-900">
                              {f.customerName || (f.ownerUid === 'guest' ? 'Guest Visitor' : f.ownerUid)}
                            </p>
                            {(f.phone || f.email) && (
                              <p className="text-[11px] text-slate-500">
                                {[f.phone, f.email].filter(Boolean).join(' · ')}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3 text-slate-700">
                            <p>{f.printerModel || f.itemsSummary || '—'}</p>
                            {f.anydeskId && (
                              <p className="font-mono text-[11px] text-slate-500">
                                AnyDesk: {f.anydeskId}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3 font-mono text-slate-700">
                            {f.status}
                            {f.reference ? ` (${f.reference})` : ''}
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                            {typeof f.totalKsh === 'number' && f.totalKsh > 0
                              ? `KSh ${f.totalKsh}`
                              : '—'}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'activity' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Activity className="h-4 w-4 text-[#003399]" />
                  Live User Activity Log (Latest {activityLogs.length})
                </h3>
              </div>
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                    <tr>
                      <th className="px-4 py-3">Time</th>
                      <th className="px-4 py-3">Action</th>
                      <th className="px-4 py-3">Details</th>
                      <th className="px-4 py-3">User / Session</th>
                      <th className="px-4 py-3">Device / Model</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {activityLogs.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                          Customer browsing, model searches, cart additions, payment starts, and
                          downloads will stream here in real time.
                        </td>
                      </tr>
                    ) : (
                      activityLogs.map((log) => (
                        <tr key={log.logId}>
                          <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                            {formatTimestamp(log.createdAt)}
                          </td>
                          <td className="px-4 py-3 font-mono font-semibold text-[#003399] whitespace-nowrap">
                            {log.action}
                          </td>
                          <td className="px-4 py-3 text-slate-800">{log.details}</td>
                          <td className="px-4 py-3 text-slate-600">
                            <p className="font-medium text-slate-900">
                              {log.actorEmail || (log.ownerUid === 'guest' ? 'Guest' : log.ownerUid)}
                            </p>
                            <p className="font-mono text-[10px] text-slate-400">{log.sessionId}</p>
                          </td>
                          <td className="px-4 py-3 font-mono text-slate-600 whitespace-nowrap">
                            {[log.device, log.model].filter(Boolean).join(' · ') || '—'}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'customers' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Users className="h-4 w-4 text-[#003399]" />
                    Customer Directory ({unifiedCustomers.length})
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Combines verified Auth0 &amp; legacy accounts, guest buyers, WhatsApp orders, and recovered
                    Paystack customers.
                  </p>
                </div>
                <div className="relative w-full sm:w-72">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    placeholder="Search name, email, phone, model..."
                    className="w-full rounded-lg border border-slate-300 bg-white pl-8 pr-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#003399] focus:outline-none"
                  />
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="px-4 py-3">Customer</th>
                      <th className="px-4 py-3">Contact</th>
                      <th className="px-4 py-3">Products / Models</th>
                      <th className="px-4 py-3 text-right">Orders</th>
                      <th className="px-4 py-3 text-right">Total Spent</th>
                      <th className="px-4 py-3">Last Active</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white text-xs">
                    {filteredUnifiedCustomers.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                          {customerSearch.trim()
                            ? `No customers matched "${customerSearch}".`
                            : 'No customers recorded yet. Signed-in accounts, guest checkouts, WhatsApp buyers, and recovered Paystack customers will appear here.'}
                        </td>
                      </tr>
                    ) : (
                      filteredUnifiedCustomers.map((c) => {
                        const waPhone = c.phone ? formatPhoneForWhatsApp(c.phone) : '';
                        const waHref =
                          waPhone.length >= 9
                            ? `https://wa.me/${waPhone}?text=${encodeURIComponent(
                                `Hello ${c.name}, thank you for contacting Epson Service (epsonservice.co.ke).`
                              )}`
                            : null;
                        return (
                          <tr key={c.key}>
                            <td className="px-4 py-3">
                              <p className="font-medium text-slate-900">{c.name}</p>
                              <span
                                className={`mt-1 inline-block rounded px-1.5 py-0.5 text-[10px] font-medium ${
                                  c.accountType === 'Verified Account'
                                    ? 'bg-[#003399]/10 text-[#003399]'
                                    : c.accountType === 'Paystack Recovered'
                                    ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                    : c.accountType === 'Guest Buyer'
                                    ? 'bg-emerald-50 text-emerald-800'
                                    : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {c.accountType}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <p className="text-slate-700">{c.email || '—'}</p>
                              <p className="font-mono text-[11px] text-slate-500">
                                {c.phone || '—'}
                              </p>
                            </td>
                            <td className="px-4 py-3 text-slate-700 max-w-xs">
                              {c.models.length > 0 ? (
                                <span className="line-clamp-2">{c.models.join(', ')}</span>
                              ) : (
                                '—'
                              )}
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                              <span className="font-semibold text-slate-900">{c.orderCount}</span>
                              {c.paidOrderCount > 0 && (
                                <span className="block text-[10px] text-emerald-700">
                                  {c.paidOrderCount} paid
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                              KSh {c.totalSpentKsh.toLocaleString()}
                            </td>
                            <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                              {c.lastActivityRaw ? formatTimestamp(c.lastActivityRaw) : '—'}
                            </td>
                            <td className="px-4 py-3 text-right whitespace-nowrap">
                              {waHref ? (
                                <a
                                  href={waHref}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 rounded-md bg-[#15803D] px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-[#166534]"
                                >
                                  <MessageCircle className="h-3 w-3" />
                                  WhatsApp
                                </a>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'resetters' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              {/* Left Form: Add or Edit Any Catalog Package */}
              <form
                onSubmit={handleSaveResetter}
                className="lg:col-span-6 space-y-4 rounded-xl border border-slate-200 bg-slate-50/70 p-5 h-fit"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900">
                    {editingId ? 'Edit Catalog Package & Automation Links' : 'Add New Epson Resetter'}
                  </h3>
                  {editingId && (
                    <button
                      type="button"
                      onClick={resetForm}
                      className="text-xs font-medium text-slate-500 hover:text-slate-900"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Package Title
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Epson L3210 / L3250 / L1210 Series AdjProg"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Category Series
                    </label>
                    <select
                      value={series}
                      onChange={(e) =>
                        setSeries(e.target.value as Exclude<ResetterSeries, 'all'>)
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                    >
                      <option value="ecotank-l">EcoTank L-Series</option>
                      <option value="photo-wide">Photo &amp; A3 Wide</option>
                      <option value="monochrome-m">Monochrome M-Series</option>
                      <option value="et-wf-legacy">ET / WF / Legacy</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Series Label
                    </label>
                    <input
                      type="text"
                      value={seriesLabel}
                      onChange={(e) => setSeriesLabel(e.target.value)}
                      placeholder="e.g. EcoTank Gen-4"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Supported Models (comma-separated, up to 30)
                  </label>
                  <input
                    type="text"
                    value={modelsInput}
                    onChange={(e) => setModelsInput(e.target.value)}
                    placeholder="e.g. L3210, L3250, L3251, L3260, L5290"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900 placeholder:font-sans"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Resetter Price (KSh)
                    </label>
                    <input
                      type="number"
                      min={50}
                      value={priceKsh}
                      onChange={(e) => setPriceKsh(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      AnyDesk Remote (KSh)
                    </label>
                    <input
                      type="number"
                      min={50}
                      value={remoteResetKsh}
                      onChange={(e) => setRemoteResetKsh(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      OS Support
                    </label>
                    <input
                      type="text"
                      value={osSupport}
                      onChange={(e) => setOsSupport(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Internal File Size (hidden from buyers)
                    </label>
                    <input
                      type="text"
                      value={fileSize}
                      onChange={(e) => setFileSize(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                </div>

                {/* Automation Delivery Links */}
                <div className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-3">
                  <p className="text-xs font-bold text-slate-900">
                    Automated Post-Payment Delivery Links
                  </p>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Resetter Download URL (.zip / Google Drive / MediaFire)
                    </label>
                    <input
                      type="url"
                      value={downloadUrl}
                      onChange={(e) => setDownloadUrl(e.target.value)}
                      placeholder="https://drive.google.com/file/d/..."
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      PDF Instructions URL (optional custom PDF guide)
                    </label>
                    <input
                      type="url"
                      value={instructionsPdfUrl}
                      onChange={(e) => setInstructionsPdfUrl(e.target.value)}
                      placeholder="https://.../epson-reset-guide.pdf (blank = auto-generated PDF)"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                    />
                    <p className="mt-1 text-[11px] text-slate-500">
                      Unlocked automatically in &ldquo;My Downloads&rdquo; right after Paystack
                      verifies payment. If PDF URL is blank, customers get an auto-generated PDF
                      guide.
                    </p>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Description / Notes
                  </label>
                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Describe which models and counters this AdjProg clears..."
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                    required
                  />
                </div>

                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={popular}
                    onChange={(e) => setPopular(e.target.checked)}
                    className="rounded border-slate-300 text-[#003399] focus:ring-[#003399]"
                  />
                  Mark as &ldquo;Most Requested&rdquo; in public catalog
                </label>

                {formError && <p className="text-xs font-medium text-rose-700">{formError}</p>}
                {formSuccess && (
                  <p className="text-xs font-medium text-emerald-700">{formSuccess}</p>
                )}

                <button
                  type="submit"
                  disabled={savingResetter}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#003399] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#00287A] transition-colors disabled:opacity-60"
                >
                  {editingId ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                  {savingResetter
                    ? 'Saving...'
                    : editingId
                    ? 'Save Package Changes'
                    : 'Publish Resetter to Catalog'}
                </button>
              </form>

              {/* Right Column: Full Existing + Custom Catalog with Edit & Automation Indicators */}
              <div className="lg:col-span-6 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900">
                    All Catalog Packages ({filteredAdminCatalog.length})
                  </h3>
                  <div className="relative w-full sm:w-56">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={catalogSearch}
                      onChange={(e) => setCatalogSearch(e.target.value)}
                      placeholder="Filter catalog to edit..."
                      className="w-full rounded-lg border border-slate-300 bg-white pl-8 pr-3 py-1.5 text-xs text-slate-900"
                    />
                  </div>
                </div>

                <div className="space-y-2.5 max-h-[620px] overflow-y-auto pr-1">
                  {filteredAdminCatalog.map((pkg) => {
                    const isBuiltIn = BUILT_IN_IDS.has(pkg.id);
                    const isSavedInDb = firestoreResetterIds.has(pkg.id);
                    const isEditingThis = editingId === pkg.id;

                    return (
                      <div
                        key={pkg.id}
                        className={`flex items-start justify-between gap-3 rounded-lg border p-3.5 transition-colors ${
                          isEditingThis
                            ? 'border-[#003399] bg-[#003399]/5'
                            : 'border-slate-200 bg-white'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-semibold text-slate-900 truncate">
                              {pkg.title}
                            </p>
                            <span className="text-[11px] font-mono text-slate-500">
                              {isBuiltIn ? (isSavedInDb ? 'Edited' : 'Built-in') : 'Custom'}
                            </span>
                          </div>
                          <p className="mt-0.5 font-mono text-[11px] text-slate-600 line-clamp-1">
                            {pkg.allSupportedModels.join(' · ')}
                          </p>
                          <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                            <span className="font-mono font-medium text-slate-700">
                              KSh {pkg.priceKsh} / AnyDesk KSh {pkg.remoteResetKsh}
                            </span>
                            {pkg.downloadUrl ? (
                              <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                                <Link2 className="h-3 w-3" />
                                Download linked
                              </span>
                            ) : (
                              <span className="text-amber-700">No download URL</span>
                            )}
                            {pkg.instructionsPdfUrl && (
                              <span className="inline-flex items-center gap-1 font-medium text-[#003399]">
                                <FileText className="h-3 w-3" />
                                Custom PDF
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleStartEdit(pkg)}
                            aria-label={`Edit ${pkg.title}`}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:border-[#003399] hover:text-[#003399]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </button>

                          {isSavedInDb && (
                            <button
                              type="button"
                              onClick={() => {
                                if (editingId === pkg.id) resetForm();
                                void adminDeleteResetter(pkg.id);
                              }}
                              title={
                                isBuiltIn
                                  ? 'Revert to built-in default'
                                  : 'Delete custom resetter'
                              }
                              aria-label={
                                isBuiltIn ? `Revert ${pkg.title}` : `Delete ${pkg.title}`
                              }
                              className="rounded-md border border-slate-200 p-1.5 text-slate-400 hover:text-rose-700 hover:border-rose-200"
                            >
                              {isBuiltIn ? (
                                <RotateCcw className="h-3.5 w-3.5" />
                              ) : (
                                <Trash2 className="h-3.5 w-3.5" />
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
