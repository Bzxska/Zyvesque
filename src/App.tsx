import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { ZyvesqueNavbarLogo } from './components/ChromeMotifs';
import { DropCountdownBanner } from './components/DropCountdownBanner';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { LookbookSection } from './components/LookbookSection';
import { MobileBottomNav } from './components/MobileBottomNav';
import { PackageDealsSection } from './components/PackageDealsSection';
import { ProductGrid } from './components/ProductGrid';
import { SpaceBackdrop } from './components/SpaceBackdrop';
import {
  CustomTextsLayer,
  EditableText,
  VisualEditorProvider,
  type StorefrontView,
  useVisualEditor,
} from './components/VisualTextEditor';

import { DEFAULT_STORE_CONFIG } from './data/seedCatalog';
import {
  ACTIVE_FIREBASE_DATABASE_ID,
  ACTIVE_FIREBASE_PROJECT_ID,
  auth,
} from './firebase';
import {
  addAdminUserAdmin,
  checkIsAdmin,
  createBankTransferOrder,
  deleteOrderAdmin,
  deleteProductAdmin,
  deleteProductCostAdmin,
  expireOverdueOrdersAdmin,
  importStoreBackupAdmin,
  removeAdminUserAdmin,
  setProductCostAdmin,
  signInWithGoogle,
  signOutUser,
  subscribeAdminsAdmin,
  subscribeAllOrdersAdmin,
  subscribeProductCostsAdmin,
  subscribeProducts,
  subscribeStoreConfig,
  subscribeUserOrders,
  updateOrderStatusAdmin,
  updateStoreConfigAdmin,
  upsertProductAdmin,
} from './services/firestoreService';
import type {
  AdminUserRecord,
  CartItem,
  CheckoutFormInput,
  CustomTextBlock,
  Order,
  OrderStatus,
  Product,
  ProductBundle,
  ProductCategory,
  ProductCostMap,
  ProductSortOption,
  SiteContent,
  StoreCategory,
  StoreConfig,
  TextOffset,
  TextStyleOverride,
} from './types/store';
import {
  type StoreBackupSnapshot,
  BLUEPRINT_LIMITS,
  buildBundleCartItems,
  filterProducts,
  getFirstAvailableSize,
  getNextProductReleaseMs,
  getSizeStock,
  hasVisibleText,
  isOrderPaymentExpired,
  isProductReleased,
  loadCachedStoreConfig,
  loadLastStoreBackup,
  loadPersistedCart,
  mergeSiteContent,
  recommendSize,
  resolveProductCardDisplay,
  reconcileCartWithCatalog,
  resolveStoreCategories,
  resolveStoreSizeCharts,
  saveCachedStoreConfig,
  saveLastStoreBackup,
  savePersistedCart,
  sortProductsByOption,
} from './utils/storeLogic';

