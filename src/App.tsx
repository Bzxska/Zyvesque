import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { AdminDashboard } from './components/AdminDashboard';
import { CartDrawer } from './components/CartDrawer';
import { ZyvesqueNavbarLogo } from './components/ChromeMotifs';
import { CollectionPage } from './components/CollectionPage';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { LookbookSection } from './components/LookbookSection';
import { OrderTrackerModal } from './components/OrderTrackerModal';
import { ProductGrid } from './components/ProductGrid';
import { ProductModal } from './components/ProductModal';
import { SizingPage } from './components/SizingPage';
import { SpaceBackdrop } from './components/SpaceBackdrop';
import {
  CustomTextsLayer,
  EditableText,
  VisualEditorProvider,
  type StorefrontView,
  useVisualEditor,
} from './components/VisualTextEditor';
import { DEFAULT_STORE_CONFIG, SEED_PRODUCTS } from './data/seedCatalog';
import { auth } from './firebase';
import {
  addAdminUserAdmin,
  checkIsAdmin,
  createBankTransferOrder,
  deleteOrderAdmin,
  deleteProductAdmin,
  removeAdminUserAdmin,
  seedCatalogToFirestore,
  signInWithGoogle,
  signOutUser,
  subscribeAdminsAdmin,
  subscribeAllOrdersAdmin,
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
  ProductCategory,
  SiteContent,
  StoreCategory,
  StoreConfig,
  TextOffset,
  TextStyleOverride,
} from './types/store';
import {
  buildDefaultTransferRef,
  calculateOrderSummary,
  filterProducts,
  generateOrderNumber,
  getFirstAvailableSize,
  getSizeStock,
  mergeSiteContent,
  recommendSize,
  resolveStoreCategories,
  resolveStoreSizeCharts,
} from './utils/storeLogic';

function isAdminLocation(): boolean {
  return window.location.pathname === '/admin' || window.location.hash === '#admin';
}

function isCollectionLocation(): boolean {
  return window.location.pathname === '/collection' || window.location.hash === '#collection-page';
}

function isSizingLocation(): boolean {
  return window.location.pathname === '/sizing' || window.location.hash === '#sizing-page';
}

function resolveViewFromLocation(): 'store' | 'collection' | 'sizing' | 'admin' {
  if (isAdminLocation()) return 'admin';
  if (isCollectionLocation()) return 'collection';
  if (isSizingLocation()) return 'sizing';
  return 'store';
}

