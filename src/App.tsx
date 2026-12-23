import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  LogIn,
  MessageCircle,
  Search,
  Printer,
  ShieldAlert,
  ShoppingBag,
  UserCheck,
  X,
} from 'lucide-react';
import {
  ANYDESK_RESET_PRICE_KSH,
  PRE_RESET_CHECKLIST,
  RESET_STEPS,
  RESETTER_CATALOG,
  RESETTER_PRICE_KSH,
  RESETTER_SERIES_TABS,
  TOTAL_SUPPORTED_MODELS,
  type ResetterPackage,
  type ResetterSeries,
} from './data/epsonResetters';
import {
  generateOrderId,
  loadCart,
  loadOrders,
  saveCart,
  saveOrders,
  type CartItem,
  type CompletedOrder,
  type OrderItemType,
} from './types/orders';
import { ResetterModal } from './components/ResetterModal';
import { DiagnosticPanel } from './components/DiagnosticPanel';
import { RemoteRequestForm } from './components/RemoteRequestForm';
import { CartCheckoutDrawer } from './components/CartCheckoutDrawer';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { FaqSection } from './components/FaqSection';
import { AdminDashboardModal } from './components/AdminDashboardModal';
import { ModelLandingPage } from './components/ModelLandingPage';
import {
  BlogArticleView,
  BlogIndexView,
  CategoryLandingView,
  SeoLandingPageView,
} from './components/SeoPagesViews';
import { useSeoHead } from './hooks/useSeoHead';
import {
  BLOG_ARTICLES,
  CATEGORY_PAGES,
  SEO_LANDING_PAGES,
  findBlogArticleByPath,
  findCategoryByPath,
  findLandingPageByPath,
  findVerifiedModelByQuery,
  findVerifiedModelBySlug,
  getAllUniqueVerifiedModels,
  getModelPath,
  normalizeTrailingPath,
} from './data/seoContent';
import {
  buildWhatsAppChatUrl,
  clearPendingPaystackSnapshot,
  loadPendingPaystackSnapshot,
  verifyPaystackPayment,
} from './lib/paystack';
import {
  auth,
  db,
  isAdminEmail,
  signOutUser,
  syncCustomerProfile,
} from './lib/firebase';
import {
  bridgeAuth0ToFirebase,
  fetchAuthStatus,
  fetchMyVerifiedPaystackOrders,
  logoutAuth0Session,
  openAuth0SignInPopup,
  type AppAuthUser,
  type VerifiedPaystackOrderSummary,
} from './lib/auth0Client';
import {
  firestoreOrderToCompletedOrder,
  logUserActivity,
  recordFormSubmission,
  recordPaymentToFirestore,
  saveOrderToFirestore,
  type FirestoreOrderRecord,
} from './lib/firestoreStore';

const BRAND_LOGO = '/assets/aistudio/53a75970-5835-431b-8e2d-48641897183b_7419ff25.png';
const HERO_IMAGE = '/src/assets/images/hero_epson_workshop_1795069829394.jpg';
const GUIDE_IMAGE = '/src/assets/images/guide_usb_maintenance_1795069828830.jpg';
const REMOTE_IMAGE = '/src/assets/images/remote_anydesk_support_1795069829064.jpg';