const AdminDashboard = lazy(() =>
  import('./components/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const CollectionPage = lazy(() =>
  import('./components/CollectionPage').then((m) => ({ default: m.CollectionPage }))
);
const SizingPage = lazy(() =>
  import('./components/SizingPage').then((m) => ({ default: m.SizingPage }))
);
const ProductModal = lazy(() =>
  import('./components/ProductModal').then((m) => ({ default: m.ProductModal }))
);
const BundleModal = lazy(() =>
  import('./components/BundleModal').then((m) => ({ default: m.BundleModal }))
);
const CartDrawer = lazy(() =>
  import('./components/CartDrawer').then((m) => ({ default: m.CartDrawer }))
);
const OrderTrackerModal = lazy(() =>
  import('./components/OrderTrackerModal').then((m) => ({ default: m.OrderTrackerModal }))
);

function RouteLoadingFallback() {
  return (
    <div className="flex min-h-[55vh] items-center justify-center px-6">
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#8E82FA]/30 border-t-[#A9A0FF]" />
        <p className="font-mono-data text-[11px] tracking-[0.14em] text-[#9B9BC2] uppercase">
          Ачаалж байна…
        </p>
      </div>
    </div>
  );
}

function normalizedPathname(): string {
  return window.location.pathname.replace(/\/+$/, '').toLowerCase() || '/';
}

function isAdminLocation(): boolean {
  const path = normalizedPathname();
  const hash = window.location.hash.replace(/\/+$/, '').toLowerCase();
  return (
    path === '/admin' ||
    path.startsWith('/admin/') ||
    hash === '#admin' ||
    hash === '#/admin'
  );
}

function isCollectionLocation(): boolean {
  const path = normalizedPathname();
  return path === '/collection' || window.location.hash === '#collection-page';
}

function isSizingLocation(): boolean {
  const path = normalizedPathname();
  return path === '/sizing' || window.location.hash === '#sizing-page';
}

function readUrlParam(key: string): string {
  try {
    return new URLSearchParams(window.location.search).get(key)?.trim() ?? '';
  } catch {
    return '';
  }
}

function resolveViewFromLocation(): 'store' | 'collection' | 'sizing' | 'admin' {
  if (isAdminLocation()) return 'admin';
  if (isCollectionLocation()) return 'collection';
  if (isSizingLocation()) return 'sizing';
  const viewParam = readUrlParam('view').toLowerCase();
  if (viewParam === 'admin') return 'admin';
  if (viewParam === 'collection') return 'collection';
  if (viewParam === 'sizing') return 'sizing';
  if (readUrlParam('c') || readUrlParam('cat')) return 'collection';
  return 'store';
}

function updateUrlQueryParams(updates: Record<string, string | null>, mode: 'replace' | 'push' = 'replace'): void {
  const url = new URL(window.location.href);
  for (const [key, value] of Object.entries(updates)) {
    if (!value || value === 'All') {
      url.searchParams.delete(key);
    } else {
      url.searchParams.set(key, value);
    }
  }
  const next = `${url.pathname}${url.search}${url.hash}`;
  if (mode === 'push') {
    window.history.pushState({}, '', next);
  } else {
    window.history.replaceState({}, '', next);
  }
}

export default function App() {
  const [view, setView] = useState<'store' | 'collection' | 'sizing' | 'admin'>(() =>
    resolveViewFromLocation()
  );
  const [isVisualEditMode, setIsVisualEditMode] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [adminChecking, setAdminChecking] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Storefront data (live Firestore only — no template catalog fallback)
  const [products, setProducts] = useState<Product[]>([]);
  const [productsSynced, setProductsSynced] = useState(false);
  const [dropClockMs, setDropClockMs] = useState(() => Date.now());
  const [storeConfig, setStoreConfig] = useState<StoreConfig>(
    () =>
      loadCachedStoreConfig(ACTIVE_FIREBASE_PROJECT_ID, ACTIVE_FIREBASE_DATABASE_ID) ??
      DEFAULT_STORE_CONFIG
  );
  const [storeConfigExistsInDb, setStoreConfigExistsInDb] = useState<boolean | null>(null);
  const [previousProjectBackup, setPreviousProjectBackup] = useState<StoreBackupSnapshot | null>(
    () => loadLastStoreBackup()
  );
  const [selectedCategory, setSelectedCategory] = useState<'All' | ProductCategory>(() => {
    const raw = readUrlParam('cat');
    return raw ? (raw as ProductCategory) : 'All';
  });
  const [selectedCollectionId, setSelectedCollectionId] = useState<'All' | string>(() => {
    return readUrlParam('c') || 'All';
  });
  const [sortBy, setSortBy] = useState<ProductSortOption>('featured');
  const [searchQuery, setSearchQuery] = useState('');
  const [inspectedProduct, setInspectedProduct] = useState<Product | null>(null);
  const [inspectedBundle, setInspectedBundle] = useState<ProductBundle | null>(null);
  const hydratedDeepLinkRef = useRef(false);

  // Sizing profile state
  const [heightCm, setHeightCm] = useState(175);
  const [weightKg, setWeightKg] = useState(70);

  // Cart & Modals (persisted to localStorage)
  const [cart, setCart] = useState<CartItem[]>(() => loadPersistedCart());
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isTrackerOpen, setIsTrackerOpen] = useState(false);
  const [bagToast, setBagToast] = useState<string | null>(null);

  // Orders & Admin Records
  const [userOrders, setUserOrders] = useState<Order[]>([]);
  const [adminOrders, setAdminOrders] = useState<Order[]>([]);
  const [adminUsers, setAdminUsers] = useState<AdminUserRecord[]>([]);
  const [productCosts, setProductCosts] = useState<ProductCostMap>({});
  const [localSessionOrders, setLocalSessionOrders] = useState<Order[]>([]);

  useEffect(() => {
    const syncRoute = () => {
      setView(resolveViewFromLocation());
      const cParam = readUrlParam('c');
      const catParam = readUrlParam('cat');
      setSelectedCollectionId(cParam || 'All');
      setSelectedCategory(catParam ? (catParam as ProductCategory) : 'All');
    };
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, []);

  // Hydrate shared deep links (?product=<id|sku>, ?bundle=<id>) once catalog loads
  useEffect(() => {
    if (!productsSynced || hydratedDeepLinkRef.current) return;
    hydratedDeepLinkRef.current = true;
    const productParam = readUrlParam('product').toLowerCase();
    if (productParam) {
      const match = products.find(
        (p) => p.id.toLowerCase() === productParam || p.sku.toLowerCase() === productParam
      );
      if (match) setInspectedProduct(match);
    }
    const bundleParam = readUrlParam('bundle').toLowerCase();
    if (bundleParam && storeConfig.bundles) {
      const matchBundle = storeConfig.bundles.find((b) => b.id.toLowerCase() === bundleParam && b.active);
      if (matchBundle) setInspectedBundle(matchBundle);
    }
  }, [productsSynced, products, storeConfig.bundles]);

  // Keep document.title and canonical / og:url synced for SEO and clean browser tabs
  useEffect(() => {
    const title =
      view === 'admin'
        ? 'Админ самбар — Zyvesque Garments'
        : view === 'sizing'
        ? 'Хэмжээний заавар — Zyvesque Garments'
        : view === 'collection'
        ? 'Midnight Collection & Бүх цуглуулга — Zyvesque Garments'
        : 'Zyvesque Garments — Midnight Collection & Streetwear';
    document.title = title;

    const currentUrl = `${window.location.origin}${window.location.pathname}${window.location.search}`;
    const ogUrl = document.querySelector('meta[property="og:url"]');
    if (ogUrl) ogUrl.setAttribute('content', currentUrl);
    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical) canonical.setAttribute('href', currentUrl);
  }, [view, selectedCollectionId, selectedCategory]);

  const handleSelectCategorySynced = useCallback((cat: 'All' | ProductCategory) => {
    setSelectedCategory(cat);
    if (window.location.pathname === '/collection' || readUrlParam('cat')) {
      updateUrlQueryParams({ cat: cat === 'All' ? null : cat });
    }
  }, []);

  const handleSelectCollectionSynced = useCallback((collectionId: 'All' | string) => {
    setSelectedCollectionId(collectionId);
    if (window.location.pathname === '/collection' || readUrlParam('c')) {
      updateUrlQueryParams({ c: collectionId === 'All' ? null : collectionId });
    }
  }, []);

  const handleInspectProductSynced = useCallback((product: Product | null) => {
    setInspectedProduct(product);
    updateUrlQueryParams({ product: product ? product.id : null });
  }, []);

  const handleInspectBundleSynced = useCallback((bundle: ProductBundle | null) => {
    setInspectedBundle(bundle);
    updateUrlQueryParams({ bundle: bundle ? bundle.id : null });
  }, []);

  useEffect(() => {
    let active = true;
    const unsubAuth = onAuthStateChanged(auth, async (nextUser) => {
      if (!active) return;
      setUser(nextUser);
      if (nextUser) {
        setAdminChecking(true);
        try {
          const adminFlag = await checkIsAdmin(nextUser);
          if (active) setIsAdmin(adminFlag);
        } catch {
          if (active) setIsAdmin(false);
        } finally {
          if (active) {
            setAdminChecking(false);
            setAuthReady(true);
          }
        }
      } else {
        setIsAdmin(false);
        setAdminChecking(false);
        setAuthReady(true);
      }
    });
    return () => {
      active = false;
      unsubAuth();
    };
  }, []);

  // Public catalog & bank config listeners (live Firestore database only)
  useEffect(() => {
    const unsubProducts = subscribeProducts(
      (list) => {
        setProducts(list);
        setProductsSynced(true);
      },
      () => {
        setProductsSynced(true);
      }
    );
    const unsubConfig = subscribeStoreConfig(
      (cfg, existsInDb) => {
        setStoreConfig(cfg);
        setStoreConfigExistsInDb(existsInDb);
        if (existsInDb) {
          saveCachedStoreConfig(ACTIVE_FIREBASE_PROJECT_ID, ACTIVE_FIREBASE_DATABASE_ID, cfg);
        }
      },
      () => {
        setStoreConfigExistsInDb(false);
      }
    );
    return () => {
      unsubProducts();
      unsubConfig();
    };
  }, []);

  // Keep a local recovery snapshot whenever live database data exists (helps when switching Firebase projects)
  useEffect(() => {
    if (!productsSynced) return;
    if (!storeConfigExistsInDb && products.length === 0) return;
    const snap: StoreBackupSnapshot = {
      version: 1,
      savedAt: new Date().toISOString(),
      projectId: ACTIVE_FIREBASE_PROJECT_ID,
      databaseId: ACTIVE_FIREBASE_DATABASE_ID,
      storeConfig,
      products,
      ...(Object.keys(productCosts).length > 0 ? { productCosts } : {}),
    };
    saveLastStoreBackup(snap);
    setPreviousProjectBackup(snap);
  }, [productsSynced, storeConfigExistsInDb, storeConfig, products, productCosts]);

  // Scheduled drop auto-unlock timer (triggers exact instant releaseAt passes)
  useEffect(() => {
    const nextReleaseMs = getNextProductReleaseMs(products, dropClockMs);
    let timerId: number | undefined;
    if (nextReleaseMs !== null) {
      const delay = Math.min(Math.max(500, nextReleaseMs - Date.now() + 250), 2_147_483_647);
      timerId = window.setTimeout(() => {
        setDropClockMs(Date.now());
      }, delay);
    }
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        setDropClockMs(Date.now());
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      if (timerId !== undefined) window.clearTimeout(timerId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [products, dropClockMs]);

  // Persist shopping cart to localStorage across refreshes and bank-app switches
  useEffect(() => {
    savePersistedCart(cart);
  }, [cart]);

  // Reconcile persisted cart against live catalog stock, prices, bundles, and release status
  useEffect(() => {
    if (!productsSynced) return;
    setCart((prev) => {
      if (prev.length === 0) return prev;
      const next = reconcileCartWithCatalog(
        prev,
        products,
        dropClockMs,
        storeConfigExistsInDb ? storeConfig.bundles : undefined
      );
      if (next.length === prev.length) {
        const unchanged = next.every(
          (item, idx) =>
            item.productId === prev[idx].productId &&
            item.size === prev[idx].size &&
            item.quantity === prev[idx].quantity &&
            item.unitPrice === prev[idx].unitPrice &&
            item.originalUnitPrice === prev[idx].originalUnitPrice &&
            item.name === prev[idx].name &&
            item.bundleName === prev[idx].bundleName &&
            item.imageUrl === prev[idx].imageUrl
        );
        if (unchanged) return prev;
      }
      return next;
    });
  }, [products, productsSynced, dropClockMs, storeConfig.bundles, storeConfigExistsInDb]);

  // Authenticated customer orders listener
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) {
      setUserOrders([]);
      return;
    }
    const unsub = subscribeUserOrders(
      user.uid,
      (orders) => setUserOrders(orders),
      () => setUserOrders([])
    );
    return () => unsub();
  }, [authReady, user]);

  // Authenticated admin listeners (all orders + delegated admins + product costs)
  useEffect(() => {
    if (!authReady || !user || !isAdmin) {
      setAdminOrders([]);
      setAdminUsers([]);
      setProductCosts({});
      return;
    }
    const unsubOrders = subscribeAllOrdersAdmin(
      (orders) => setAdminOrders(orders),
      () => setAdminOrders([])
    );
    const unsubAdmins = subscribeAdminsAdmin(
      (list) => setAdminUsers(list),
      () => setAdminUsers([])
    );
    const unsubCosts = subscribeProductCostsAdmin(
      (costs) => setProductCosts(costs),
      () => setProductCosts({})
    );
    return () => {
      unsubOrders();
      unsubAdmins();
      unsubCosts();
    };
  }, [authReady, user, isAdmin]);

  // Automatic background sweep: cancel expired unpaid orders & restore reserved stock
  useEffect(() => {
    if (!authReady || !user || !isAdmin || adminOrders.length === 0) return;
    let active = true;
    let running = false;

    const runSweep = async () => {
      if (!active || running) return;
      const now = Date.now();
      const hasOverdue = adminOrders.some((order) => isOrderPaymentExpired(order, now));
      if (!hasOverdue) return;
      running = true;
      try {
        const count = await expireOverdueOrdersAdmin(adminOrders, now);
        if (active && count > 0) {
          setBagToast(`Хугацаа дууссан ${count} захиалгыг автоматаар цуцалж, нөөцийг буцаалаа`);
          setTimeout(() => setBagToast(null), 3500);
        }
      } finally {
        running = false;
      }
    };

    void runSweep();
    const intervalId = window.setInterval(() => {
      void runSweep();
    }, 30_000);

    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [authReady, user, isAdmin, adminOrders]);

  const openCollectionPage = () => {
    if (window.location.pathname !== '/collection') {
      window.history.pushState({}, '', '/collection');
    }
    setView('collection');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openSizingPage = () => {
    if (window.location.pathname !== '/sizing') {
      window.history.pushState({}, '', '/sizing');
    }
    setView('sizing');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const backToStorefront = (sectionId?: string) => {
    const wasNotStore = view !== 'store';
    if (window.location.pathname !== '/' || window.location.hash) {
      window.history.pushState({}, '', '/');
    }
    setView('store');
    if (sectionId) {
      if (wasNotStore) {
        setTimeout(() => {
          document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
        }, 60);
      } else {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const siteContent = useMemo(
    () => mergeSiteContent(storeConfig.siteContent),
    [storeConfig.siteContent]
  );

  const storeCategories = useMemo(
    () => resolveStoreCategories(storeConfig),
    [storeConfig]
  );

  useEffect(() => {
    if (
      selectedCategory !== 'All' &&
      !storeCategories.some((c) => c.id === selectedCategory)
    ) {
      setSelectedCategory('All');
    }
  }, [selectedCategory, storeCategories]);

  const sizeRecommendation = useMemo(
    () => recommendSize(heightCm, weightKg, 'oversized', resolveStoreSizeCharts(storeConfig)),
    [heightCm, weightKg, storeConfig]
  );

  const releasedActiveProducts = useMemo(
    () => products.filter((p) => p.active && isProductReleased(p, dropClockMs)),
    [products, dropClockMs]
  );

  const visibleProducts = useMemo(() => {
    const filtered = filterProducts(products, {
      category: selectedCategory,
      query: searchQuery,
      nowMs: dropClockMs,
    });
    return sortProductsByOption(filtered, sortBy);
  }, [products, selectedCategory, searchQuery, sortBy, dropClockMs]);

  const cartCount = useMemo(
    () => cart.reduce((acc, item) => acc + item.quantity, 0),
    [cart]
  );

  const combinedCustomerOrders = useMemo(() => {
    const map = new Map<string, Order>();
    for (const o of localSessionOrders) map.set(o.id, o);
    for (const o of userOrders) map.set(o.id, o);
    return Array.from(map.values()).sort((a, b) => b.createdAtMs - a.createdAtMs);
  }, [localSessionOrders, userOrders]);

  const handleAddToBag = (product: Product, size: string, quantity = 1) => {
    const requestedQty = Math.max(1, Math.floor(Number(quantity) || 1));
    const isUnlimited = Boolean(product.unlimitedStock);
    const maxForSize = isUnlimited ? Number.MAX_SAFE_INTEGER : getSizeStock(product, size);
    if (!isUnlimited && maxForSize <= 0) {
      setBagToast(`${product.name} (${size}) размер дууссан байна`);
      setTimeout(() => setBagToast(null), 2400);
      return;
    }
    const currentQty =
      cart.find((item) => item.productId === product.id && item.size === size)?.quantity ?? 0;
    const remainingCanAdd = isUnlimited ? requestedQty : Math.max(0, maxForSize - currentQty);
    if (!isUnlimited && remainingCanAdd <= 0) {
      setBagToast(`${product.name} (${size}) хамгийн ихдээ ${maxForSize} ширхэг үлдсэн байна`);
      setTimeout(() => setBagToast(null), 2400);
      return;
    }

    const qtyToAdd = isUnlimited ? requestedQty : Math.min(requestedQty, remainingCanAdd);

    setCart((prev) => {
      const idx = prev.findIndex(
        (item) => item.productId === product.id && item.size === size
      );
      if (idx >= 0) {
        const next = [...prev];
        const nextQty = isUnlimited
          ? Math.min(100, next[idx].quantity + qtyToAdd)
          : Math.min(maxForSize, next[idx].quantity + qtyToAdd);
        next[idx] = { ...next[idx], quantity: nextQty };
        return next;
      }
      return [
        ...prev,
        {
          productId: product.id,
          sku: product.sku,
          name: product.name,
          category: product.category,
          garmentType: product.garmentType,
          motifType: product.motifType,
          imageUrl: product.imageUrl,
          size,
          unitPrice: product.price,
          quantity: qtyToAdd,
        },
      ];
    });
    const qtySuffix = qtyToAdd > 1 ? ` × ${qtyToAdd}` : '';
    const cappedNote =
      !isUnlimited && qtyToAdd < requestedQty ? ` (нийт үлдэгдэл: ${maxForSize}ш)` : '';
    setBagToast(`${product.name} (${size})${qtySuffix} сагсанд нэмэгдлээ${cappedNote}`);
    setTimeout(() => setBagToast(null), 2600);
  };

  const handleUpdateQty = (productId: string, size: string, delta: number) => {
    if (delta > 0) {
      const product = products.find((p) => p.id === productId);
      const current = cart.find((c) => c.productId === productId && c.size === size);
      if (product && current && !product.unlimitedStock) {
        const maxForSize = getSizeStock(product, size);
        if (current.quantity + delta > maxForSize) {
          setBagToast(`${product.name} (${size}) үлдэгдэл: ${maxForSize} ширхэг`);
          setTimeout(() => setBagToast(null), 2400);
          return;
        }
      }
    }
    setCart((prev) =>
      prev
        .map((item) =>
          item.productId === productId && item.size === size
            ? { ...item, quantity: Math.min(100, item.quantity + delta) }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveItem = (productId: string, size: string) => {
    setCart((prev) =>
      prev.filter(
        (item) => !(item.productId === productId && item.size === size && !item.bundleInstanceId)
      )
    );
  };

  const handleAddBundleToBag = (
    bundle: ProductBundle,
    selections: Array<{ product: Product; size: string; quantity: number }>
  ) => {
    if (cart.length + selections.length > BLUEPRINT_LIMITS.maxLineItems) {
      setBagToast(`Нэг захиалгад хамгийн ихдээ ${BLUEPRINT_LIMITS.maxLineItems} мөр бараа багтана`);
      setTimeout(() => setBagToast(null), 2800);
      return;
    }
    // Check live stock across existing cart + new bundle selections
    for (const sel of selections) {
      if (sel.product.unlimitedStock) continue;
      const avail = getSizeStock(sel.product, sel.size);
      const alreadyInCart = cart
        .filter((it) => it.productId === sel.product.id && it.size === sel.size)
        .reduce((sum, it) => sum + it.quantity, 0);
      if (alreadyInCart + sel.quantity > avail) {
        setBagToast(
          `«${sel.product.name}» (${sel.size}) үлдэгдэл хүрэлцэхгүй байна (бэлэн: ${avail}ш)`
        );
        setTimeout(() => setBagToast(null), 2800);
        return;
      }
    }
    const bundleItems = buildBundleCartItems(bundle, selections);
    setCart((prev) => [...prev, ...bundleItems]);
    setBagToast(`«${bundle.name}» багц сагсанд нэмэгдлээ`);
    setTimeout(() => setBagToast(null), 2600);
    setIsCartOpen(true);
  };

  const handleRemoveBundle = (bundleInstanceId: string) => {
    setCart((prev) => prev.filter((item) => item.bundleInstanceId !== bundleInstanceId));
  };

  const handleSignInGoogle = async (): Promise<User | null> => {
    setAuthError(null);
    setAdminChecking(true);
    try {
      const signedInUser = await signInWithGoogle();
      setUser(signedInUser);
      const adminFlag = await checkIsAdmin(signedInUser);
      setIsAdmin(adminFlag);
      setAuthReady(true);
      const label = signedInUser.displayName?.split(' ')[0] || signedInUser.email || 'Хэрэглэгч';
      setBagToast(`${label} — амжилттай нэвтэрлээ`);
      setTimeout(() => setBagToast(null), 2600);
      return signedInUser;
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err ? String((err as { code: unknown }).code) : '';
      if (code === 'auth/unauthorized-domain') {
        const host = window.location.hostname;
        setAuthError(
          `Энэ домэйн (${host}) Firebase Auth зөвшөөрөгдсөн домэйн жагсаалтад ороогүй байна. Firebase Console → Authentication → Settings → Authorized domains хэсэгт «${host}»-г нэмнэ үү.`
        );
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Хөтчийн pop-up цонх хаагдсан байна. Pop-up зөвшөөрөөд дахин оролдоно уу.');
      } else if (code === 'auth/operation-not-allowed') {
        setAuthError(
          'Firebase төсөл дээр Google нэвтрэлт идэвхжээгүй байна. Firebase Console → Authentication → Sign-in method хэсгээс Google-г идэвхжүүлнэ үү.'
        );
      } else if (code === 'auth/network-request-failed') {
        setAuthError('Интернэт холболтын алдаа гарлаа. Холболтоо шалгаад дахин оролдоно уу.');
      } else if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        const detail =
          code || (err instanceof Error ? err.message : 'Тодорхойгүй алдаа');
        setAuthError(`Нэвтрэхэд алдаа гарлаа (${detail}).`);
      }
      return null;
    } finally {
      setAdminChecking(false);
    }
  };

  const handleSignOut = async (): Promise<void> => {
    setAuthError(null);
    await signOutUser();
    setUser(null);
    setIsAdmin(false);
    setBagToast('Бүртгэлээс гарлаа');
    setTimeout(() => setBagToast(null), 2200);
  };

  const handleSwitchGoogleAccount = async (): Promise<void> => {
    setAuthError(null);
    await signOutUser();
    setUser(null);
    setIsAdmin(false);
    await handleSignInGoogle();
  };

  const handleSubmitOrder = async (form: CheckoutFormInput): Promise<Order> => {
    const created = await createBankTransferOrder({
      user,
      cart,
      form,
      config: storeConfig,
    });
    if (!user || !user.emailVerified) {
      setLocalSessionOrders((prev) => [created, ...prev]);
    }
    setCart([]);
    return created;
  };

  const handleAdminUpdateOrderStatus = async (
    orderId: string,
    status: OrderStatus,
    adminNotes?: string
  ): Promise<{ stockAction: 'deducted' | 'restored' | 'none' }> => {
    return updateOrderStatusAdmin({
      orderId,
      status,
      adminEmail: user?.email ?? 'admin',
      adminNotes,
    });
  };

  const handleAdminUpsertProduct = async (product: Product, isNew: boolean) => {
    await upsertProductAdmin(product, isNew);
  };

  const handleAdminSaveProductCost = async (productId: string, costPrice: number | null) => {
    if (costPrice === null) {
      await deleteProductCostAdmin(productId);
    } else {
      await setProductCostAdmin(productId, costPrice);
    }
  };

  const handleAdminUpdateStoreConfig = async (nextConfig: StoreConfig) => {
    await updateStoreConfigAdmin(nextConfig);
  };

  const handleEnterVisualEditor = () => {
    setIsVisualEditMode(true);
    backToStorefront();
  };

  const handleSaveVisualEdits = async (
    nextContent: SiteContent,
    nextOffsets?: Record<string, TextOffset>,
    nextStyles?: Record<string, TextStyleOverride>,
    nextCustomTexts?: CustomTextBlock[]
  ) => {
    const updatedCategories = storeCategories.map((c) => {
      if (c.id === 'Outerwear') return { ...c, label: nextContent.categoryOuterwearLabel };
      if (c.id === 'Hoodies') return { ...c, label: nextContent.categoryHoodiesLabel };
      if (c.id === 'Tees') return { ...c, label: nextContent.categoryTeesLabel };
      if (c.id === 'Bottoms') return { ...c, label: nextContent.categoryBottomsLabel };
      if (c.id === 'Accessories') return { ...c, label: nextContent.categoryAccessoriesLabel };
      return c;
    });
    await updateStoreConfigAdmin({
      ...storeConfig,
      categories: updatedCategories,
      siteContent: nextContent,
      textOffsets: nextOffsets,
      textStyles: nextStyles,
      customTexts: nextCustomTexts,
    });
  };

  const handleExitVisualEditorToAdmin = () => {
    setIsVisualEditMode(false);
    if (window.location.pathname !== '/admin') {
      window.history.pushState({}, '', '/admin');
    }
    setView('admin');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSwitchVisualView = (nextView: StorefrontView) => {
    if (nextView === 'collection') openCollectionPage();
    else if (nextView === 'sizing') openSizingPage();
    else backToStorefront();
  };

  if (view === 'admin') {
    return (
      <Suspense fallback={<RouteLoadingFallback />}>
        <AdminDashboard
          user={user}
          isAdmin={isAdmin}
          authReady={authReady}
          adminChecking={adminChecking}
          authError={authError}
          adminOrders={adminOrders}
          products={products}
          storeConfig={storeConfig}
          storeConfigExistsInDb={storeConfigExistsInDb}
          previousProjectBackup={
            previousProjectBackup &&
            (previousProjectBackup.projectId !== ACTIVE_FIREBASE_PROJECT_ID ||
              previousProjectBackup.databaseId !== ACTIVE_FIREBASE_DATABASE_ID)
              ? previousProjectBackup
              : null
          }
          adminUsers={adminUsers}
          productCosts={productCosts}
          onSignInGoogle={handleSignInGoogle}
          onSignOut={handleSignOut}
          onSwitchAccount={handleSwitchGoogleAccount}
          onBackToStore={() => {
            setIsVisualEditMode(false);
            backToStorefront();
          }}
          onEnterVisualEditor={handleEnterVisualEditor}
          onUpdateOrderStatus={handleAdminUpdateOrderStatus}
          onDeleteOrder={deleteOrderAdmin}
          onUpsertProduct={handleAdminUpsertProduct}
          onSaveProductCost={handleAdminSaveProductCost}
          onDeleteProduct={deleteProductAdmin}
          onImportStoreBackup={importStoreBackupAdmin}
          onUpdateStoreConfig={handleAdminUpdateStoreConfig}
          onAddAdminUser={addAdminUserAdmin}
          onRemoveAdminUser={removeAdminUserAdmin}
        />
      </Suspense>
    );
  }

  return (
    <VisualEditorProvider
      isEditMode={Boolean(isVisualEditMode && authReady && user && isAdmin)}
      storeConfig={storeConfig}
      committedSiteContent={siteContent}
      currentView={view === 'collection' ? 'collection' : view === 'sizing' ? 'sizing' : 'store'}
      onSwitchView={handleSwitchVisualView}
      onSave={handleSaveVisualEdits}
      onExitToAdmin={handleExitVisualEditorToAdmin}
    >
      <StorefrontShell
        view={view}
        products={releasedActiveProducts}
        visibleProducts={visibleProducts}
        storeConfig={storeConfig}
        storeCategories={storeCategories}
        selectedCategory={selectedCategory}
        selectedCollectionId={selectedCollectionId}
        sortBy={sortBy}
        searchQuery={searchQuery}
        cart={cart}
        cartCount={cartCount}
        inspectedProduct={inspectedProduct}
        inspectedBundle={inspectedBundle}
        heightCm={heightCm}
        weightKg={weightKg}
        sizeRecommendation={sizeRecommendation}
        isCartOpen={isCartOpen}
        isTrackerOpen={isTrackerOpen}
        bagToast={bagToast}
        user={user}
        isAdmin={isAdmin}
        authError={authError}
        combinedCustomerOrders={combinedCustomerOrders}
        onSelectCategory={handleSelectCategorySynced}
        onSelectCollection={handleSelectCollectionSynced}
        onSortChange={setSortBy}
        onSearchChange={setSearchQuery}
        onInspectProduct={handleInspectProductSynced}
        onInspectBundle={handleInspectBundleSynced}
        onQuickAdd={(p) => handleAddToBag(p, getFirstAvailableSize(p))}
        onAddToBag={handleAddToBag}
        onAddBundleToBag={handleAddBundleToBag}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onRemoveBundle={handleRemoveBundle}
        onChangeHeight={setHeightCm}
        onChangeWeight={setWeightKg}
        onOpenCart={() => setIsCartOpen(true)}
        onCloseCart={() => setIsCartOpen(false)}
        onOpenTracker={() => setIsTrackerOpen(true)}
        onCloseTracker={() => setIsTrackerOpen(false)}
        onOpenCollectionPage={openCollectionPage}
        onOpenSizingPage={openSizingPage}
        onOpenAdmin={handleExitVisualEditorToAdmin}
        onBackHome={backToStorefront}
        onSignInGoogle={handleSignInGoogle}
        onSignOut={handleSignOut}
        onDismissAuthError={() => setAuthError(null)}
        onSubmitOrder={handleSubmitOrder}
      />
    </VisualEditorProvider>
  );
}

interface StorefrontShellProps {
  view: 'store' | 'collection' | 'sizing';
  products: Product[];
  visibleProducts: Product[];
  storeConfig: StoreConfig;
  storeCategories: StoreCategory[];
  selectedCategory: 'All' | ProductCategory;
  selectedCollectionId: 'All' | string;
  sortBy: ProductSortOption;
  searchQuery: string;
  cart: CartItem[];
  cartCount: number;
  inspectedProduct: Product | null;
  inspectedBundle: ProductBundle | null;
  heightCm: number;
  weightKg: number;
  sizeRecommendation: ReturnType<typeof recommendSize>;
  isCartOpen: boolean;
  isTrackerOpen: boolean;
  bagToast: string | null;
  user: User | null;
  isAdmin: boolean;
  authError: string | null;
  combinedCustomerOrders: Order[];
  onSelectCategory: (cat: 'All' | ProductCategory) => void;
  onSelectCollection: (collectionId: 'All' | string) => void;
  onSortChange: (sort: ProductSortOption) => void;
  onSearchChange: (q: string) => void;
  onInspectProduct: (p: Product | null) => void;
  onInspectBundle: (b: ProductBundle | null) => void;
  onQuickAdd: (p: Product) => void;
  onAddToBag: (p: Product, size: string, quantity?: number) => void;
  onAddBundleToBag: (
    bundle: ProductBundle,
    selections: Array<{ product: Product; size: string; quantity: number }>
  ) => void;
  onUpdateQty: (productId: string, size: string, delta: number) => void;
  onRemoveItem: (productId: string, size: string) => void;
  onRemoveBundle: (bundleInstanceId: string) => void;
  onChangeHeight: (h: number) => void;
  onChangeWeight: (w: number) => void;
  onOpenCart: () => void;
  onCloseCart: () => void;
  onOpenTracker: () => void;
  onCloseTracker: () => void;
  onOpenCollectionPage: () => void;
  onOpenSizingPage: () => void;
  onOpenAdmin: () => void;
  onBackHome: (sectionId?: string) => void;
  onSignInGoogle: () => Promise<User | null>;
  onSignOut: () => Promise<void>;
  onDismissAuthError: () => void;
  onSubmitOrder: (form: CheckoutFormInput) => Promise<Order>;
}

function StorefrontShell({
  view,
  products,
  visibleProducts,
  storeConfig,
  storeCategories,
  selectedCategory,
  selectedCollectionId,
  sortBy,
  searchQuery,
  cart,
  cartCount,
  inspectedProduct,
  inspectedBundle,
  heightCm,
  weightKg,
  sizeRecommendation,
  isCartOpen,
  isTrackerOpen,
  bagToast,
  user,
  isAdmin,
  authError,
  combinedCustomerOrders,
  onSelectCategory,
  onSelectCollection,
  onSortChange,
  onSearchChange,
  onInspectProduct,
  onInspectBundle,
  onQuickAdd,
  onAddToBag,
  onAddBundleToBag,
  onUpdateQty,
  onRemoveItem,
  onRemoveBundle,
  onChangeHeight,
  onChangeWeight,
  onOpenCart,
  onCloseCart,
  onOpenTracker,
  onCloseTracker,
  onOpenCollectionPage,
  onOpenSizingPage,
  onOpenAdmin,
  onBackHome,
  onSignInGoogle,
  onSignOut,
  onDismissAuthError,
  onSubmitOrder,
}: StorefrontShellProps) {
  const { content: siteContent, isEditMode, selectField } = useVisualEditor();

  return (
    <div id="top" className="relative min-h-screen bg-[#02020A] text-[#F2F0FA]">
      <SpaceBackdrop />

      <div className="relative z-10">
        <DropCountdownBanner
          siteContent={siteContent}
          onOpenCollectionPage={onOpenCollectionPage}
        />
        <Header
          currentView={view}
          cartCount={cartCount}
          siteContent={siteContent}
          user={user}
          isAdmin={isAdmin}
          onOpenCart={onOpenCart}
          onOpenTracker={onOpenTracker}
          onOpenCollectionPage={onOpenCollectionPage}
          onOpenSizingPage={onOpenSizingPage}
          onOpenAdmin={onOpenAdmin}
          onBackHome={onBackHome}
          onSignInGoogle={onSignInGoogle}
          onSignOut={onSignOut}
        />

        <main key={view} className="view-enter relative">
          {view === 'collection' ? (
            <Suspense fallback={<RouteLoadingFallback />}>
              <CollectionPage
                products={visibleProducts}
                catalogProducts={products}
                totalCatalogCount={products.length}
                categories={storeCategories}
                collections={storeConfig.collections ?? []}
                selectedCategory={selectedCategory}
                selectedCollectionId={selectedCollectionId}
                onSelectCollection={onSelectCollection}
                siteContent={siteContent}
                cardDisplay={resolveProductCardDisplay(storeConfig)}
                onSelectCategory={onSelectCategory}
                sortBy={sortBy}
                onSortChange={onSortChange}
                searchQuery={searchQuery}
                onSearchChange={onSearchChange}
                onInspectProduct={(p) => onInspectProduct(p)}
                onQuickAdd={onQuickAdd}
                onAddToBag={onAddToBag}
                onBackHome={() => onBackHome()}
              />
              {selectedCategory === 'All' && !searchQuery.trim() && (
                <div className="mx-auto max-w-[1360px] px-4 pb-10 sm:px-6 lg:px-8">
                  <PackageDealsSection
                    bundles={storeConfig.bundles}
                    products={products}
                    onSelectBundle={(b) => onInspectBundle(b)}
                    compact
                  />
                </div>
              )}
            </Suspense>
          ) : view === 'sizing' ? (
            <Suspense fallback={<RouteLoadingFallback />}>
              <SizingPage
                siteContent={siteContent}
                storeConfig={storeConfig}
                categories={storeCategories}
                products={products}
                heightCm={heightCm}
                weightKg={weightKg}
                onChangeHeight={onChangeHeight}
                onChangeWeight={onChangeWeight}
                onAddToBag={onAddToBag}
                onInspectProduct={(p) => onInspectProduct(p)}
                onBackHome={() => onBackHome()}
                onOpenCollectionPage={onOpenCollectionPage}
              />
            </Suspense>
          ) : (
            <>
              <HeroSection
                siteContent={siteContent}
                onExploreCollection={onOpenCollectionPage}
              />

              <ProductGrid
                products={products}
                totalCatalogCount={products.length}
                categories={storeCategories}
                siteContent={siteContent}
                frontPageProductLimit={storeConfig.frontPageProductLimit ?? 0}
                cardDisplay={resolveProductCardDisplay(storeConfig)}
                onInspectProduct={(p) => onInspectProduct(p)}
                onQuickAdd={onQuickAdd}
                onOpenCollectionPage={onOpenCollectionPage}
              />

              <PackageDealsSection
                bundles={storeConfig.bundles}
                products={products}
                onSelectBundle={(b) => onInspectBundle(b)}
              />

              <LookbookSection siteContent={siteContent} storeConfig={storeConfig} />
            </>
          )}
          <CustomTextsLayer view={view} />
        </main>

        <footer className="cosmic-panel border-t border-[rgba(132,124,250,0.2)] px-6 pt-10 pb-24 md:pb-10">
          <div className="mx-auto flex max-w-[1280px] flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
            <div>
              <ZyvesqueNavbarLogo className="h-11 w-auto" />
              <EditableText
                as="p"
                field="footerTagline"
                className="mt-2 whitespace-pre-line font-mono-data text-xs leading-relaxed text-[#A4A4C8]"
              />
            </div>
            <div className="flex flex-wrap items-center gap-6 text-xs text-[#A4A4C8]">
              {hasVisibleText(siteContent.navCollection) && (
                <button
                  type="button"
                  onClick={(e) => {
                    if (isEditMode) {
                      e.preventDefault();
                      selectField('navCollection');
                      return;
                    }
                    onOpenCollectionPage();
                  }}
                  className="hover:text-[#FFFFFF] cursor-pointer"
                >
                  <EditableText field="navCollection" />
                </button>
              )}
              {hasVisibleText(siteContent.navSizing) && (
                <button
                  type="button"
                  onClick={(e) => {
                    if (isEditMode) {
                      e.preventDefault();
                      selectField('navSizing');
                      return;
                    }
                    onOpenSizingPage();
                  }}
                  className="hover:text-[#FFFFFF] cursor-pointer"
                >
                  <EditableText field="navSizing" />
                </button>
              )}
              {hasVisibleText(siteContent.navTracker) && (
                <button
                  type="button"
                  onClick={(e) => {
                    if (isEditMode) {
                      e.preventDefault();
                      selectField('navTracker');
                      return;
                    }
                    onOpenTracker();
                  }}
                  className="hover:text-[#FFFFFF] cursor-pointer"
                >
                  <EditableText field="navTracker" />
                </button>
              )}
              {hasVisibleText(siteContent.instagramUrl) &&
                hasVisibleText(siteContent.instagramHandle) && (
                  <a
                    href={siteContent.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => {
                      if (isEditMode) {
                        e.preventDefault();
                        selectField('instagramHandle');
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[rgba(132,124,250,0.28)] bg-[#0E0E26]/70 px-3 py-1.5 font-medium text-[#EFE0F7] hover:border-[#A9A0FF] hover:text-white transition-colors"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="h-3.5 w-3.5 text-[#A9A0FF]"
                      aria-hidden="true"
                    >
                      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                    </svg>
                    <EditableText field="instagramHandle" />
                  </a>
                )}
            </div>
          </div>
        </footer>
      </div>

      <MobileBottomNav
        currentView={view}
        siteContent={siteContent}
        isSuppressed={isCartOpen || isTrackerOpen || Boolean(inspectedProduct) || Boolean(inspectedBundle)}
        onOpenTracker={onOpenTracker}
        onOpenCollectionPage={onOpenCollectionPage}
        onOpenSizingPage={onOpenSizingPage}
        onBackHome={onBackHome}
      />

      {authError && (
        <div
          role="alert"
          className="fixed bottom-24 left-4 right-4 z-50 flex items-start justify-between gap-3 rounded-lg border border-rose-500/40 bg-[#1B0914]/95 px-4 py-3 text-xs text-rose-100 shadow-xl backdrop-blur-xl md:bottom-5 md:left-auto md:right-5 md:max-w-sm"
        >
          <span>{authError}</span>
          <button
            type="button"
            onClick={onDismissAuthError}
            aria-label="Хаах"
            className="shrink-0 font-semibold text-rose-300 hover:text-white cursor-pointer"
          >
            ×
          </button>
        </div>
      )}

      {bagToast && !authError && (
        <div
          role="status"
          className="fixed bottom-24 right-4 z-40 rounded-md border border-[rgba(132,124,250,0.3)] bg-[#0E0E26] px-4 py-3 text-xs font-medium text-[#F2F0FA] shadow-xl md:bottom-5 md:right-5"
        >
          {bagToast}
        </div>
      )}

      <Suspense fallback={null}>
        {inspectedProduct && (
          <ProductModal
            product={inspectedProduct}
            categories={storeCategories}
            storeConfig={storeConfig}
            siteContent={siteContent}
            heightCm={heightCm}
            weightKg={weightKg}
            recommendedTopSize={sizeRecommendation.outOfRange ? undefined : sizeRecommendation.topSize}
            recommendedBottomSize={
              sizeRecommendation.outOfRange ? undefined : sizeRecommendation.bottomSize
            }
            onOpenSizingPage={onOpenSizingPage}
            onClose={() => onInspectProduct(null)}
            onAddToBag={onAddToBag}
          />
        )}

        {inspectedBundle && (
          <BundleModal
            bundle={inspectedBundle}
            products={products}
            recommendedTopSize={sizeRecommendation.outOfRange ? undefined : sizeRecommendation.topSize}
            recommendedBottomSize={
              sizeRecommendation.outOfRange ? undefined : sizeRecommendation.bottomSize
            }
            onClose={() => onInspectBundle(null)}
            onAddBundleToBag={onAddBundleToBag}
          />
        )}

        {isCartOpen && (
          <CartDrawer
            isOpen={isCartOpen}
            onClose={onCloseCart}
            cart={cart}
            products={products}
            storeConfig={storeConfig}
            siteContent={siteContent}
            user={user}
            onUpdateQty={onUpdateQty}
            onRemoveItem={onRemoveItem}
            onRemoveBundle={onRemoveBundle}
            onSubmitOrder={onSubmitOrder}
            onOpenTracker={onOpenTracker}
          />
        )}

        {isTrackerOpen && (
          <OrderTrackerModal
            isOpen={isTrackerOpen}
            onClose={onCloseTracker}
            user={user}
            orders={combinedCustomerOrders}
            siteContent={siteContent}
            onSignInGoogle={onSignInGoogle}
          />
        )}
      </Suspense>
    </div>
  );
}