export default function App() {
  const [view, setView] = useState<'store' | 'collection' | 'sizing' | 'admin'>(() =>
    resolveViewFromLocation()
  );
  const [isVisualEditMode, setIsVisualEditMode] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Storefront data
  const [products, setProducts] = useState<Product[]>(SEED_PRODUCTS);
  const [storeConfig, setStoreConfig] = useState<StoreConfig>(DEFAULT_STORE_CONFIG);
  const [selectedCategory, setSelectedCategory] = useState<'All' | ProductCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [inspectedProduct, setInspectedProduct] = useState<Product | null>(null);

  // Sizing profile state
  const [heightCm, setHeightCm] = useState(175);
  const [weightKg, setWeightKg] = useState(70);

  // Cart & Modals
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isTrackerOpen, setIsTrackerOpen] = useState(false);
  const [bagToast, setBagToast] = useState<string | null>(null);

  // Orders & Admin Records
  const [userOrders, setUserOrders] = useState<Order[]>([]);
  const [adminOrders, setAdminOrders] = useState<Order[]>([]);
  const [adminUsers, setAdminUsers] = useState<AdminUserRecord[]>([]);
  const [localSessionOrders, setLocalSessionOrders] = useState<Order[]>([]);

  useEffect(() => {
    const syncRoute = () => {
      setView(resolveViewFromLocation());
    };
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, []);

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        const adminFlag = await checkIsAdmin(nextUser);
        setIsAdmin(adminFlag);
      } else {
        setIsAdmin(false);
      }
      setAuthReady(true);
    });
    return () => unsubAuth();
  }, []);

  // Public catalog & bank config listeners
  useEffect(() => {
    const unsubProducts = subscribeProducts(
      (list) => setProducts(list),
      () => setProducts(SEED_PRODUCTS)
    );
    const unsubConfig = subscribeStoreConfig(
      (cfg) => setStoreConfig(cfg),
      () => setStoreConfig(DEFAULT_STORE_CONFIG)
    );
    return () => {
      unsubProducts();
      unsubConfig();
    };
  }, []);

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

  // Authenticated admin listeners (all orders + delegated admins)
  useEffect(() => {
    if (!authReady || !user || !isAdmin) {
      setAdminOrders([]);
      setAdminUsers([]);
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
    return () => {
      unsubOrders();
      unsubAdmins();
    };
  }, [authReady, user, isAdmin]);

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

  const visibleProducts = useMemo(
    () =>
      filterProducts(products, {
        category: selectedCategory,
        query: searchQuery,
      }),
    [products, selectedCategory, searchQuery]
  );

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

  const handleAddToBag = (product: Product, size: string) => {
    const maxForSize = getSizeStock(product, size);
    if (maxForSize <= 0) {
      setBagToast(`${product.name} (${size}) размер дууссан байна`);
      setTimeout(() => setBagToast(null), 2400);
      return;
    }
    const currentQty =
      cart.find((item) => item.productId === product.id && item.size === size)?.quantity ?? 0;
    if (currentQty >= maxForSize) {
      setBagToast(`${product.name} (${size}) хамгийн ихдээ ${maxForSize} ширхэг үлдсэн байна`);
      setTimeout(() => setBagToast(null), 2400);
      return;
    }

    setCart((prev) => {
      const idx = prev.findIndex(
        (item) => item.productId === product.id && item.size === size
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: Math.min(maxForSize, next[idx].quantity + 1) };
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
          quantity: 1,
        },
      ];
    });
    setBagToast(`${product.name} (${size}) сагсанд нэмэгдлээ`);
    setTimeout(() => setBagToast(null), 2400);
  };

  const handleUpdateQty = (productId: string, size: string, delta: number) => {
    if (delta > 0) {
      const product = products.find((p) => p.id === productId);
      const current = cart.find((c) => c.productId === productId && c.size === size);
      if (product && current) {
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
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveItem = (productId: string, size: string) => {
    setCart((prev) =>
      prev.filter((item) => !(item.productId === productId && item.size === size))
    );
  };

  const handleSignInGoogle = async (): Promise<User | null> => {
    setAuthError(null);
    try {
      return await signInWithGoogle();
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
      } else if (code && code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        setAuthError(`Нэвтрэхэд алдаа гарлаа (${code}).`);
      }
      return null;
    }
  };

  const handleSubmitOrder = async (
    form: CheckoutFormInput,
    asPreviewLocal: boolean
  ): Promise<Order> => {
    if (!asPreviewLocal && user && user.emailVerified) {
      const created = await createBankTransferOrder({
        user,
        cart,
        form,
        config: storeConfig,
      });
      setCart([]);
      return created;
    }

    // Local preview session order when unauthenticated
    const now = Date.now();
    const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
    const totals = calculateOrderSummary(cart, storeConfig, form.promoCode);
    const localOrder: Order = {
      id: `local_${now}_${suffix.toLowerCase()}`,
      orderNumber: generateOrderNumber(now, suffix),
      userId: user?.uid ?? 'local-guest',
      customerName: form.customerName.trim(),
      customerEmail: form.customerEmail.trim(),
      customerPhone: form.customerPhone.trim(),
      shippingAddress: form.shippingAddress.trim(),
      city: form.city.trim(),
      postalCode: form.postalCode.trim() || '00000',
      items: cart.map((c) => ({
        productId: c.productId,
        sku: c.sku,
        name: c.name,
        category: c.category,
        size: c.size,
        unitPrice: c.unitPrice,
        quantity: c.quantity,
      })),
      itemsCount: totals.itemsCount,
      subtotal: totals.subtotal,
      ...(totals.appliedPromoCode && totals.discountAmount > 0
        ? {
            promoCode: totals.appliedPromoCode,
            discountAmount: totals.discountAmount,
          }
        : {}),
      shippingFee: totals.shippingFee,
      total: totals.total,
      paymentMethod: 'bank_transfer',
      bankTransferRef:
        form.bankTransferRef.trim() || buildDefaultTransferRef(form.customerName, form.customerPhone),
      senderBankName: form.senderBankName.trim(),
      senderAccountName: form.senderAccountName.trim(),
      transferNote: form.transferNote.trim() || undefined,
      status: 'pending_verification',
      stockDeducted: false,
      createdAtMs: now,
      updatedAtMs: now,
      isDemo: true,
    };
    setLocalSessionOrders((prev) => [localOrder, ...prev]);
    setCart([]);
    return localOrder;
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
      <AdminDashboard
        user={user}
        isAdmin={isAdmin}
        authReady={authReady}
        authError={authError}
        adminOrders={adminOrders}
        products={products}
        storeConfig={storeConfig}
        adminUsers={adminUsers}
        onSignInGoogle={handleSignInGoogle}
        onSignOut={signOutUser}
        onBackToStore={() => {
          setIsVisualEditMode(false);
          backToStorefront();
        }}
        onEnterVisualEditor={handleEnterVisualEditor}
        onUpdateOrderStatus={handleAdminUpdateOrderStatus}
        onDeleteOrder={deleteOrderAdmin}
        onUpsertProduct={handleAdminUpsertProduct}
        onDeleteProduct={deleteProductAdmin}
        onSeedCatalog={seedCatalogToFirestore}
        onUpdateStoreConfig={handleAdminUpdateStoreConfig}
        onAddAdminUser={addAdminUserAdmin}
        onRemoveAdminUser={removeAdminUserAdmin}
      />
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
        products={products}
        visibleProducts={visibleProducts}
        storeConfig={storeConfig}
        storeCategories={storeCategories}
        selectedCategory={selectedCategory}
        searchQuery={searchQuery}
        cart={cart}
        cartCount={cartCount}
        inspectedProduct={inspectedProduct}
        heightCm={heightCm}
        weightKg={weightKg}
        sizeRecommendation={sizeRecommendation}
        isCartOpen={isCartOpen}
        isTrackerOpen={isTrackerOpen}
        bagToast={bagToast}
        user={user}
        combinedCustomerOrders={combinedCustomerOrders}
        onSelectCategory={setSelectedCategory}
        onSearchChange={setSearchQuery}
        onInspectProduct={setInspectedProduct}
        onQuickAdd={(p) => handleAddToBag(p, getFirstAvailableSize(p))}
        onAddToBag={handleAddToBag}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onChangeHeight={setHeightCm}
        onChangeWeight={setWeightKg}
        onOpenCart={() => setIsCartOpen(true)}
        onCloseCart={() => setIsCartOpen(false)}
        onOpenTracker={() => setIsTrackerOpen(true)}
        onCloseTracker={() => setIsTrackerOpen(false)}
        onOpenCollectionPage={openCollectionPage}
        onOpenSizingPage={openSizingPage}
        onBackHome={backToStorefront}
        onSignInGoogle={handleSignInGoogle}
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
  searchQuery: string;
  cart: CartItem[];
  cartCount: number;
  inspectedProduct: Product | null;
  heightCm: number;
  weightKg: number;
  sizeRecommendation: ReturnType<typeof recommendSize>;
  isCartOpen: boolean;
  isTrackerOpen: boolean;
  bagToast: string | null;
  user: User | null;
  combinedCustomerOrders: Order[];
  onSelectCategory: (cat: 'All' | ProductCategory) => void;
  onSearchChange: (q: string) => void;
  onInspectProduct: (p: Product | null) => void;
  onQuickAdd: (p: Product) => void;
  onAddToBag: (p: Product, size: string) => void;
  onUpdateQty: (productId: string, size: string, delta: number) => void;
  onRemoveItem: (productId: string, size: string) => void;
  onChangeHeight: (h: number) => void;
  onChangeWeight: (w: number) => void;
  onOpenCart: () => void;
  onCloseCart: () => void;
  onOpenTracker: () => void;
  onCloseTracker: () => void;
  onOpenCollectionPage: () => void;
  onOpenSizingPage: () => void;
  onBackHome: (sectionId?: string) => void;
  onSignInGoogle: () => Promise<User | null>;
  onSubmitOrder: (form: CheckoutFormInput, asPreviewLocal: boolean) => Promise<Order>;
}

function StorefrontShell({
  view,
  products,
  visibleProducts,
  storeConfig,
  storeCategories,
  selectedCategory,
  searchQuery,
  cart,
  cartCount,
  inspectedProduct,
  heightCm,
  weightKg,
  sizeRecommendation,
  isCartOpen,
  isTrackerOpen,
  bagToast,
  user,
  combinedCustomerOrders,
  onSelectCategory,
  onSearchChange,
  onInspectProduct,
  onQuickAdd,
  onAddToBag,
  onUpdateQty,
  onRemoveItem,
  onChangeHeight,
  onChangeWeight,
  onOpenCart,
  onCloseCart,
  onOpenTracker,
  onCloseTracker,
  onOpenCollectionPage,
  onOpenSizingPage,
  onBackHome,
  onSignInGoogle,
  onSubmitOrder,
}: StorefrontShellProps) {
  const { content: siteContent } = useVisualEditor();

  return (
    <div id="top" className="relative min-h-screen bg-[#02020A] text-[#F2F0FA]">
      <SpaceBackdrop />

      <div className="relative z-10">
        <Header
          currentView={view}
          cartCount={cartCount}
          siteContent={siteContent}
          onOpenCart={onOpenCart}
          onOpenTracker={onOpenTracker}
          onOpenCollectionPage={onOpenCollectionPage}
          onOpenSizingPage={onOpenSizingPage}
          onBackHome={onBackHome}
        />

        <main key={view} className="view-enter relative">
          {view === 'collection' ? (
            <CollectionPage
              products={visibleProducts}
              totalCatalogCount={products.length}
              categories={storeCategories}
              selectedCategory={selectedCategory}
              siteContent={siteContent}
              onSelectCategory={onSelectCategory}
              searchQuery={searchQuery}
              onSearchChange={onSearchChange}
              onInspectProduct={(p) => onInspectProduct(p)}
              onQuickAdd={onQuickAdd}
              onBackHome={() => onBackHome()}
            />
          ) : view === 'sizing' ? (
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
                onInspectProduct={(p) => onInspectProduct(p)}
                onQuickAdd={onQuickAdd}
                onOpenCollectionPage={onOpenCollectionPage}
              />

              <LookbookSection siteContent={siteContent} storeConfig={storeConfig} />
            </>
          )}
          <CustomTextsLayer view={view} />
        </main>

        <footer className="cosmic-panel border-t border-[rgba(132,124,250,0.2)] px-6 py-10">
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
              <button
                type="button"
                onClick={onOpenCollectionPage}
                className="hover:text-[#FFFFFF] cursor-pointer"
              >
                <EditableText field="navCollection" />
              </button>
              <button
                type="button"
                onClick={onOpenSizingPage}
                className="hover:text-[#FFFFFF] cursor-pointer"
              >
                <EditableText field="navSizing" />
              </button>
              <button
                type="button"
                onClick={onOpenTracker}
                className="hover:text-[#FFFFFF] cursor-pointer"
              >
                <EditableText field="navTracker" />
              </button>
              {siteContent.instagramUrl && (
                <a
                  href={siteContent.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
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
                  <EditableText field="instagramHandle">
                    {siteContent.instagramHandle || 'Instagram'}
                  </EditableText>
                </a>
              )}
            </div>
          </div>
        </footer>
      </div>

      {bagToast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-40 rounded-md border border-[rgba(132,124,250,0.3)] bg-[#0E0E26] px-4 py-3 text-xs font-medium text-[#F2F0FA] shadow-xl"
        >
          {bagToast}
        </div>
      )}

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
        onSignInGoogle={onSignInGoogle}
        onSubmitOrder={onSubmitOrder}
        onOpenTracker={onOpenTracker}
      />

      <OrderTrackerModal
        isOpen={isTrackerOpen}
        onClose={onCloseTracker}
        user={user}
        orders={combinedCustomerOrders}
        siteContent={siteContent}
        onSignInGoogle={onSignInGoogle}
      />
    </div>
  );
}