function ImageFrame({
  src,
  alt,
  aspectClass,
  fallbackTitle,
  priority = false,
}: {
  src: string;
  alt: string;
  aspectClass: string;
  fallbackTitle: string;
  priority?: boolean;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`${aspectClass} w-full rounded-xl border border-slate-200 bg-gradient-to-br from-slate-100 to-slate-200 flex flex-col items-center justify-center p-6 text-center`}
      >
        <Printer className="h-8 w-8 text-slate-400 mb-2" />
        <p className="text-sm font-medium text-slate-600">{fallbackTitle}</p>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      decoding={priority ? 'sync' : 'async'}
      fetchPriority={priority ? 'high' : 'auto'}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${aspectClass} w-full rounded-xl border border-slate-200 object-cover bg-slate-100`}
    />
  );
}

export default function App() {
  const [currentPath, setCurrentPath] = useState(() =>
    normalizeTrailingPath(window.location.pathname)
  );
  const [searchQuery, setSearchQuery] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('model') ?? '';
  });
  const [heroQuickQuery, setHeroQuickQuery] = useState('');
  const [activeSeries, setActiveSeries] = useState<ResetterSeries>('all');
  const [selectedPackage, setSelectedPackage] = useState<ResetterPackage | null>(null);
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});
  const [formPrefill, setFormPrefill] = useState<{
    model: string;
    mode: OrderItemType;
  }>({ model: '', mode: 'remote' });

  const [cart, setCart] = useState<CartItem[]>(() => loadCart());
  const [orders, setOrders] = useState<CompletedOrder[]>(() => loadOrders());
  const [uidOrders, setUidOrders] = useState<FirestoreOrderRecord[]>([]);
  const [emailOrders, setEmailOrders] = useState<FirestoreOrderRecord[]>([]);
  const [paystackAccountOrders, setPaystackAccountOrders] = useState<VerifiedPaystackOrderSummary[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'cart' | 'orders'>('cart');
  const [currentUser, setCurrentUser] = useState<AppAuthUser | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [adminOpen, setAdminOpen] = useState(false);
  const [customResetters, setCustomResetters] = useState<ResetterPackage[]>([]);
  const [showAllModelsMobile, setShowAllModelsMobile] = useState(false);

  const isAdmin = Boolean(
    currentUser && isAdminEmail(currentUser.email, currentUser.emailVerified)
  );

  const firestoreResetterIds = useMemo(
    () => new Set(customResetters.map((pkg) => pkg.id)),
    [customResetters]
  );

  const allResetters = useMemo(() => {
    const overrideMap = new Map(customResetters.map((pkg) => [pkg.id, pkg]));
    const mergedBuiltIn = RESETTER_CATALOG.map((pkg) => overrideMap.get(pkg.id) ?? pkg);
    const builtInIds = new Set(RESETTER_CATALOG.map((pkg) => pkg.id));
    const brandNewCustom = customResetters.filter((pkg) => !builtInIds.has(pkg.id));
    return [...brandNewCustom, ...mergedBuiltIn];
  }, [customResetters]);

  const allUniqueModels = useMemo(
    () => getAllUniqueVerifiedModels(allResetters),
    [allResetters]
  );

  useSeoHead(currentPath, searchQuery, allResetters);

  useEffect(() => {
    const onPopState = () => {
      setCurrentPath(normalizeTrailingPath(window.location.pathname));
      const params = new URLSearchParams(window.location.search);
      setSearchQuery(params.get('model') ?? '');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Load Auth0 session on mount and bridge into Firebase Auth when oidc.auth0 is enabled
  useEffect(() => {
    let active = true;
    const unsubFb = onAuthStateChanged(auth, (fbUser) => {
      if (!active) return;
      setFirebaseUser(fbUser);
      if (fbUser) {
        void syncCustomerProfile(fbUser).catch(() => {});
      }
    });

    void (async () => {
      const status = await fetchAuthStatus();
      if (!active) return;
      if (status.authenticated && status.user) {
        setCurrentUser(status.user);
        setAuthError(null);
        void bridgeAuth0ToFirebase();
        const verifiedOrders = await fetchMyVerifiedPaystackOrders();
        if (active) setPaystackAccountOrders(verifiedOrders);
      } else {
        setCurrentUser(null);
        setPaystackAccountOrders([]);
      }
    })();

    return () => {
      active = false;
      unsubFb();
    };
  }, []);

  // Keep signed-in users' purchased products synced live from Firestore when OIDC bridge is active
  useEffect(() => {
    const activeFbUser = firebaseUser;
    const verifiedEmail = (
      currentUser?.emailVerified ? currentUser.email : activeFbUser?.emailVerified ? activeFbUser.email : ''
    )
      ?.trim()
      .toLowerCase();

    if (!activeFbUser || !activeFbUser.emailVerified) {
      setUidOrders([]);
      setEmailOrders([]);
      return;
    }

    const uidQuery = query(
      collection(db, 'orders'),
      where('ownerUid', '==', activeFbUser.uid)
    );
    const unsubUid = onSnapshot(
      uidQuery,
      (snap) => {
        setUidOrders(snap.docs.map((d) => d.data() as FirestoreOrderRecord));
      },
      (err) => {
        console.warn('User UID orders sync warning:', err.message);
      }
    );

    let unsubEmail: (() => void) | null = null;
    if (verifiedEmail) {
      const emailQuery = query(
        collection(db, 'orders'),
        where('email', '==', verifiedEmail)
      );
      unsubEmail = onSnapshot(
        emailQuery,
        (snap) => {
          setEmailOrders(snap.docs.map((d) => d.data() as FirestoreOrderRecord));
        },
        (err) => {
          console.warn('User email orders sync warning:', err.message);
        }
      );
    } else {
      setEmailOrders([]);
    }

    return () => {
      unsubUid();
      if (unsubEmail) unsubEmail();
    };
  }, [firebaseUser, currentUser]);

  // Log initial page view, auto-recover Paystack redirect callbacks, and sync unrecorded local orders
  useEffect(() => {
    void logUserActivity(auth.currentUser, {
      action: 'page_view',
      details: `Visited ${window.location.pathname}${window.location.search}`,
      model: new URLSearchParams(window.location.search).get('model') || undefined,
    });

    const params = new URLSearchParams(window.location.search);
    const callbackRef =
      params.get('paystack_ref') || params.get('reference') || params.get('trxref');

    if (callbackRef && callbackRef.trim().length >= 4) {
      const cleanRef = callbackRef.trim();
      void (async () => {
        try {
          const result = await verifyPaystackPayment(cleanRef);
          if (result.verified) {
            const snapshot = loadPendingPaystackSnapshot();
            const matchedSnapshot = snapshot && snapshot.reference === cleanRef ? snapshot : null;

            const recoveredItems: CartItem[] =
              matchedSnapshot?.items?.length
                ? matchedSnapshot.items
                : result.items?.length
                ? result.items.map((it, idx) => ({
                    key: `${it.packageId || 'direct'}-${it.model || 'L3210'}-${it.type || 'download'}-${idx}`,
                    packageId: it.packageId || 'direct-order',
                    title: it.title || `Epson ${it.model || 'Printer'} Adjustment Program`,
                    model: it.model || 'L3210',
                    type: it.type === 'remote' ? 'remote' : 'download',
                    unitPriceKsh: it.unitPriceKsh || (it.type === 'remote' ? ANYDESK_RESET_PRICE_KSH : RESETTER_PRICE_KSH),
                    quantity: it.qty || it.quantity || 1,
                  }))
                : [
                    {
                      key: `recovered-${cleanRef}`,
                      packageId: 'direct-order',
                      title: 'Epson Adjustment Program Order',
                      model: 'L3210',
                      type: 'download',
                      unitPriceKsh: result.amountKsh || RESETTER_PRICE_KSH,
                      quantity: 1,
                    },
                  ];

            const recoveredOrder: CompletedOrder = {
              orderId: generateOrderId(),
              createdAt: result.paidAt || new Date().toISOString(),
              customerName: matchedSnapshot?.customerName || result.customerName || 'Online Customer',
              phone: matchedSnapshot?.phone || result.phone || 'N/A',
              email: matchedSnapshot?.email || result.email || 'guest@order.local',
              mpesaRef: result.reference || cleanRef,
              anydeskId: matchedSnapshot?.anydeskId || result.anydeskId || undefined,
              items: recoveredItems,
              totalKsh: result.amountKsh || matchedSnapshot?.totalKsh || RESETTER_PRICE_KSH,
            };

            setOrders((prev) => {
              const exists = prev.some((o) => o.mpesaRef === recoveredOrder.mpesaRef);
              return exists ? prev : [recoveredOrder, ...prev];
            });
            setCart([]);
            clearPendingPaystackSnapshot();

            await saveOrderToFirestore(auth.currentUser, recoveredOrder, 'paystack', {
              source: 'paystack_redirect_callback',
              paidAt: result.paidAt,
            });
            await recordPaymentToFirestore(auth.currentUser, {
              paymentId: recoveredOrder.mpesaRef,
              orderId: recoveredOrder.orderId,
              provider: 'paystack',
              reference: recoveredOrder.mpesaRef,
              status: 'success',
              amountKsh: recoveredOrder.totalKsh,
              currency: result.currency || 'KES',
              channel: result.channel || 'online',
              customerName: recoveredOrder.customerName,
              email: recoveredOrder.email,
              phone: recoveredOrder.phone,
              itemsSummary: recoveredItems.map((i) => `Epson ${i.model} x${i.quantity}`).join('; '),
              paidAt: result.paidAt,
            });
            await logUserActivity(auth.currentUser, {
              action: 'paystack_redirect_verified',
              details: `Recovered & verified Paystack redirect payment ${cleanRef}`,
              orderId: recoveredOrder.orderId,
              reference: cleanRef,
            });

            setDrawerTab('orders');
            setDrawerOpen(true);
          }
        } catch {
          // Ignore transient callback errors
        } finally {
          const cleanUrl = new URL(window.location.href);
          cleanUrl.searchParams.delete('paystack_ref');
          cleanUrl.searchParams.delete('reference');
          cleanUrl.searchParams.delete('trxref');
          window.history.replaceState({}, '', cleanUrl.toString());
        }
      })();
    }

    // Backfill any historical browser-local orders into Firestore once
    try {
      const SYNCED_KEY = 'epson_resetters_synced_orders_v1';
      const syncedRaw = window.localStorage.getItem(SYNCED_KEY);
      const syncedIds = new Set<string>(syncedRaw ? (JSON.parse(syncedRaw) as string[]) : []);
      const localList = loadOrders();
      const unsynced = localList.filter((ord) => !syncedIds.has(ord.orderId));
      if (unsynced.length > 0) {
        void (async () => {
          for (const ord of unsynced) {
            const isWa = (ord.mpesaRef || '').startsWith('WA');
            await saveOrderToFirestore(auth.currentUser, ord, isWa ? 'whatsapp' : 'paystack', {
              source: 'auto_local_recovery',
              recovered: true,
              paidAt: ord.createdAt,
            });
            syncedIds.add(ord.orderId);
          }
          window.localStorage.setItem(SYNCED_KEY, JSON.stringify(Array.from(syncedIds)));
        })();
      }
    } catch {
      // Ignore storage parsing errors
    }
  }, []);

  useEffect(() => {
    const unsubResetters = onSnapshot(
      collection(db, 'resetters'),
      (snap) => {
        const list: ResetterPackage[] = snap.docs.map((d) => {
          const data = d.data();
          const rawDownload = typeof data.downloadUrl === 'string' ? data.downloadUrl.trim() : '';
          const rawPdf =
            typeof data.instructionsPdfUrl === 'string' ? data.instructionsPdfUrl.trim() : '';
          return {
            id: d.id,
            title: String(data.title || 'Epson AdjProg'),
            series: (data.series || 'ecotank-l') as Exclude<ResetterSeries, 'all'>,
            seriesLabel: String(data.seriesLabel || 'EcoTank'),
            primaryModels: Array.isArray(data.primaryModels) ? data.primaryModels : [],
            allSupportedModels: Array.isArray(data.allSupportedModels)
              ? data.allSupportedModels
              : [],
            priceKsh: Number(data.priceKsh) || RESETTER_PRICE_KSH,
            remoteResetKsh: Number(data.remoteResetKsh) || ANYDESK_RESET_PRICE_KSH,
            osSupport: String(data.osSupport || 'Windows 7 / 10 / 11'),
            connection: String(data.connection || 'Direct USB 2.0'),
            fileSize: String(data.fileSize || '3.8 MB (.zip)'),
            countersSupported: Array.isArray(data.countersSupported)
              ? data.countersSupported
              : ['Main pad counter'],
            notes: String(data.notes || ''),
            downloadUrl: rawDownload || undefined,
            instructionsPdfUrl: rawPdf || undefined,
            popular: Boolean(data.popular),
          };
        });
        setCustomResetters(list);
      },
      (err) => {
        console.warn('Resetters snapshot fallback to built-in catalog:', err.message);
      }
    );
    return () => unsubResetters();
  }, []);

  const navigateTo = (targetPath: string, hash?: string) => {
    const cleanTarget = normalizeTrailingPath(targetPath);
    const fullUrl = hash ? `${cleanTarget}${hash}` : cleanTarget;
    if (window.location.pathname + window.location.search + window.location.hash !== fullUrl) {
      window.history.pushState({}, '', fullUrl);
    }
    setCurrentPath(cleanTarget);
    if (cleanTarget !== '/') {
      setSearchQuery('');
    }
    if (hash) {
      const id = hash.replace(/^#/, '');
      window.setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const selectModelPage = (model: string) => {
    const targetPath = getModelPath(model);
    void recordFormSubmission(auth.currentUser, {
      formType: 'catalog_search',
      printerModel: model.trim(),
      status: 'selected',
    });
    void logUserActivity(auth.currentUser, {
      action: 'model_select',
      details: `Opened dedicated page for Epson ${model.trim()}`,
      model: model.trim(),
    });
    navigateTo(targetPath);
  };

  useEffect(() => {
    saveCart(cart);
  }, [cart]);

  useEffect(() => {
    saveOrders(orders);
  }, [orders]);

  const accountOrders = useMemo(() => {
    const PLACEHOLDER_EMAILS = new Set([
      'guest@order.local',
      'whatsapp@order.local',
      'recovered@paystack.local',
    ]);
    const signedEmail = (currentUser?.email || '').trim().toLowerCase();

    const byOrderId = new Map<string, CompletedOrder>();
    const refToOrderId = new Map<string, string>();

    // Include local browser orders (filtered against unrelated account emails when signed in)
    for (const localOrd of orders) {
      const localEmail = (localOrd.email || '').trim().toLowerCase();
      if (
        signedEmail &&
        localEmail &&
        !PLACEHOLDER_EMAILS.has(localEmail) &&
        localEmail !== signedEmail
      ) {
        continue;
      }
      byOrderId.set(localOrd.orderId, localOrd);
      if (localOrd.mpesaRef && /^EPS-\d+/i.test(localOrd.mpesaRef.trim())) {
        refToOrderId.set(localOrd.mpesaRef.trim().toLowerCase(), localOrd.orderId);
      }
    }

    // Include verified Paystack EPS-* purchases fetched for this Auth0 account email
    for (const ps of paystackAccountOrders) {
      const refKey = (ps.reference || '').trim().toLowerCase();
      if (refKey && refToOrderId.has(refKey)) continue;
      const items: CartItem[] =
        ps.items && ps.items.length > 0
          ? ps.items.map((it, idx) => {
              const model = (it.model || 'L3210').trim();
              const matchedPkg =
                allResetters.find((p) => p.id === it.packageId) ||
                allResetters.find((p) =>
                  p.allSupportedModels.some((m) => m.toUpperCase() === model.toUpperCase())
                );
              return {
                key: `${matchedPkg?.id || it.packageId || 'ps'}:${model}:${it.type || 'download'}:${idx}`,
                packageId: matchedPkg?.id || it.packageId || 'direct-order',
                title: it.title || matchedPkg?.title || `Epson ${model} Adjustment Program`,
                model,
                type: it.type === 'remote' ? 'remote' : 'download',
                unitPriceKsh:
                  it.unitPriceKsh ||
                  (it.type === 'remote' ? ANYDESK_RESET_PRICE_KSH : RESETTER_PRICE_KSH),
                quantity: it.qty || it.quantity || 1,
                downloadUrl: matchedPkg?.downloadUrl,
                instructionsPdfUrl: matchedPkg?.instructionsPdfUrl,
              };
            })
          : [
              {
                key: `ps-fallback-${ps.reference}`,
                packageId: 'direct-order',
                title: `Epson Adjustment Program (${ps.reference})`,
                model: 'L3210',
                type: 'download',
                unitPriceKsh: ps.amountKsh || RESETTER_PRICE_KSH,
                quantity: 1,
              },
            ];

      byOrderId.set(ps.orderId, {
        orderId: ps.orderId,
        createdAt: ps.paidAt,
        customerName: ps.customerName,
        phone: ps.phone,
        email: ps.email,
        mpesaRef: ps.reference,
        anydeskId: ps.anydeskId || undefined,
        items,
        totalKsh: ps.amountKsh,
        status: 'paid',
        paymentMethod: 'paystack',
        source: 'paystack_verified',
      });
      if (refKey) refToOrderId.set(refKey, ps.orderId);
    }

    // Authoritative Firestore records take precedence (cross-device purchases + live status unlocks)
    const firestoreRawMap = new Map<string, FirestoreOrderRecord>();
    for (const rec of [...uidOrders, ...emailOrders]) {
      firestoreRawMap.set(rec.orderId, rec);
    }

    for (const rec of firestoreRawMap.values()) {
      const converted = firestoreOrderToCompletedOrder(rec, allResetters);
      const refKey = (converted.mpesaRef || '').trim().toLowerCase();
      if (refKey && refToOrderId.has(refKey)) {
        const existingLocalId = refToOrderId.get(refKey)!;
        if (existingLocalId !== converted.orderId) {
          byOrderId.delete(existingLocalId);
        }
      }
      byOrderId.set(converted.orderId, converted);
    }

    return Array.from(byOrderId.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [orders, uidOrders, emailOrders, paystackAccountOrders, allResetters, currentUser]);

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allResetters.filter((pkg) => {
      const matchesSeries = activeSeries === 'all' || pkg.series === activeSeries;
      if (!matchesSeries) return false;
      if (!q) return true;
      return (
        pkg.title.toLowerCase().includes(q) ||
        pkg.seriesLabel.toLowerCase().includes(q) ||
        pkg.allSupportedModels.some((m) => m.toLowerCase().includes(q)) ||
        pkg.notes.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, activeSeries, allResetters]);

  const cartItemCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const completedChecklistCount = Object.values(checkedItems).filter(Boolean).length;

  const activeModelMatch = useMemo(() => {
    const match = currentPath.match(/^\/epson-([a-z0-9-]+)-resetter\/$/i);
    if (match) {
      return findVerifiedModelBySlug(match[1], allResetters);
    }
    return null;
  }, [currentPath, allResetters]);

  const activeCategoryPage = useMemo(() => findCategoryByPath(currentPath), [currentPath]);
  const activeLandingPage = useMemo(() => findLandingPageByPath(currentPath), [currentPath]);
  const activeBlogArticle = useMemo(() => findBlogArticleByPath(currentPath), [currentPath]);
  const isBlogIndex = currentPath === '/blog/';
  const isHomePage = currentPath === '/';

  const exactSearchedModelEntry = useMemo(
    () => (searchQuery.trim() ? findVerifiedModelByQuery(searchQuery, allResetters) : null),
    [searchQuery, allResetters]
  );

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleHeroSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = heroQuickQuery.trim();
    setSearchQuery(q);
    setActiveSeries('all');
    if (q) {
      void recordFormSubmission(auth.currentUser, {
        formType: 'hero_search',
        printerModel: q,
        status: 'submitted',
      });
      void logUserActivity(auth.currentUser, {
        action: 'hero_search',
        details: `Searched printer model "${q}" in hero`,
        model: q,
      });
    }
    scrollToSection('catalog');
  };

  const handleBookInForm = (model: string, mode: OrderItemType) => {
    setFormPrefill({ model, mode });
    void logUserActivity(auth.currentUser, {
      action: 'jump_to_order_form',
      details: `Jumped to order form (${mode}) for ${model || 'custom model'}`,
      model: model || undefined,
    });
    scrollToSection('remote-reset');
  };

  const handleAddToCart = (
    pkg: ResetterPackage,
    model: string,
    type: OrderItemType,
    openDrawerAfter: boolean
  ) => {
    const key = `${pkg.id}:${model}:${type}`;
    const unitPriceKsh = type === 'download' ? pkg.priceKsh : pkg.remoteResetKsh;

    setCart((prev) => {
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        return prev.map((i) => (i.key === key ? { ...i, quantity: i.quantity + 1 } : i));
      }
      return [
        ...prev,
        {
          key,
          packageId: pkg.id,
          title: pkg.title,
          model,
          type,
          unitPriceKsh,
          quantity: 1,
          downloadUrl: pkg.downloadUrl,
          instructionsPdfUrl: pkg.instructionsPdfUrl,
        },
      ];
    });

    void logUserActivity(auth.currentUser, {
      action: 'add_to_cart',
      details: `Added Epson ${model} (${type}) to cart`,
      model,
    });

    if (openDrawerAfter) {
      setDrawerTab('cart');
      setDrawerOpen(true);
    }
  };

  const handleUpdateQuantity = (key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.key === key ? { ...item, quantity: item.quantity + delta } : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveItem = (key: string) => {
    setCart((prev) => prev.filter((item) => item.key !== key));
  };

  const markLocalOrderSynced = (orderId: string) => {
    try {
      const SYNCED_KEY = 'epson_resetters_synced_orders_v1';
      const raw = window.localStorage.getItem(SYNCED_KEY);
      const list = raw ? (JSON.parse(raw) as string[]) : [];
      if (!list.includes(orderId)) {
        list.push(orderId);
        window.localStorage.setItem(SYNCED_KEY, JSON.stringify(list));
      }
    } catch {
      // Ignore storage issues
    }
  };

  const handleCompleteCartOrder = (
    order: CompletedOrder,
    paymentMethod: 'paystack' | 'whatsapp' = 'paystack',
    meta?: { paidAt?: string }
  ) => {
    setOrders((prev) => {
      const exists = prev.some(
        (o) => o.orderId === order.orderId || (order.mpesaRef && o.mpesaRef === order.mpesaRef)
      );
      return exists ? prev : [order, ...prev];
    });
    if (paymentMethod === 'paystack') {
      setCart([]);
    }
    markLocalOrderSynced(order.orderId);
    void saveOrderToFirestore(auth.currentUser, order, paymentMethod, {
      source: paymentMethod === 'whatsapp' ? 'cart_whatsapp' : 'cart_paystack',
      paidAt: meta?.paidAt,
    });
  };

  const handleDirectOrderCreated = (
    order: CompletedOrder,
    paymentMethod: 'paystack' | 'whatsapp' = 'paystack',
    meta?: { paidAt?: string }
  ) => {
    setOrders((prev) => {
      const exists = prev.some(
        (o) => o.orderId === order.orderId || (order.mpesaRef && o.mpesaRef === order.mpesaRef)
      );
      return exists ? prev : [order, ...prev];
    });
    markLocalOrderSynced(order.orderId);
    void saveOrderToFirestore(auth.currentUser, order, paymentMethod, {
      source: paymentMethod === 'whatsapp' ? 'direct_whatsapp' : 'direct_paystack',
      paidAt: meta?.paidAt,
    });
  };

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      const user = await openAuth0SignInPopup();
      setCurrentUser(user);
      void bridgeAuth0ToFirebase();
      const verifiedOrders = await fetchMyVerifiedPaystackOrders();
      setPaystackAccountOrders(verifiedOrders);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Auth0 sign-in could not be completed.';
      setAuthError(msg);
      setDrawerOpen(true);
    }
  };

  const handleSignOut = async () => {
    await logoutAuth0Session();
    await signOutUser();
    setCurrentUser(null);
    setPaystackAccountOrders([]);
    setUidOrders([]);
    setEmailOrders([]);
    setAdminOpen(false);
  };

  const toggleChecklist = (id: string) => {
    setCheckedItems((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {/* Top Bar: Strict 3-Zone Contract */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 sm:gap-8 px-4 sm:px-6 h-16">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigateTo('/');
            }}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#003399] rounded-lg"
          >
            <img
              src={BRAND_LOGO}
              alt="Epson Service logo"
              className="h-9 w-9 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
            />
            <span className="flex flex-col leading-tight">
              <span className="font-display text-base sm:text-lg font-bold tracking-tight text-slate-900">
                Epson Service
              </span>
              <span className="text-[10px] font-medium text-slate-500">epsonservice.co.ke</span>
            </span>
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            <a
              href="/#catalog"
              onClick={(e) => {
                e.preventDefault();
                navigateTo('/', '#catalog');
              }}
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Catalog
            </a>
            <a
              href="/epson-model-resetters/"
              onClick={(e) => {
                e.preventDefault();
                navigateTo('/epson-model-resetters/');
              }}
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Models
            </a>
            <a
              href="/epson-service-required/"
              onClick={(e) => {
                e.preventDefault();
                navigateTo('/epson-service-required/');
              }}
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Troubleshooting
            </a>
            <a
              href="/blog/"
              onClick={(e) => {
                e.preventDefault();
                navigateTo('/blog/');
              }}
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Guides
            </a>
            <a
              href="#remote-reset"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('remote-reset');
              }}
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Remote Reset
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            {currentUser ? (
              <button
                type="button"
                onClick={() => {
                  setDrawerTab('orders');
                  setDrawerOpen(true);
                }}
                title={currentUser.email || 'Account'}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:border-[#003399] hover:text-[#003399] transition-colors whitespace-nowrap shrink-0"
              >
                <UserCheck className="h-3.5 w-3.5 text-[#003399]" />
                <span>My Products ({accountOrders.length})</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleSignIn()}
                title="Sign in with Auth0"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:border-[#003399] hover:text-[#003399] transition-colors whitespace-nowrap shrink-0"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign In</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setDrawerTab(
                  cartItemCount > 0 ? 'cart' : accountOrders.length > 0 ? 'orders' : 'cart'
                );
                setDrawerOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-[#003399] px-3.5 sm:px-4 py-2 text-sm font-medium text-white hover:bg-[#00287A] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#003399]"
            >
              <ShoppingBag className="h-4 w-4" />
              <span className="tabular-nums">
                {cartItemCount > 0
                  ? `Cart (${cartItemCount})`
                  : accountOrders.length > 0
                  ? `Products (${accountOrders.length})`
                  : 'Cart (0)'}
              </span>
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {!isHomePage ? (
          <>
            {activeModelMatch ? (
              <ModelLandingPage
                entry={activeModelMatch}
                allResetters={allResetters}
                onNavigate={navigateTo}
                onAddToCart={handleAddToCart}
                onBookInForm={handleBookInForm}
              />
            ) : activeCategoryPage ? (
              <CategoryLandingView
                category={activeCategoryPage}
                allResetters={allResetters}
                onNavigate={navigateTo}
                onAddToCart={handleAddToCart}
                onBookInForm={handleBookInForm}
              />
            ) : activeLandingPage ? (
              <SeoLandingPageView
                page={activeLandingPage}
                allResetters={allResetters}
                onNavigate={navigateTo}
                onAddToCart={handleAddToCart}
                onBookInForm={handleBookInForm}
              />
            ) : isBlogIndex ? (
              <BlogIndexView onNavigate={navigateTo} onBookInForm={handleBookInForm} />
            ) : activeBlogArticle ? (
              <BlogArticleView
                article={activeBlogArticle}
                onNavigate={navigateTo}
                onBookInForm={handleBookInForm}
              />
            ) : (
              <section className="mx-auto max-w-4xl px-4 sm:px-6 py-16 text-center space-y-4">
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
                  Page Not Found
                </h1>
                <p className="text-sm sm:text-base text-slate-600">
                  The requested Epson printer page was not found. Browse our complete directory of
                  verified Epson model resetters or return home.
                </p>
                <div className="pt-2 flex flex-wrap justify-center gap-3">
                  <a
                    href="/"
                    onClick={(e) => {
                      e.preventDefault();
                      navigateTo('/');
                    }}
                    className="rounded-lg bg-[#003399] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#00287A]"
                  >
                    Return Home
                  </a>
                  <a
                    href="/epson-model-resetters/"
                    onClick={(e) => {
                      e.preventDefault();
                      navigateTo('/epson-model-resetters/');
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
                  >
                    Browse All Models
                  </a>
                </div>
              </section>
            )}
          </>
        ) : (
          <>
        {/* Hero Section */}
        <section className="border-b border-slate-200 bg-white">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8 sm:py-12 lg:py-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center">
                <p className="text-xs font-medium text-slate-500">
                  Epson Service · Independent AdjProg Resetters, Diagnostics &amp; Remote Support
                </p>

                <h1
                  className="mt-2.5 sm:mt-3 font-display font-bold tracking-tight text-slate-900 leading-[1.1] max-w-xl"
                  style={{
                    fontSize: 'clamp(1.85rem, 4vw, 3.25rem)',
                    textWrap: 'balance',
                  }}
                >
                  Reset locked Epson printers back to 0% in minutes
                </h1>

                <p className="mt-4 sm:mt-5 text-sm sm:text-base leading-relaxed text-slate-600 max-w-xl">
                  Clear alternating red lights and{' '}
                  <span className="font-mono text-xs sm:text-sm text-slate-900">
                    “A printer&apos;s ink pad is at the end of its service life”
                  </span>{' '}
                  errors across {allUniqueModels.length}+ Epson L-Series, M-Series, Photo, A3, and
                  EcoTank models. Every resetter utility is KSh {RESETTER_PRICE_KSH}, or book a live
                  AnyDesk remote reset in Kenya for KSh {ANYDESK_RESET_PRICE_KSH}.
                </p>

                <form
                  onSubmit={handleHeroSearchSubmit}
                  className="mt-6 sm:mt-7 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 max-w-lg"
                >
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={heroQuickQuery}
                      onChange={(e) => setHeroQuickQuery(e.target.value)}
                      placeholder="Enter model (e.g. L3210, L3110, L805)"
                      aria-label="Search Epson printer model"
                      className="w-full min-h-[46px] rounded-lg border border-slate-300 bg-white pl-10 pr-4 py-3 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#003399] focus:outline-none focus:ring-2 focus:ring-[#003399]/15"
                    />
                  </div>
                  <button
                    type="submit"
                    className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-lg bg-[#003399] px-5 py-3 text-sm font-medium text-white hover:bg-[#00287A] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#003399]"
                  >
                    Find Resetter
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </form>

                <div className="mt-4 sm:mt-5 flex flex-wrap items-center gap-x-3.5 gap-y-2 text-xs text-slate-500">
                  <span>Popular:</span>
                  {['L3210', 'L3250', 'L3110', 'L805', 'L1800', 'M200'].map((model) => {
                    const modelPath = getModelPath(model);
                    return (
                      <a
                        key={model}
                        href={modelPath}
                        onClick={(e) => {
                          e.preventDefault();
                          selectModelPage(model);
                        }}
                        className="py-1 font-mono font-medium text-slate-700 hover:text-[#003399] underline underline-offset-4 transition-colors"
                      >
                        Epson {model}
                      </a>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-6">
                <ImageFrame
                  src={HERO_IMAGE}
                  alt="Epson EcoTank L3210 and L3110 inkjet printer connected via USB to a Windows laptop for AdjProg waste ink pad counter reset"
                  aspectClass="aspect-[16/10] lg:h-full lg:aspect-auto"
                  fallbackTitle="Epson EcoTank USB Diagnostic Workstation"
                  priority
                />
              </div>
            </div>

            {/* Full-width 4-column specification & proof strip below hero split */}
            <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 gap-6 border-t border-slate-200 pt-8">
              <div>
                <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                  {TOTAL_SUPPORTED_MODELS}+
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  Epson L, M, ET, Photo &amp; A3 models supported
                </p>
              </div>
              <div>
                <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                  KSh {RESETTER_PRICE_KSH}
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  Flat price per AdjProg resetter (unlimited resets)
                </p>
              </div>
              <div>
                <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                  KSh {ANYDESK_RESET_PRICE_KSH}
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  Live technician remote reset via AnyDesk
                </p>
              </div>
              <div>
                <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                  Win 7–11
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  Direct USB 2.0 connection required (no Wi-Fi)
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Section 1: Interactive AdjProg Resetter Catalog */}
        <section id="catalog" className="mx-auto max-w-6xl px-4 sm:px-6 py-12 sm:py-16">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 sm:gap-6">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                Complete Epson Adjustment Program Catalog
              </h2>
              <p className="mt-2 text-sm sm:text-[15px] text-slate-600 max-w-2xl">
                Every Adjustment Program utility is KSh {RESETTER_PRICE_KSH} for instant download,
                or add an AnyDesk remote reset session at KSh {ANYDESK_RESET_PRICE_KSH}.
              </p>
            </div>
            <p className="text-xs font-mono text-slate-500 tabular-nums shrink-0">
              Showing {filteredCatalog.length} of {allResetters.length} packages
            </p>
          </div>

          {/* Filter Bar */}
          <div className="mt-6 sm:mt-8 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 sm:gap-4">
            <div
              className="flex items-center gap-1 overflow-x-auto rounded-lg bg-slate-200/70 p-1"
              role="tablist"
              aria-label="Filter resetters by printer series"
            >
              {RESETTER_SERIES_TABS.map((tab) => {
                const isActive = activeSeries === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveSeries(tab.id)}
                    className={`min-h-[38px] px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#003399] ${
                      isActive
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full lg:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter by model number..."
                aria-label="Filter catalog by model number"
                className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white pl-9 pr-9 py-2 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#003399] focus:outline-none focus:ring-2 focus:ring-[#003399]/15"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search filter"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1.5"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {/* Category Quick Links */}
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-500">
            <span>Browse Category Pages:</span>
            {CATEGORY_PAGES.map((cat) => (
              <a
                key={cat.slug}
                href={cat.path}
                onClick={(e) => {
                  e.preventDefault();
                  navigateTo(cat.path);
                }}
                className="font-medium text-slate-700 hover:text-[#003399] hover:underline underline-offset-4"
              >
                {cat.name}
              </a>
            ))}
          </div>

          {exactSearchedModelEntry && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#003399]/25 bg-[#003399]/[0.04] px-4 py-3 text-xs sm:text-sm">
              <span className="text-slate-800">
                Dedicated resetter guide &amp; troubleshooting page available for{' '}
                <strong className="font-mono text-slate-900">
                  Epson {exactSearchedModelEntry.model}
                </strong>
                .
              </span>
              <a
                href={exactSearchedModelEntry.path}
                onClick={(e) => {
                  e.preventDefault();
                  navigateTo(exactSearchedModelEntry.path);
                }}
                className="inline-flex items-center gap-1.5 font-semibold text-[#003399] hover:underline underline-offset-4 whitespace-nowrap"
              >
                Open Epson {exactSearchedModelEntry.model} Page
                <ArrowRight className="h-3.5 w-3.5" />
              </a>
            </div>
          )}

          {/* Catalog Grid */}
          {filteredCatalog.length === 0 ? (
            <div className="mt-8 rounded-xl border border-slate-200 bg-white p-8 sm:p-10 text-center">
              <p className="text-base font-semibold text-slate-900">
                No resetter package matched “{searchQuery}”
              </p>
              <p className="mt-2 text-sm text-slate-600 max-w-md mx-auto">
                You can still place a direct custom order for your exact Epson model below at KSh{' '}
                {RESETTER_PRICE_KSH} (resetter) or KSh {ANYDESK_RESET_PRICE_KSH} (AnyDesk remote).
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setActiveSeries('all');
                  }}
                  className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  Reset Filters
                </button>
                <button
                  type="button"
                  onClick={() => handleBookInForm(searchQuery, 'download')}
                  className="min-h-[44px] rounded-lg bg-[#003399] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#00287A] transition-colors"
                >
                  Order Custom Model
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-6 sm:mt-8 grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
              {filteredCatalog.map((pkg) => (
                <article
                  key={pkg.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 sm:p-6 transition-colors hover:border-slate-300"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="truncate">
                        {pkg.seriesLabel} · {pkg.osSupport}
                      </span>
                      {pkg.popular && (
                        <span className="font-medium text-[#003399] whitespace-nowrap shrink-0">
                          Most Requested
                        </span>
                      )}
                    </div>

                    <h3 className="mt-2 text-base sm:text-lg font-bold tracking-tight text-slate-900">
                      {pkg.title}
                    </h3>

                    <p className="mt-1.5 sm:mt-2 text-sm leading-relaxed text-slate-600">
                      {pkg.notes}
                    </p>

                    <div className="mt-3.5 sm:mt-4 border-t border-slate-100 pt-3">
                      <p className="text-xs text-slate-500 mb-1.5">
                        Supported Models (tap any model for its guide)
                      </p>
                      <div className="flex flex-wrap gap-x-2.5 gap-y-1 font-mono text-xs leading-relaxed">
                        {pkg.allSupportedModels.map((model) => {
                          const modelPath = getModelPath(model);
                          return (
                            <a
                              key={model}
                              href={modelPath}
                              onClick={(e) => {
                                e.preventDefault();
                                selectModelPage(model);
                              }}
                              className="text-slate-800 hover:text-[#003399] hover:underline underline-offset-4 transition-colors"
                            >
                              {model}
                            </a>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 sm:mt-6 flex flex-col sm:flex-row sm:items-end justify-between gap-3.5 sm:gap-4 border-t border-slate-100 pt-4">
                    <div className="flex items-baseline justify-between sm:block">
                      <span className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                        KSh {pkg.priceKsh}
                      </span>
                      <p className="text-xs text-slate-500">
                        Resetter · AnyDesk KSh {pkg.remoteResetKsh}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 sm:flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleAddToCart(pkg, pkg.primaryModels[0], 'download', true)
                        }
                        className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#003399] px-3.5 py-2.5 sm:py-2 text-xs font-medium text-white hover:bg-[#00287A] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#003399]"
                      >
                        Buy KSh {pkg.priceKsh}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedPackage(pkg);
                          void logUserActivity(auth.currentUser, {
                            action: 'package_open',
                            details: `Opened package details: ${pkg.title}`,
                            model: pkg.primaryModels[0],
                          });
                        }}
                        className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 sm:py-2 text-xs font-medium text-slate-900 hover:border-[#003399] hover:text-[#003399] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#003399]"
                      >
                        Models &amp; Remote
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}

          {/* Crawlable Supported Epson Model Index (Links to Dedicated SEO Pages) */}
          <div className="mt-10 sm:mt-12 border-t border-slate-200 pt-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Direct Model Quick Index ({allUniqueModels.length} Dedicated Epson Model Pages)
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Tap any model code to open its dedicated resetter page, instructions, and
                  download or remote reset option.
                </p>
              </div>
              <a
                href="/epson-model-resetters/"
                onClick={(e) => {
                  e.preventDefault();
                  navigateTo('/epson-model-resetters/');
                }}
                className="text-xs font-semibold text-[#003399] hover:underline underline-offset-4"
              >
                Full Model Directory
              </a>
            </div>
            <div
              className={`mt-3.5 flex flex-wrap gap-x-3 gap-y-2 text-xs transition-all ${
                showAllModelsMobile ? '' : 'max-h-32 overflow-hidden sm:max-h-none'
              }`}
            >
              {allUniqueModels.map((entry) => (
                <a
                  key={entry.slug}
                  href={entry.path}
                  onClick={(e) => {
                    e.preventDefault();
                    selectModelPage(entry.model);
                  }}
                  className="font-mono text-slate-600 hover:text-[#003399] hover:underline underline-offset-4 transition-colors"
                >
                  Epson {entry.model}
                </a>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowAllModelsMobile((prev) => !prev)}
              className="mt-3 sm:hidden inline-flex items-center text-xs font-semibold text-[#003399] hover:underline"
            >
              {showAllModelsMobile
                ? 'Show fewer models'
                : `Show all ${allUniqueModels.length} supported models`}
            </button>
          </div>
        </section>

        {/* Section 2: Interactive Error & Light Diagnostics */}
        <section id="diagnostics" className="border-y border-slate-200 bg-slate-50/80 py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl mb-10">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                Verify Your Error Before Resetting
              </h2>
              <p className="mt-2 text-[15px] text-slate-600">
                Not every flashing red light is a waste ink counter lock. Select the symptom
                matching your Epson printer to confirm whether AdjProg will resolve it.
              </p>
            </div>

            <DiagnosticPanel
              onJumpToCatalog={() => scrollToSection('catalog')}
              onJumpToRemote={() => handleBookInForm('', 'remote')}
            />
          </div>
        </section>

        {/* Section 3: Step-by-Step AdjProg Guide & Pre-Reset Checklist */}
        <section id="how-it-works" className="mx-auto max-w-6xl px-4 sm:px-6 py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-7">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                How to Run the Epson Adjustment Program
              </h2>
              <p className="mt-2 text-[15px] text-slate-600">
                Follow these six steps on a Windows PC connected via USB. The entire counter reset
                takes under three minutes once extracted.
              </p>

              <ol className="mt-8 divide-y divide-slate-200 border-t border-b border-slate-200">
                {RESET_STEPS.map((step) => (
                  <li key={step.number} className="py-5">
                    <div className="flex items-start gap-4">
                      <span className="font-mono text-sm font-bold text-[#003399] tabular-nums pt-0.5 shrink-0">
                        {step.number}
                      </span>
                      <div>
                        <h3 className="text-base font-semibold text-slate-900">{step.title}</h3>
                        <p className="mt-1.5 text-[15px] leading-relaxed text-slate-600">
                          {step.detail}
                        </p>
                        {step.caution && (
                          <p className="mt-2 text-xs font-medium text-amber-800">
                            Note: {step.caution}
                          </p>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <div className="lg:col-span-5 space-y-6">
              <ImageFrame
                src={GUIDE_IMAGE}
                alt="Close-up of Epson EcoTank front ink reservoirs and direct USB cable connection on a clean desk"
                aspectClass="aspect-[4/3]"
                fallbackTitle="Direct USB Cable & EcoTank Reservoir Setup"
              />

              {/* Interactive Pre-Reset Checklist */}
              <div className="rounded-xl border border-slate-200 bg-white p-6">
                <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100">
                  <h3 className="text-base font-bold text-slate-900">Pre-Reset Checklist</h3>
                  <span className="font-mono text-xs font-semibold text-slate-600 tabular-nums">
                    {completedChecklistCount}/{PRE_RESET_CHECKLIST.length} Ready
                  </span>
                </div>

                <ul className="mt-4 space-y-3">
                  {PRE_RESET_CHECKLIST.map((item) => {
                    const checked = Boolean(checkedItems[item.id]);
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => toggleChecklist(item.id)}
                          aria-pressed={checked}
                          className="flex w-full items-start gap-3 text-left group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#003399] rounded"
                        >
                          <span
                            className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
                              checked
                                ? 'border-[#003399] bg-[#003399] text-white'
                                : 'border-slate-300 bg-white group-hover:border-slate-400'
                            }`}
                          >
                            {checked && <Check className="h-3.5 w-3.5" />}
                          </span>
                          <span
                            className={`text-sm leading-snug ${
                              checked ? 'text-slate-400 line-through' : 'text-slate-700'
                            }`}
                          >
                            {item.label}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>

              {/* Hardware Pad Advisory */}
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-5">
                <div className="flex items-center gap-2 text-amber-900">
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                  <h3 className="text-sm font-bold">Physical Waste Ink Pad Advisory</h3>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-amber-950/85">
                  AdjProg resets the printer&apos;s internal software counter back to 0%, allowing
                  you to print again immediately. It does not empty the physical sponge pads inside
                  the chassis. After 1–2 software resets, clean or replace the waste ink pads—or fit
                  an external waste ink bottle—to prevent ink leaks onto your desk.
                </p>
              </div>
            </div>
          </div>
        </section>
          </>
        )}

        {/* Section 4: Remote Reset via AnyDesk & Direct Booking (Accessible on Home and All Model/SEO Pages) */}
        <section id="remote-reset" className="border-t border-slate-200 bg-white py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
              <div className="lg:col-span-5 space-y-6">
                <div>
                  <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                    Printer Resetter or AnyDesk Remote Reset
                  </h2>
                  <p className="mt-2.5 text-[15px] leading-relaxed text-slate-600">
                    Download the standalone AdjProg resetter for KSh {RESETTER_PRICE_KSH}, or have a
                    technician connect live via AnyDesk and clear the waste ink counter for KSh{' '}
                    {ANYDESK_RESET_PRICE_KSH}.
                  </p>
                </div>

                <ImageFrame
                  src={REMOTE_IMAGE}
                  alt="Technical support workstation with laptop and inkjet printer outputting a crisp CMYK color test page"
                  aspectClass="aspect-[4/3]"
                  fallbackTitle="AnyDesk Remote Reset Support Workstation"
                />

                <div className="grid grid-cols-2 gap-4 border-t border-slate-200 pt-5 text-sm">
                  <div>
                    <p className="font-semibold text-slate-900">Printer Resetter</p>
                    <p className="font-mono text-base font-bold text-[#003399] mt-1 tabular-nums">
                      KSh {RESETTER_PRICE_KSH}
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      Offline Windows AdjProg utility for unlimited resets on your PC.
                    </p>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-900">AnyDesk Remote Reset</p>
                    <p className="font-mono text-base font-bold text-[#003399] mt-1 tabular-nums">
                      KSh {ANYDESK_RESET_PRICE_KSH}
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      Guided live remote session where a technician clears the lockout for you.
                    </p>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7">
                <RemoteRequestForm
                  prefillModel={formPrefill.model}
                  prefillMode={formPrefill.mode}
                  currentUser={currentUser}
                  onOrderCreated={handleDirectOrderCreated}
                  onOpenOrdersDrawer={() => {
                    setDrawerTab('orders');
                    setDrawerOpen(true);
                  }}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Section 5: Frequently Asked Questions & Troubleshooting Knowledge Hub */}
        {isHomePage && (
          <>
            <FaqSection />
            <section className="border-t border-slate-200 bg-white py-14">
              <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-6">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                      Epson Support Guides &amp; Service Resources
                    </h2>
                    <p className="mt-1.5 text-sm text-slate-600">
                      Explore dedicated Epson Service resources for Service Required errors,
                      waste ink counter resets, Kenya AnyDesk remote help, and model walkthroughs.
                    </p>
                  </div>
                  <a
                    href="/blog/"
                    onClick={(e) => {
                      e.preventDefault();
                      navigateTo('/blog/');
                    }}
                    className="text-xs sm:text-sm font-semibold text-[#003399] hover:underline underline-offset-4"
                  >
                    Read All Troubleshooting Articles
                  </a>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  {SEO_LANDING_PAGES.map((pg) => (
                    <a
                      key={pg.slug}
                      href={pg.path}
                      onClick={(e) => {
                        e.preventDefault();
                        navigateTo(pg.path);
                      }}
                      className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 hover:border-[#003399] hover:bg-white transition-colors"
                    >
                      <p className="text-sm font-semibold text-slate-900">{pg.h1}</p>
                      <p className="mt-1.5 text-xs text-slate-600 line-clamp-2">{pg.lead}</p>
                    </a>
                  ))}
                </div>

                <div className="border-t border-slate-100 pt-5">
                  <p className="text-xs font-semibold text-slate-700 mb-2.5">
                    Featured Epson Reset &amp; Troubleshooting Articles
                  </p>
                  <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-600">
                    {BLOG_ARTICLES.map((art) => (
                      <a
                        key={art.slug}
                        href={art.path}
                        onClick={(e) => {
                          e.preventDefault();
                          navigateTo(art.path);
                        }}
                        className="hover:text-[#003399] hover:underline underline-offset-4"
                      >
                        {art.title}
                      </a>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      {/* Quiet Footer (Extra bottom clearance on mobile for sticky bottom thumb bar) */}
      <footer className="border-t border-slate-200 bg-[#F8FAFC] pt-10 pb-24 md:py-10">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-8">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="flex items-center gap-3">
              <img
                src={BRAND_LOGO}
                alt="Epson Service"
                className="h-10 w-10 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
              />
              <div>
                <p className="font-display text-base font-bold text-slate-900">
                  Epson Service · epsonservice.co.ke
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Independent Epson Adjustment Programs (KSh {RESETTER_PRICE_KSH}) &amp; AnyDesk Remote
                  Resets in Kenya (KSh {ANYDESK_RESET_PRICE_KSH})
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-3 text-xs font-medium text-slate-600">
              <a
                href="/#catalog"
                onClick={(e) => {
                  e.preventDefault();
                  navigateTo('/', '#catalog');
                }}
                className="hover:text-slate-900 transition-colors"
              >
                Catalog
              </a>
              <a
                href="/epson-model-resetters/"
                onClick={(e) => {
                  e.preventDefault();
                  navigateTo('/epson-model-resetters/');
                }}
                className="hover:text-slate-900 transition-colors"
              >
                All Models
              </a>
              <a
                href="/epson-reset-service-kenya/"
                onClick={(e) => {
                  e.preventDefault();
                  navigateTo('/epson-reset-service-kenya/');
                }}
                className="hover:text-slate-900 transition-colors"
              >
                Kenya Reset Service
              </a>
              <a
                href="/blog/"
                onClick={(e) => {
                  e.preventDefault();
                  navigateTo('/blog/');
                }}
                className="hover:text-slate-900 transition-colors"
              >
                Blog Guides
              </a>
              <button
                type="button"
                onClick={() => {
                  setDrawerTab('orders');
                  setDrawerOpen(true);
                }}
                className="hover:text-slate-900 transition-colors"
              >
                My Products ({accountOrders.length})
              </button>
              {isAdmin ? (
                <button
                  type="button"
                  onClick={() => setAdminOpen(true)}
                  className="font-semibold text-[#003399] hover:underline transition-colors"
                >
                  Admin Console
                </button>
              ) : currentUser ? (
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="hover:text-slate-900 transition-colors"
                >
                  Sign Out ({currentUser.email})
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleSignIn()}
                  className="hover:text-slate-900 transition-colors"
                >
                  Admin / Customer Sign In (Auth0)
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 border-t border-slate-200/80 pt-6 text-xs text-slate-600">
            <div>
              <p className="font-semibold text-slate-900 mb-2">Printer Series</p>
              <ul className="space-y-1.5">
                {CATEGORY_PAGES.map((c) => (
                  <li key={c.slug}>
                    <a
                      href={c.path}
                      onClick={(e) => {
                        e.preventDefault();
                        navigateTo(c.path);
                      }}
                      className="hover:text-[#003399] hover:underline"
                    >
                      {c.name}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="font-semibold text-slate-900 mb-2">Epson Error &amp; Software Guides</p>
              <ul className="space-y-1.5">
                {SEO_LANDING_PAGES.slice(0, 4).map((p) => (
                  <li key={p.slug}>
                    <a
                      href={p.path}
                      onClick={(e) => {
                        e.preventDefault();
                        navigateTo(p.path);
                      }}
                      className="hover:text-[#003399] hover:underline"
                    >
                      {p.h1}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="font-semibold text-slate-900 mb-2">Popular Epson Models</p>
              <div className="flex flex-wrap gap-x-3 gap-y-1.5 font-mono">
                {['L3210', 'L3250', 'L3110', 'L3150', 'L4160', 'L5190', 'L805', 'L1800', 'M200', 'ET-2720'].map(
                  (m) => (
                    <a
                      key={m}
                      href={getModelPath(m)}
                      onClick={(e) => {
                        e.preventDefault();
                        navigateTo(getModelPath(m));
                      }}
                      className="hover:text-[#003399] hover:underline"
                    >
                      Epson {m}
                    </a>
                  )
                )}
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-slate-500">
            <p>
              Epson and EcoTank are trademarks of Seiko Epson Corporation. Epson Service is an
              independent printer resetter and remote maintenance provider operated by Mwash Cyber.
            </p>
            <p className="tabular-nums">© {new Date().getFullYear()} Epson Service · epsonservice.co.ke</p>
          </div>
        </div>
      </footer>

      <ResetterModal
        pkg={selectedPackage}
        onClose={() => setSelectedPackage(null)}
        onNavigate={navigateTo}
        onAddToCart={handleAddToCart}
      />

      <CartCheckoutDrawer
        isOpen={drawerOpen}
        initialTab={drawerTab}
        onClose={() => setDrawerOpen(false)}
        cart={cart}
        orders={accountOrders}
        allResetters={allResetters}
        currentUser={currentUser}
        isAdmin={isAdmin}
        authError={authError}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onOpenAdmin={() => setAdminOpen(true)}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onCompleteOrder={handleCompleteCartOrder}
      />

      {isAdmin && currentUser?.email && (
        <AdminDashboardModal
          isOpen={adminOpen}
          adminEmail={currentUser.email}
          allResetters={allResetters}
          firestoreResetterIds={firestoreResetterIds}
          onClose={() => setAdminOpen(false)}
        />
      )}

      {/* Admin quick-access trigger when signed in as admin */}
      {isAdmin && (
        <button
          type="button"
          onClick={() => setAdminOpen(true)}
          className="fixed bottom-20 left-4 md:bottom-5 md:left-5 z-40 inline-flex h-11 items-center gap-2 rounded-full bg-slate-900 px-4 text-xs font-semibold text-white shadow-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
        >
          Admin Console
        </button>
      )}

      {/* Mobile-First Sticky Bottom Thumb Bar */}
      <nav
        aria-label="Mobile quick actions"
        className="md:hidden fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-xs px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgba(15,23,42,0.06)]"
      >
        <div className="grid grid-cols-4 gap-1">
          <a
            href="#catalog"
            className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-lg text-[11px] font-medium text-slate-700 active:bg-slate-100"
          >
            <Printer className="h-4 w-4 text-[#003399]" />
            <span>Catalog</span>
          </a>
          <a
            href="#how-it-works"
            className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-lg text-[11px] font-medium text-slate-700 active:bg-slate-100"
          >
            <BookOpen className="h-4 w-4 text-slate-600" />
            <span>Guide</span>
          </a>
          <button
            type="button"
            onClick={() => {
              setDrawerTab(
                cartItemCount > 0 ? 'cart' : accountOrders.length > 0 ? 'orders' : 'cart'
              );
              setDrawerOpen(true);
            }}
            className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-lg text-[11px] font-medium text-slate-700 active:bg-slate-100"
          >
            <ShoppingBag className="h-4 w-4 text-[#003399]" />
            <span className="tabular-nums">
              {cartItemCount > 0 ? `Cart (${cartItemCount})` : `Products (${accountOrders.length})`}
            </span>
          </button>
          <a
            href={buildWhatsAppChatUrl(
              'Hello, I need help with an Epson printer resetter or AnyDesk remote reset.'
            )}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() =>
              void logUserActivity(auth.currentUser, {
                action: 'whatsapp_chat',
                details: 'Tapped mobile sticky WhatsApp chat button',
              })
            }
            className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-lg bg-[#15803D] text-[11px] font-semibold text-white active:bg-[#166534]"
          >
            <MessageCircle className="h-4 w-4" />
            <span>WhatsApp</span>
          </a>
        </div>
      </nav>

      {/* Desktop Floating Chat with us WhatsApp Button */}
      <a
        href={buildWhatsAppChatUrl(
          'Hello, I need help with an Epson printer resetter or AnyDesk remote reset.'
        )}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat with us on WhatsApp"
        onClick={() =>
          void logUserActivity(auth.currentUser, {
            action: 'whatsapp_chat',
            details: 'Clicked desktop floating WhatsApp chat button',
          })
        }
        className="hidden md:inline-flex fixed bottom-5 right-5 z-40 h-11 items-center gap-2 rounded-full bg-[#15803D] px-4 text-sm font-semibold text-white shadow-lg hover:bg-[#166534] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D]"
      >
        <MessageCircle className="h-4 w-4 shrink-0" />
        Chat with us
      </a>
    </div>
  );
}
