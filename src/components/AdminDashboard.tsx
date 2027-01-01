import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BarChart3,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Database,
  Download,
  Edit3,
  Eraser,
  Flame,
  Grid3X3,
  ImagePlus,
  Infinity as InfinityIcon,
  KeyRound,
  Landmark,
  Layers,
  List,
  Lock,
  LogOut,
  Minus,
  Move,
  Package,
  Plus,
  Printer,
  Search,
  ShieldCheck,
  Star,
  Tag,
  Trash2,
  TrendingDown,
  TrendingUp,
  Truck,
  Type,
  Undo2,
  Upload,
  UserCheck,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import {
  CONTENT_FIELDS,
  CONTENT_GROUPS,
  type ContentGroup,
} from '../data/siteContentLabels';
import { isVerifiedAuthUser } from '../services/firestoreService';
import type {
  AdminUserRecord,
  GarmentType,
  MotifType,
  Order,
  OrderStatus,
  Product,
  ProductBundle,
  ProductBundleItem,
  ProductCardDisplay,
  ProductCategory,
  ProductCostMap,
  ProductCustomSizeChart,
  SiteContent,
  StoreCategory,
  StoreCollection,
  StoreConfig,
  StoreSizeCharts,
} from '../types/store';
import {
  removeBackgroundFromImage,
  uploadImageDataUrlToServer,
  uploadProductImageToServer,
} from '../utils/imageUpload';
import {
  type DateRangePreset,
  type DeletedTextSnapshot,
  type StoreBackupSnapshot,
  MAX_BUNDLE_ITEMS,
  MAX_BUNDLES,
  MAX_COLLECTIONS,
  buildDefaultCustomSizeChartForProduct,
  computeCustomerOrderHistory,
  computeDropCountdown,
  computePeriodComparison,
  computeProfitMetrics,
  computeRevenueTrendSeries,
  computeSizeDemandStats,
  computeStatusFunnelStats,
  computeTopProducts,
  computeTotalStockFromSizes,
  computeUnitProfit,
  createDeletedFieldSnapshot,
  datetimeLocalInputToIso,
  evaluateBundle,
  filterOrders,
  formatCurrency,
  formatOrderCountdown,
  generateBundleId,
  generateCategoryId,
  generateCollectionId,
  getCategoryLabel,
  getOrderStatusLabel,
  getSizeStock,
  getTotalProductStock,
  hasLowStockWarning,
  hasVisibleText,
  isDropBannerActive,
  isProductScheduled,
  isoToDatetimeLocalInput,
  mergeSiteContent,
  ordersToCsv,
  resolveProductCardDisplay,
  resolveStoreCategories,
  resolveStoreCollections,
  resolveStoreSizeCharts,
  sanitizeBundles,
  sanitizeCollections,
  sanitizeCustomSizeChart,
  syncSizeStockDraft,
} from '../utils/storeLogic';
import { MotifRenderer, ZyvesqueNavbarLogo } from './ChromeMotifs';
import { SpaceBackdrop } from './SpaceBackdrop';

type AdminTab = 'overview' | 'profit' | 'transfers' | 'inventory' | 'categories' | 'collections' | 'bundles' | 'content' | 'bank' | 'access';

interface AdminDashboardProps {
  user: User | null;
  isAdmin: boolean;
  authReady: boolean;
  adminChecking?: boolean;
  authError?: string | null;
  adminOrders: Order[];
  products: Product[];
  storeConfig: StoreConfig;
  storeConfigExistsInDb?: boolean | null;
  previousProjectBackup?: StoreBackupSnapshot | null;
  adminUsers: AdminUserRecord[];
  productCosts?: ProductCostMap;
  onSignInGoogle: () => Promise<User | null>;
  onSignOut: () => Promise<void>;
  onSwitchAccount?: () => Promise<void>;
  onBackToStore: () => void;
  onEnterVisualEditor?: () => void;
  onUpdateOrderStatus: (
    orderId: string,
    status: OrderStatus,
    adminNotes?: string
  ) => Promise<{ stockAction: 'deducted' | 'restored' | 'none' } | void>;
  onDeleteOrder: (orderId: string) => Promise<void>;
  onUpsertProduct: (product: Product, isNew: boolean) => Promise<void>;
  onSaveProductCost?: (productId: string, costPrice: number | null) => Promise<void>;
  onDeleteProduct: (productId: string) => Promise<void>;
  onImportStoreBackup: (backup: {
    storeConfig?: StoreConfig;
    products?: Product[];
    productCosts?: Record<string, number>;
  }) => Promise<{ productsImported: number; configImported: boolean }>;
  onUpdateStoreConfig: (config: StoreConfig) => Promise<void>;
  onAddAdminUser: (uid: string, email: string, role: 'admin' | 'owner') => Promise<void>;
  onRemoveAdminUser: (uid: string) => Promise<void>;
}

interface ProductDraft {
  id?: string;
  name: string;
  sku: string;
  category: ProductCategory;
  price: string;
  costPrice: string;
  stock: string;
  sizeStock: Record<string, number>;
  unlimitedStock: boolean;
  featured: boolean;
  displayOrder?: number;
  fabricSpec: string;
  garmentType: GarmentType;
  motifType: MotifType;
  dropTag: string;
  collectionId: string;
  releaseAt: string;
  restockAt: string;
  sizesText: string;
  description: string;
  imageUrl: string;
  galleryUrls: string[];
  useCustomSizeChart: boolean;
  customSizeChart?: ProductCustomSizeChart;
  active: boolean;
}

function defaultVisualsForCategory(category: ProductCategory): {
  garmentType: GarmentType;
  motifType: MotifType;
} {
  switch (category) {
    case 'Outerwear':
      return { garmentType: 'jacket', motifType: 'spike' };
    case 'Tees':
      return { garmentType: 'tee', motifType: 'fluid' };
    case 'Bottoms':
      return { garmentType: 'cargo', motifType: 'reticle' };
    case 'Accessories':
      return { garmentType: 'cap', motifType: 'crest' };
    case 'Hoodies':
    default:
      return { garmentType: 'hoodie', motifType: 'chain' };
  }
}

function generateInternalSku(category: ProductCategory): string {
  const prefixMap: Record<string, string> = {
    Outerwear: 'JKT',
    Hoodies: 'HOD',
    Tees: 'TEE',
    Bottoms: 'CRG',
    Accessories: 'ACC',
  };
  const customPrefix =
    category
      .replace(/[^a-zA-Z0-9]/g, '')
      .toUpperCase()
      .slice(0, 3) || 'ITM';
  const prefix = prefixMap[category] ?? customPrefix;
  const suffix = Date.now().toString(36).toUpperCase().slice(-5);
  return `ZYV-${prefix}-${suffix}`;
}

function emptyProductDraft(defaultCategory: ProductCategory = 'Hoodies'): ProductDraft {
  const defaultSizes =
    defaultCategory === 'Accessories'
      ? ['OS']
      : defaultCategory === 'Bottoms'
      ? ['28', '30', '32', '34']
      : ['S', 'M', 'L', 'XL'];
  const sizeStock = syncSizeStockDraft(defaultSizes, undefined, 20);
  return {
    name: '',
    sku: '',
    category: defaultCategory,
    price: '290000',
    costPrice: '',
    stock: String(computeTotalStockFromSizes(sizeStock, defaultSizes)),
    sizeStock,
    unlimitedStock: false,
    featured: false,
    displayOrder: undefined,
    fabricSpec: '500 GSM Нягт Даавуу',
    garmentType: 'hoodie',
    motifType: 'chain',
    dropTag: '',
    collectionId: '',
    releaseAt: '',
    restockAt: '',
    sizesText: defaultSizes.join(', '),
    description: 'Zyvesque улирлын хүнд жингийн тусгай оёдлын хувцас.',
    imageUrl: '',
    galleryUrls: [],
    useCustomSizeChart: false,
    customSizeChart: undefined,
    active: true,
  };
}

function draftFromProduct(p: Product, costPrice?: number): ProductDraft {
  const sizeStock = syncSizeStockDraft(p.sizes, p.sizeStock, p.stock);
  return {
    id: p.id,
    name: p.name,
    sku: p.sku,
    category: p.category,
    price: String(p.price),
    costPrice:
      typeof costPrice === 'number' && Number.isFinite(costPrice) && costPrice >= 0
        ? String(costPrice)
        : '',
    stock: String(computeTotalStockFromSizes(sizeStock, p.sizes)),
    sizeStock,
    unlimitedStock: Boolean(p.unlimitedStock),
    featured: Boolean(p.featured),
    displayOrder: p.displayOrder,
    fabricSpec: p.fabricSpec,
    garmentType: p.garmentType,
    motifType: p.motifType,
    dropTag: p.dropTag ?? '',
    collectionId: p.collectionId ?? '',
    releaseAt: isoToDatetimeLocalInput(p.releaseAt),
    restockAt: isoToDatetimeLocalInput(p.restockAt),
    sizesText: p.sizes.join(', '),
    description: p.description,
    imageUrl: p.imageUrl ?? '',
    galleryUrls: p.galleryUrls ? [...p.galleryUrls] : [],
    useCustomSizeChart: Boolean(p.customSizeChart),
    customSizeChart: p.customSizeChart
      ? sanitizeCustomSizeChart(p.customSizeChart)
      : undefined,
    active: p.active,
  };
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  user,
  isAdmin,
  authReady,
  adminChecking = false,
  authError,
  adminOrders,
  products,
  storeConfig,
  storeConfigExistsInDb = null,
  previousProjectBackup = null,
  adminUsers,
  productCosts = {},
  onSignInGoogle,
  onSignOut,
  onSwitchAccount,
  onBackToStore,
  onEnterVisualEditor,
  onUpdateOrderStatus,
  onDeleteOrder,
  onUpsertProduct,
  onSaveProductCost,
  onDeleteProduct,
  onImportStoreBackup,
  onUpdateStoreConfig,
  onAddAdminUser,
  onRemoveAdminUser,
}) => {
  const [signingIn, setSigningIn] = useState(false);
  const backupFileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [adminNoteInput, setAdminNoteInput] = useState('');
  const [busyAction, setBusyAction] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [confirmDeleteOrderId, setConfirmDeleteOrderId] = useState<string | null>(null);
  const [confirmDeleteProductId, setConfirmDeleteProductId] = useState<string | null>(null);

  // Inventory Product Editor state (null = hidden, 'new' = creating, string = editing id)
  const [editorMode, setEditorMode] = useState<'closed' | 'new' | 'edit'>('closed');
  const [productDraft, setProductDraft] = useState<ProductDraft>(() => emptyProductDraft());
  const [prevPrimaryImageUrl, setPrevPrimaryImageUrl] = useState<string | null>(null);
  const [primaryUrlInput, setPrimaryUrlInput] = useState('');
  const [galleryUrlInput, setGalleryUrlInput] = useState('');

  // Overview & Inventory Filter state
  const [dateRange, setDateRange] = useState<DateRangePreset>('all');
  const [inventorySearch, setInventorySearch] = useState('');
  const [inventoryCategoryFilter, setInventoryCategoryFilter] = useState<'All' | ProductCategory>('All');
  const [inventoryStockFilter, setInventoryStockFilter] = useState<'all' | 'low' | 'out'>('all');
  const [inventoryViewMode, setInventoryViewMode] = useState<'table' | 'matrix'>('table');
  const [profitVerifiedOnly, setProfitVerifiedOnly] = useState(false);
  const [inlineCostEditId, setInlineCostEditId] = useState<string | null>(null);
  const [inlineCostDraft, setInlineCostDraft] = useState('');
  const [printableOrders, setPrintableOrders] = useState<Order[]>([]);
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [bulkConfirmCancel, setBulkConfirmCancel] = useState(false);
  const [bulkProgress, setBulkProgress] = useState<string | null>(null);

  // Storefront Text, Size Charts & Category Editor state
  const [contentGroup, setContentGroup] = useState<ContentGroup>('all');
  const [contentSearch, setContentSearch] = useState('');
  const [contentForm, setContentForm] = useState<SiteContent>(() =>
    mergeSiteContent(storeConfig.siteContent)
  );
  const [lastDeletedAdminText, setLastDeletedAdminText] = useState<
    Extract<DeletedTextSnapshot, { kind: 'field' }> | null
  >(null);
  const adminFieldBaselineRef = useRef<{ key: keyof SiteContent; text: string } | null>(null);
  const [sizeChartsForm, setSizeChartsForm] = useState<StoreSizeCharts>(() =>
    resolveStoreSizeCharts(storeConfig)
  );
  const [sizeChartEditTab, setSizeChartEditTab] = useState<'tops' | 'tees' | 'bottoms' | 'accessories'>('tops');
  const [categoriesForm, setCategoriesForm] = useState<StoreCategory[]>(() =>
    resolveStoreCategories(storeConfig)
  );
  const [newCategoryLabel, setNewCategoryLabel] = useState('');

  // Bank Settings Form state
  const [bankForm, setBankForm] = useState<StoreConfig>(storeConfig);
  const [frontPageLimitDraft, setFrontPageLimitDraft] = useState<string>(() =>
    String(storeConfig.frontPageProductLimit ?? 0)
  );
  const [cardDisplayForm, setCardDisplayForm] = useState<ProductCardDisplay>(() =>
    resolveProductCardDisplay(storeConfig)
  );
  const [expiryClockMs, setExpiryClockMs] = useState(() => Date.now());

  // Package Deals (Bundles) Manager state
  const [editingBundleId, setEditingBundleId] = useState<string | null>(null);
  const [bundleName, setBundleName] = useState('');
  const [bundleDescription, setBundleDescription] = useState('');
  const [bundlePrice, setBundlePrice] = useState('');
  const [bundleItemsDraft, setBundleItemsDraft] = useState<ProductBundleItem[]>([]);
  const [bundleProductToAdd, setBundleProductToAdd] = useState('');
  const [bundleImageUrl, setBundleImageUrl] = useState('');
  const [bundleFeatured, setBundleFeatured] = useState(false);
  const [bundleActive, setBundleActive] = useState(true);
  const [uploadingBundleImage, setUploadingBundleImage] = useState(false);
  const [confirmDeleteBundleId, setConfirmDeleteBundleId] = useState<string | null>(null);

  // Collections Manager state
  const [editingCollectionId, setEditingCollectionId] = useState<string | null>(null);
  const [collectionNameDraft, setCollectionNameDraft] = useState('');
  const [collectionKickerDraft, setCollectionKickerDraft] = useState('');
  const [collectionSubtitleDraft, setCollectionSubtitleDraft] = useState('');
  const [collectionActiveDraft, setCollectionActiveDraft] = useState(true);
  const [confirmDeleteCollectionId, setConfirmDeleteCollectionId] = useState<string | null>(null);
  const [expandedCollectionId, setExpandedCollectionId] = useState<string | null>(null);

  useEffect(() => {
    if (activeTab !== 'transfers') return;
    const hasPendingExpiry = adminOrders.some(
      (o) => o.status === 'pending_verification' && Boolean(o.paymentExpiresAt)
    );
    if (!hasPendingExpiry) return;
    setExpiryClockMs(Date.now());
    const id = window.setInterval(() => setExpiryClockMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [activeTab, adminOrders]);

  useEffect(() => {
    setContentForm(mergeSiteContent(storeConfig.siteContent));
    setSizeChartsForm(resolveStoreSizeCharts(storeConfig));
    setCategoriesForm(resolveStoreCategories(storeConfig));
    setBankForm(storeConfig);
    setFrontPageLimitDraft(String(storeConfig.frontPageProductLimit ?? 0));
    setCardDisplayForm(resolveProductCardDisplay(storeConfig));
  }, [storeConfig]);

  const [countdownPreviewNow, setCountdownPreviewNow] = useState<number>(() => Date.now());
  const dropBannerEnabledForm = isDropBannerActive(contentForm);

  useEffect(() => {
    if (activeTab !== 'content' || !contentForm.dropBannerTargetIso.trim()) return;
    setCountdownPreviewNow(Date.now());
    const id = window.setInterval(() => {
      setCountdownPreviewNow(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeTab, contentForm.dropBannerTargetIso]);

  // Admin Access Form state
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminRole, setNewAdminRole] = useState<'admin' | 'owner'>('admin');

  // Cosmic frosted glass palette tokens matching the storefront SpaceBackdrop
  const t = {
    canvas: 'bg-transparent text-[#F2F0FA]',
    panel: 'admin-glass-panel border-[rgba(154,146,255,0.2)]',
    card: 'admin-glass border-[rgba(154,146,255,0.22)]',
    subCard: 'admin-glass-sub border-[rgba(154,146,255,0.18)]',
    tableHead: 'bg-[rgba(12,11,34,0.52)] text-[#A4A4C8]',
    rowHover: 'hover:bg-[rgba(142,130,250,0.09)]',
    rowActive: 'bg-[rgba(142,130,250,0.18)]',
    borderSoft: 'border-[rgba(154,146,255,0.16)]',
    divide: 'divide-[rgba(154,146,255,0.14)]',
    textPrimary: 'text-[#F2F0FA]',
    textMuted: 'text-[#A8A8CC]',
    textFaint: 'text-[#7F80A8]',
    accentText: 'text-[#B6AEFF]',
    btnPrimary:
      'bg-gradient-to-r from-[#7B6EF6] via-[#8E82FA] to-[#B0A7FF] text-[#050412] font-semibold shadow-[0_6px_20px_rgba(111,104,216,0.35)] hover:from-[#9589FF] hover:to-[#D0CAFF]',
    btnSecondary:
      'border border-[rgba(154,146,255,0.26)] bg-[rgba(18,16,48,0.48)] backdrop-blur-md text-[#EAE8FF] hover:border-[#A9A0FF] hover:bg-[rgba(142,130,250,0.18)]',
    input:
      'admin-glass-input border-[rgba(154,146,255,0.26)] text-[#F2F0FA] placeholder-[#7B7CA6] focus:border-[#A9A0FF] focus:outline-none',
    navIdle: 'text-[#A8A8CC] hover:bg-[rgba(142,130,250,0.12)] hover:text-[#F2F0FA]',
    navActive:
      'border border-[rgba(169,160,255,0.3)] bg-[rgba(142,130,250,0.2)] text-[#FFFFFF] font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]',
    toastOk: 'border-emerald-400/35 bg-emerald-950/55 backdrop-blur-md text-emerald-200',
    toastErr: 'border-rose-400/35 bg-rose-950/55 backdrop-blur-md text-rose-200',
    status: {
      pending_verification: 'text-amber-300',
      verified: 'text-emerald-300',
      shipped: 'text-[#B6AEFF]',
      cancelled: 'text-rose-300',
    } as Record<OrderStatus, string>,
  };

  const activeCategories = useMemo(() => resolveStoreCategories(storeConfig), [storeConfig]);
  const periodComparison = useMemo(
    () => computePeriodComparison(adminOrders, dateRange, activeCategories),
    [adminOrders, dateRange, activeCategories]
  );
  const metrics = periodComparison.current;
  const allTimePendingCount = useMemo(
    () => adminOrders.filter((o) => o.status === 'pending_verification').length,
    [adminOrders]
  );
  const trendSeries = useMemo(
    () => computeRevenueTrendSeries(adminOrders, dateRange),
    [adminOrders, dateRange]
  );
  const topProducts = useMemo(
    () => computeTopProducts(periodComparison.currentOrders, 5),
    [periodComparison.currentOrders]
  );
  const statusFunnel = useMemo(
    () => computeStatusFunnelStats(periodComparison.currentOrders),
    [periodComparison.currentOrders]
  );
  const sizeDemandStats = useMemo(
    () => computeSizeDemandStats(periodComparison.currentOrders, products),
    [periodComparison.currentOrders, products]
  );
  const profitMetrics = useMemo(
    () =>
      computeProfitMetrics(periodComparison.currentOrders, products, productCosts, {
        verifiedOnly: profitVerifiedOnly,
      }),
    [periodComparison.currentOrders, products, productCosts, profitVerifiedOnly]
  );
  const draftUnitProfit = useMemo(() => {
    const selling = Number(productDraft.price) || 0;
    const rawCost = productDraft.costPrice.trim();
    if (!rawCost) return computeUnitProfit(selling, null);
    const parsed = Number(rawCost);
    if (!Number.isFinite(parsed) || parsed < 0) return computeUnitProfit(selling, null);
    return computeUnitProfit(selling, parsed);
  }, [productDraft.price, productDraft.costPrice]);
  const filteredOrders = useMemo(
    () => filterOrders(adminOrders, { status: statusFilter, query: searchQuery }),
    [adminOrders, statusFilter, searchQuery]
  );
  const configuredBundles = useMemo(
    () => storeConfig.bundles ?? [],
    [storeConfig.bundles]
  );
  const activeBundleCount = useMemo(
    () => configuredBundles.filter((b) => b.active).length,
    [configuredBundles]
  );
  const configuredCollections = useMemo(
    () => resolveStoreCollections(storeConfig),
    [storeConfig]
  );
  const activeCollectionCount = useMemo(
    () => configuredCollections.filter((c) => c.active).length,
    [configuredCollections]
  );
  const bundleDraftRegularTotal = useMemo(() => {
    const byId = new Map(products.map((p) => [p.id, p]));
    return bundleItemsDraft.reduce((sum, item) => {
      const prod = byId.get(item.productId);
      return sum + (prod ? Math.max(0, prod.price) * item.quantity : 0);
    }, 0);
  }, [bundleItemsDraft, products]);

  useEffect(() => {
    const validIds = new Set(adminOrders.map((o) => o.id));
    setSelectedOrderIds((prev) => {
      const next = prev.filter((id) => validIds.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [adminOrders]);

  const selectedBulkOrders = useMemo(
    () => adminOrders.filter((o) => selectedOrderIds.includes(o.id)),
    [adminOrders, selectedOrderIds]
  );
  const allFilteredSelected =
    filteredOrders.length > 0 &&
    filteredOrders.every((o) => selectedOrderIds.includes(o.id));
  const lowStockProducts = useMemo(
    () => products.filter((p) => hasLowStockWarning(p, 3)),
    [products]
  );
  const outOfStockCount = useMemo(
    () => products.filter((p) => !p.unlimitedStock && getTotalProductStock(p) <= 0).length,
    [products]
  );
  const filteredInventoryProducts = useMemo(() => {
    const q = inventorySearch.trim().toLowerCase();
    return products.filter((p) => {
      if (inventoryCategoryFilter !== 'All' && p.category !== inventoryCategoryFilter) return false;
      if (inventoryStockFilter === 'low' && !hasLowStockWarning(p, 3)) return false;
      if (inventoryStockFilter === 'out' && (p.unlimitedStock || getTotalProductStock(p) > 0)) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.fabricSpec.toLowerCase().includes(q)
      );
    });
  }, [products, inventorySearch, inventoryCategoryFilter, inventoryStockFilter]);

  const filteredContentFields = useMemo(() => {
    const q = contentSearch.trim().toLowerCase();
    return CONTENT_FIELDS.filter((field) => {
      if (contentGroup !== 'all' && field.group !== contentGroup) return false;
      if (!q) return true;
      const val = contentForm[field.key] ?? '';
      return field.label.toLowerCase().includes(q) || val.toLowerCase().includes(q);
    });
  }, [contentGroup, contentSearch, contentForm]);

  const selectedOrder =
    adminOrders.find((o) => o.id === selectedOrderId) ?? filteredOrders[0] ?? null;

  const selectedCustomerHistory = useMemo(
    () => (selectedOrder ? computeCustomerOrderHistory(adminOrders, selectedOrder) : null),
    [adminOrders, selectedOrder]
  );

  const inventorySummary = useMemo(() => {
    let totalUnits = 0;
    let totalValue = 0;
    for (const p of products) {
      if (p.unlimitedStock) continue;
      const qty = getTotalProductStock(p);
      totalUnits += qty;
      totalValue += qty * p.price;
    }
    return { totalUnits, totalValue };
  }, [products]);

  const verifiedUser = isVerifiedAuthUser(user);
  const canAccessConsole = Boolean(authReady && !adminChecking && user && verifiedUser && isAdmin);

  const showToast = (msg: string) => {
    setFeedbackMsg(msg);
    setErrorMsg(null);
    setTimeout(() => setFeedbackMsg(null), 3400);
  };

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      setCopiedKey(null);
    }
  };

  const handleDownloadCsv = (ordersToExport: Order[]) => {
    const csv = ordersToCsv(ordersToExport, contentForm);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `zyvesque-borluulalt-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
    showToast(`${ordersToExport.length} захиалгын мэдээллийг CSV файлаар татлаа.`);
  };

  const handleGateSignIn = async () => {
    if (signingIn) return;
    setSigningIn(true);
    try {
      await onSignInGoogle();
    } finally {
      setSigningIn(false);
    }
  };

  const handleGateSwitchAccount = async () => {
    if (signingIn) return;
    setSigningIn(true);
    try {
      if (onSwitchAccount) {
        await onSwitchAccount();
      } else {
        await onSignOut();
        await onSignInGoogle();
      }
    } finally {
      setSigningIn(false);
    }
  };

  // Private Owner Sign-In Gate (cosmic glass theme matching storefront, never reveals allowed admin emails)
  if (!canAccessConsole) {
    return (
      <div className={`relative min-h-screen overflow-x-hidden ${t.canvas}`}>
        <SpaceBackdrop />
        <div className="relative z-10 min-h-screen">
          <header className={`border-b px-6 py-4 ${t.panel}`}>
            <div className="mx-auto flex max-w-[1100px] items-center justify-between">
              <button
                type="button"
                onClick={onBackToStore}
                className={`inline-flex items-center gap-2 text-xs font-medium cursor-pointer ${t.textMuted} hover:text-white transition-colors`}
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Дэлгүүр рүү буцах</span>
              </button>
            </div>
          </header>

          <main className="mx-auto flex max-w-md flex-col items-center px-6 py-20 text-center">
            <div className={`w-full rounded-xl border p-8 ${t.card}`}>
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#A9A0FF]/35 bg-[#8E82FA]/15">
                <Lock className={`h-5 w-5 ${t.accentText}`} aria-hidden="true" />
              </div>
            <div className="mt-4 flex justify-center">
              <ZyvesqueNavbarLogo className="h-9 w-auto" />
            </div>
            <h1 className={`mt-4 text-xl font-semibold ${t.textPrimary}`}>
              Zyvesque Админ Самбар
            </h1>
            <p className={`mt-2 text-sm leading-relaxed ${t.textMuted}`}>
              Зөвхөн зөвшөөрөгдсөн эзэмшигч болон админ эрхтэй бүртгэлээр нэвтэрнэ.
            </p>

            {!authReady || adminChecking ? (
              <p className={`mt-6 text-xs ${t.textMuted}`}>Эрх шалгаж байна...</p>
            ) : (
              <>
                {authError && (
                  <div role="alert" className={`mt-5 rounded-lg border p-3 text-left text-xs leading-relaxed ${t.toastErr}`}>
                    {authError}
                  </div>
                )}

                {user && !isAdmin && (
                  <div role="alert" className={`mt-5 rounded-lg border p-3 text-xs ${t.toastErr}`}>
                    Хандах эрхгүй: <span className="font-mono-data">{user.email}</span> нь админ
                    жагсаалтад бүртгэлгүй байна.
                  </div>
                )}

                {user && !verifiedUser && (
                  <div
                    role="alert"
                    className="mt-5 rounded-lg border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-300"
                  >
                    Google имэйл хаягаа баталгаажуулсны дараа нэвтэрнэ үү.
                  </div>
                )}

                <div className="mt-6 space-y-2.5">
                  {!user ? (
                    <button
                      type="button"
                      disabled={signingIn}
                      onClick={() => void handleGateSignIn()}
                      className={`w-full rounded-lg px-5 py-3 text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer ${t.btnPrimary}`}
                    >
                      {signingIn ? 'Нэвтэрч байна...' : 'Google эрхээр нэвтрэх'}
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={signingIn}
                        onClick={() => void handleGateSwitchAccount()}
                        className={`w-full rounded-lg px-5 py-3 text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer ${t.btnPrimary}`}
                      >
                        {signingIn ? 'Нэвтэрч байна...' : 'Өөр Google бүртгэлээр нэвтрэх'}
                      </button>
                      <button
                        type="button"
                        disabled={signingIn}
                        onClick={() => void onSignOut()}
                        className={`w-full rounded-lg px-5 py-2.5 text-xs font-medium disabled:opacity-60 cursor-pointer ${t.btnSecondary}`}
                      >
                        Гарах
                      </button>
                    </>
                  )}
                </div>
              </>
            )}
            </div>
          </main>
        </div>
      </div>
    );
  }

  const handleStatusChange = async (order: Order, nextStatus: OrderStatus) => {
    setBusyAction(true);
    setErrorMsg(null);
    try {
      const res = await onUpdateOrderStatus(
        order.id,
        nextStatus,
        adminNoteInput || order.adminNotes
      );
      setAdminNoteInput('');
      const stockNote =
        res && res.stockAction === 'deducted'
          ? ' (Үлдэгдэл агуулахаас хасагдлаа)'
          : res && res.stockAction === 'restored'
          ? ' (Үлдэгдэл агуулахад буцаагдлаа)'
          : '';
      showToast(
        `${order.orderNumber} захиалгын төлөв «${getOrderStatusLabel(
          nextStatus,
          contentForm
        )}» болж шинэчлэгдлээ.${stockNote}`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Захиалгын төлөв шинэчлэхэд алдаа гарлаа.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleDeleteOrderConfirm = async (order: Order) => {
    setBusyAction(true);
    setErrorMsg(null);
    try {
      await onDeleteOrder(order.id);
      setConfirmDeleteOrderId(null);
      setSelectedOrderId(null);
      setSelectedOrderIds((prev) => prev.filter((id) => id !== order.id));
      showToast(`${order.orderNumber} захиалга устгагдлаа.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Захиалга устгахад алдаа гарлаа.');
    } finally {
      setBusyAction(false);
    }
  };

  const toggleOrderSelection = (orderId: string) => {
    setBulkConfirmCancel(false);
    setSelectedOrderIds((prev) =>
      prev.includes(orderId) ? prev.filter((id) => id !== orderId) : [...prev, orderId]
    );
  };

  const toggleSelectAllFiltered = () => {
    setBulkConfirmCancel(false);
    if (allFilteredSelected) {
      const filteredSet = new Set(filteredOrders.map((o) => o.id));
      setSelectedOrderIds((prev) => prev.filter((id) => !filteredSet.has(id)));
    } else {
      const merged = new Set([...selectedOrderIds, ...filteredOrders.map((o) => o.id)]);
      setSelectedOrderIds(Array.from(merged));
    }
  };

  const selectOrdersByStatus = (targetStatus: OrderStatus) => {
    setBulkConfirmCancel(false);
    const matchingIds = filteredOrders
      .filter((o) => o.status === targetStatus)
      .map((o) => o.id);
    setSelectedOrderIds(matchingIds);
  };

  const handleBulkStatusUpdate = async (nextStatus: OrderStatus) => {
    const targets = selectedBulkOrders.filter((o) => o.status !== nextStatus);
    if (targets.length === 0) {
      setBulkConfirmCancel(false);
      showToast(
        `Сонгосон захиалгууд аль хэдийн «${getOrderStatusLabel(nextStatus, contentForm)}» төлөвтэй байна.`
      );
      return;
    }

    setBusyAction(true);
    setBulkConfirmCancel(false);
    setErrorMsg(null);
    let updatedCount = 0;
    let deductedCount = 0;
    let restoredCount = 0;
    let failedCount = 0;

    try {
      for (let i = 0; i < targets.length; i++) {
        const order = targets[i];
        setBulkProgress(`${i + 1}/${targets.length} (${order.orderNumber})`);
        try {
          const res = await onUpdateOrderStatus(order.id, nextStatus, order.adminNotes);
          updatedCount += 1;
          if (res?.stockAction === 'deducted') deductedCount += 1;
          else if (res?.stockAction === 'restored') restoredCount += 1;
        } catch {
          failedCount += 1;
        }
      }

      const notes: string[] = [];
      if (deductedCount > 0) notes.push(`${deductedCount} захиалгын нөөц хасагдлаа`);
      if (restoredCount > 0) notes.push(`${restoredCount} захиалгын нөөц буцаагдлаа`);
      const extra = notes.length > 0 ? ` (${notes.join(', ')})` : '';
      if (updatedCount > 0) {
        showToast(
          `${updatedCount} захиалга «${getOrderStatusLabel(nextStatus, contentForm)}» төлөвт шилжлээ.${extra}`
        );
      }
      if (failedCount > 0) {
        setErrorMsg(`${failedCount} захиалгын төлөв шинэчлэхэд алдаа гарлаа.`);
      }
      setSelectedOrderIds([]);
    } finally {
      setBulkProgress(null);
      setBusyAction(false);
    }
  };

  const handlePrimaryPhotoUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploadingPhoto(true);
    setErrorMsg(null);
    try {
      const idToken = user ? await user.getIdToken().catch(() => null) : null;
      const uploaded = await uploadProductImageToServer(file, idToken, {
        maxDim: 1200,
        maxChars: 135000,
        prefix: productDraft.sku || 'prod',
      });
      setPrevPrimaryImageUrl(null);
      setProductDraft((d) => ({ ...d, imageUrl: uploaded.url }));
      showToast(
        uploaded.storedOnServer
          ? 'Үндсэн зураг серверт амжилттай байршлаа. Хадгалах товчийг дарж баталгаажуулна уу.'
          : 'Үндсэн зураг оновчлогдож орлоо. Хадгалах товчийг дарж баталгаажуулна уу.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Зураг ачаалахад алдаа гарлаа.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRemovePrimaryBg = async () => {
    if (!productDraft.imageUrl) return;
    setUploadingPhoto(true);
    setErrorMsg(null);
    try {
      const before = productDraft.imageUrl;
      const cutout = await removeBackgroundFromImage(before, { maxDim: 920, maxChars: 160000 });
      const idToken = user ? await user.getIdToken().catch(() => null) : null;
      const uploaded = await uploadImageDataUrlToServer(
        cutout,
        idToken,
        `${productDraft.sku || 'prod'}-cutout`
      );
      setPrevPrimaryImageUrl(before);
      setProductDraft((d) => ({ ...d, imageUrl: uploaded.url }));
      showToast('Зургийн арын дэвсгэрийг арилгалаа. Хадгалах товчийг дарж баталгаажуулна уу.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Дэвсгэр арилгахад алдаа гарлаа.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRemoveGalleryBg = async (index: number) => {
    const src = productDraft.galleryUrls[index];
    if (!src) return;
    setUploadingPhoto(true);
    setErrorMsg(null);
    try {
      const cutout = await removeBackgroundFromImage(src, { maxDim: 860, maxChars: 140000 });
      const idToken = user ? await user.getIdToken().catch(() => null) : null;
      const uploaded = await uploadImageDataUrlToServer(
        cutout,
        idToken,
        `${productDraft.sku || 'prod'}-hover`
      );
      setProductDraft((d) => ({
        ...d,
        galleryUrls: [uploaded.url],
      }));
      showToast('Hover зургийн дэвсгэрийг арилгалаа.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Дэвсгэр арилгахад алдаа гарлаа.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleMigrateInlineProductImages = async () => {
    const inlineProducts = products.filter(
      (p) =>
        Boolean(p.imageUrl?.startsWith('data:image/')) ||
        Boolean(p.galleryUrls?.some((u) => u.startsWith('data:image/')))
    );
    if (inlineProducts.length === 0) {
      showToast('Бүх зураг хэдийн URL хэлбэрээр хадгалагдсан байна.');
      return;
    }
    setUploadingPhoto(true);
    setErrorMsg(null);
    try {
      const idToken = user ? await user.getIdToken().catch(() => null) : null;
      if (!idToken) {
        setErrorMsg('Серверт зураг шилжүүлэхийн тулд админ эрхээр нэвтэрсэн байх шаардлагатай.');
        return;
      }
      let migratedCount = 0;
      for (const product of inlineProducts) {
        let changed = false;
        let nextImageUrl = product.imageUrl;
        if (nextImageUrl && nextImageUrl.startsWith('data:image/')) {
          const uploaded = await uploadImageDataUrlToServer(
            nextImageUrl,
            idToken,
            product.sku || 'prod'
          );
          if (uploaded.storedOnServer) {
            nextImageUrl = uploaded.url;
            changed = true;
          }
        }
        let nextGallery = product.galleryUrls;
        if (Array.isArray(nextGallery) && nextGallery.some((u) => u.startsWith('data:image/'))) {
          const updatedGallery: string[] = [];
          for (const url of nextGallery) {
            if (url.startsWith('data:image/')) {
              const uploaded = await uploadImageDataUrlToServer(
                url,
                idToken,
                `${product.sku || 'prod'}-hover`
              );
              if (uploaded.storedOnServer) {
                updatedGallery.push(uploaded.url);
                changed = true;
              } else {
                updatedGallery.push(url);
              }
            } else {
              updatedGallery.push(url);
            }
          }
          nextGallery = updatedGallery;
        }
        if (changed) {
          await onUpsertProduct(
            {
              ...product,
              ...(nextImageUrl ? { imageUrl: nextImageUrl } : {}),
              ...(nextGallery ? { galleryUrls: nextGallery } : {}),
            },
            false
          );
          migratedCount += 1;
        }
      }
      if (migratedCount > 0) {
        showToast(`${migratedCount} загварын зургийг хурдан сервер URL болгож шилжүүллээ.`);
      } else {
        setErrorMsg('Зургийг серверт байршуулах боломжгүй байлаа. Түр хүлээгээд дахин оролдоно уу.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Зураг шилжүүлэхэд алдаа гарлаа.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleGalleryUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploadingPhoto(true);
    setErrorMsg(null);
    try {
      const idToken = user ? await user.getIdToken().catch(() => null) : null;
      const res = await uploadProductImageToServer(file, idToken, {
        maxDim: 1100,
        maxChars: 120000,
        prefix: `${productDraft.sku || 'prod'}-hover`,
      });
      setProductDraft((d) => ({
        ...d,
        galleryUrls: [res.url],
      }));
      showToast('Hover зураг амжилттай орлоо. Хадгалах товчийг дарж баталгаажуулна уу.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Зураг ачаалахад алдаа гарлаа.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleProductSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const isNew = editorMode === 'new';
    if (productDraft.name.trim().length < 2) {
      setErrorMsg('Хувцасны нэр дор хаяж 2 тэмдэгт байх ёстой.');
      return;
    }
    const cleanDesc = productDraft.description.trim() || 'Улирлын Zyvesque загвар.';
    if (cleanDesc.length < 5) {
      setErrorMsg('Тайлбар текст дор хаяж 5 тэмдэгт байх ёстой.');
      return;
    }
    const parsedPrice = Number(productDraft.price) || 0;
    if (parsedPrice <= 0 || parsedPrice > 50000000) {
      setErrorMsg('Үнэ нь 1₮ - 50,000,000₮ хооронд байх ёстой.');
      return;
    }
    const rawCostInput = productDraft.costPrice.trim();
    let parsedCost: number | null = null;
    if (rawCostInput !== '') {
      const candidateCost = Number(rawCostInput);
      if (!Number.isFinite(candidateCost) || candidateCost < 0 || candidateCost > 50000000) {
        setErrorMsg('Өртөг үнэ нь 0₮ - 50,000,000₮ хооронд байх ёстой.');
        return;
      }
      parsedCost = Math.round(candidateCost);
    }

    setBusyAction(true);
    setErrorMsg(null);
    try {
      const cleanSku = isNew
        ? generateInternalSku(productDraft.category)
        : productDraft.sku.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '-') ||
          generateInternalSku(productDraft.category);
      const categoryVisuals = defaultVisualsForCategory(productDraft.category);
      const parsedSizes = productDraft.sizesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 10);
      const finalSizes =
        parsedSizes.length > 0
          ? parsedSizes
          : productDraft.category === 'Accessories'
          ? ['OS']
          : ['S', 'M', 'L', 'XL'];
      const syncedSizeStock = syncSizeStockDraft(
        finalSizes,
        productDraft.sizeStock,
        Math.max(0, Math.floor(Number(productDraft.stock) || 0))
      );
      const totalStock = computeTotalStockFromSizes(syncedSizeStock, finalSizes);

      const product: Product = {
        id: isNew ? cleanSku.toLowerCase() : productDraft.id ?? cleanSku.toLowerCase(),
        name: productDraft.name.trim(),
        sku: cleanSku,
        category: productDraft.category,
        price: Math.max(1, parsedPrice),
        stock: totalStock,
        sizeStock: syncedSizeStock,
        unlimitedStock: productDraft.unlimitedStock,
        featured: productDraft.featured,
        displayOrder:
          typeof productDraft.displayOrder === 'number'
            ? productDraft.displayOrder
            : isNew
            ? products.length
            : undefined,
        fabricSpec: productDraft.fabricSpec.trim() || '450 GSM Хөвөн',
        garmentType: isNew ? categoryVisuals.garmentType : productDraft.garmentType,
        motifType: isNew ? categoryVisuals.motifType : productDraft.motifType,
        dropTag: undefined,
        collectionId: productDraft.collectionId.trim() || undefined,
        releaseAt: productDraft.releaseAt.trim()
          ? datetimeLocalInputToIso(productDraft.releaseAt) || undefined
          : undefined,
        restockAt: productDraft.restockAt.trim()
          ? datetimeLocalInputToIso(productDraft.restockAt) || undefined
          : undefined,
        sizes: finalSizes,
        description: cleanDesc,
        imageUrl: productDraft.imageUrl.trim() || undefined,
        galleryUrls: productDraft.galleryUrls.filter((u) => u.trim().length > 0).slice(0, 4),
        customSizeChart: productDraft.useCustomSizeChart
          ? sanitizeCustomSizeChart(productDraft.customSizeChart)
          : undefined,
        active: productDraft.active,
      };

      await onUpsertProduct(product, isNew);
      if (onSaveProductCost) {
        if (parsedCost !== null) {
          await onSaveProductCost(product.id, parsedCost);
        } else if (!isNew && productCosts[product.id] !== undefined) {
          await onSaveProductCost(product.id, null);
        }
      }
      showToast(
        isNew
          ? `«${product.name}» загвар шинээр хадгалагдлаа.`
          : `«${product.name}» загварын зураг болон текст шинэчлэгдлээ.`
      );
      setEditorMode('closed');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Бүтээгдэхүүн хадгалахад алдаа гарлаа.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleSaveInlineCost = async (productId: string) => {
    if (!onSaveProductCost) return;
    const raw = inlineCostDraft.trim();
    if (raw === '') {
      setBusyAction(true);
      setErrorMsg(null);
      try {
        await onSaveProductCost(productId, null);
        setInlineCostEditId(null);
        setInlineCostDraft('');
        showToast('Өртөг үнэ арилгагдлаа.');
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Өртөг үнэ хадгалахад алдаа гарлаа.');
      } finally {
        setBusyAction(false);
      }
      return;
    }
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 50000000) {
      setErrorMsg('Өртөг үнэ нь 0₮ - 50,000,000₮ хооронд байх ёстой.');
      return;
    }
    setBusyAction(true);
    setErrorMsg(null);
    try {
      await onSaveProductCost(productId, Math.round(parsed));
      setInlineCostEditId(null);
      setInlineCostDraft('');
      showToast('Өртөг үнэ шинэчлэгдлээ.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Өртөг үнэ хадгалахад алдаа гарлаа.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleQuickStockDelta = async (product: Product, delta: number) => {
    setBusyAction(true);
    setErrorMsg(null);
    try {
      const sizes = product.sizes.length > 0 ? product.sizes : ['OS'];
      const currentMap = syncSizeStockDraft(sizes, product.sizeStock, product.stock);
      const targetSize =
        delta < 0
          ? sizes.find((s) => (currentMap[s] ?? 0) > 0) ?? sizes[0]
          : sizes[0];
      const nextMap: Record<string, number> = {
        ...currentMap,
        [targetSize]: Math.max(0, (currentMap[targetSize] ?? 0) + delta),
      };
      const nextTotal = computeTotalStockFromSizes(nextMap, sizes);
      await onUpsertProduct(
        {
          ...product,
          sizes,
          sizeStock: nextMap,
          stock: nextTotal,
        },
        false
      );
      showToast(`«${product.name}» (${targetSize}) үлдэгдэл шинэчлэгдлээ.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Үлдэгдэл шинэчлэхэд алдаа гарлаа.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleQuickSizeStockDelta = async (product: Product, size: string, delta: number) => {
    setBusyAction(true);
    setErrorMsg(null);
    try {
      const sizes = product.sizes.length > 0 ? product.sizes : ['OS'];
      const currentMap = syncSizeStockDraft(sizes, product.sizeStock, product.stock);
      const nextVal = Math.max(0, (currentMap[size] ?? 0) + delta);
      const nextMap: Record<string, number> = {
        ...currentMap,
        [size]: nextVal,
      };
      const nextTotal = computeTotalStockFromSizes(nextMap, sizes);
      await onUpsertProduct(
        {
          ...product,
          sizes,
          sizeStock: nextMap,
          stock: nextTotal,
        },
        false
      );
      showToast(`«${product.name}» · ${size} размер: ${nextVal}ш`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Размерийн үлдэгдэл шинэчлэхэд алдаа гарлаа.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleSaveDisplaySettings = async () => {
    const parsedLimit = Math.min(
      200,
      Math.max(0, Math.floor(Number(frontPageLimitDraft) || 0))
    );
    setBusyAction(true);
    setErrorMsg(null);
    try {
      await onUpdateStoreConfig({
        ...storeConfig,
        frontPageProductLimit: parsedLimit,
        productCardDisplay: cardDisplayForm,
      });
      setFrontPageLimitDraft(String(parsedLimit));
      showToast('Нүүр хуудасны тоо болон картын харагдцын тохиргоо хадгалагдлаа.');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Харагдцын тохиргоо хадгалахад алдаа гарлаа.'
      );
    } finally {
      setBusyAction(false);
    }
  };

  const handleToggleFeatured = async (product: Product) => {
    const nextVal = !product.featured;
    setBusyAction(true);
    setErrorMsg(null);
    try {
      await onUpsertProduct({ ...product, featured: nextVal }, false);
      showToast(
        nextVal
          ? `«${product.name}» нүүр хуудасны Онцлох хэсэгт нэмэгдлээ.`
          : `«${product.name}» Онцлох хэсгээс хасагдлаа.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Онцлох төлөв өөрчлөхөд алдаа гарлаа.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleMoveProductOrder = async (productId: string, direction: -1 | 1) => {
    const idx = products.findIndex((p) => p.id === productId);
    const targetIdx = idx + direction;
    if (idx < 0 || targetIdx < 0 || targetIdx >= products.length) return;
    setBusyAction(true);
    setErrorMsg(null);
    try {
      const normalized = products.map((p, i) => ({
        ...p,
        displayOrder: typeof p.displayOrder === 'number' ? p.displayOrder : i,
      }));
      const a = normalized[idx];
      const b = normalized[targetIdx];
      const orderA = a.displayOrder;
      const orderB = b.displayOrder === orderA ? targetIdx : b.displayOrder;
      const nextAOrder = orderA === orderB ? targetIdx : orderB;
      const nextBOrder = orderA === orderB ? idx : orderA;
      await Promise.all([
        onUpsertProduct({ ...a, displayOrder: nextAOrder }, false),
        onUpsertProduct({ ...b, displayOrder: nextBOrder }, false),
      ]);
      showToast('Барааны дэлгүүрт харагдах дараалал шинэчлэгдлээ.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Дараалал өөрчлөхөд алдаа гарлаа.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleDeleteProductConfirm = async (product: Product) => {
    setBusyAction(true);
    setErrorMsg(null);
    try {
      await onDeleteProduct(product.id);
      setConfirmDeleteProductId(null);
      if (productDraft.id === product.id) setEditorMode('closed');
      showToast(`«${product.name}» загвар устгагдлаа.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Загвар устгахад алдаа гарлаа.');
    } finally {
      setBusyAction(false);
    }
  };

  const persistCategories = async (nextCategories: StoreCategory[], toastMessage: string) => {
    const cleaned = nextCategories
      .map((c) => ({ id: c.id.trim().slice(0, 40), label: c.label.trim().slice(0, 60) }))
      .filter((c) => c.id.length > 0 && c.label.length > 0)
      .slice(0, 20);

    const syncedContent: SiteContent = { ...contentForm };
    for (const c of cleaned) {
      if (c.id === 'Outerwear') syncedContent.categoryOuterwearLabel = c.label;
      if (c.id === 'Hoodies') syncedContent.categoryHoodiesLabel = c.label;
      if (c.id === 'Tees') syncedContent.categoryTeesLabel = c.label;
      if (c.id === 'Bottoms') syncedContent.categoryBottomsLabel = c.label;
      if (c.id === 'Accessories') syncedContent.categoryAccessoriesLabel = c.label;
    }

    setBusyAction(true);
    setErrorMsg(null);
    try {
      setCategoriesForm(cleaned);
      setContentForm(syncedContent);
      await onUpdateStoreConfig({
        ...storeConfig,
        categories: cleaned,
        siteContent: syncedContent,
      });
      showToast(toastMessage);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Ангилал хадгалахад алдаа гарлаа.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleAddCategory = async () => {
    const label = newCategoryLabel.trim().slice(0, 60);
    if (!label) {
      setErrorMsg('Шинэ ангиллын нэрийг оруулна уу.');
      return;
    }
    if (categoriesForm.length >= 20) {
      setErrorMsg('Дээд тал нь 20 ангилал үүсгэх боломжтой.');
      return;
    }
    if (categoriesForm.some((c) => c.label.toLowerCase() === label.toLowerCase())) {
      setErrorMsg('Ижил нэртэй ангилал аль хэдийн байна.');
      return;
    }
    const id = generateCategoryId(
      label,
      categoriesForm.map((c) => c.id)
    );
    setNewCategoryLabel('');
    await persistCategories([...categoriesForm, { id, label }], `«${label}» ангилал нэмэгдлээ.`);
  };

  const handleQuickAddCategory = async (presetId: string, label: string) => {
    if (categoriesForm.length >= 20) {
      setErrorMsg('Дээд тал нь 20 ангилал үүсгэх боломжтой.');
      return;
    }
    if (
      categoriesForm.some(
        (c) => c.id.toLowerCase() === presetId.toLowerCase() || c.label.toLowerCase() === label.toLowerCase()
      )
    ) {
      return;
    }
    const existingIds = categoriesForm.map((c) => c.id);
    const id = existingIds.some((existing) => existing.toLowerCase() === presetId.toLowerCase())
      ? generateCategoryId(presetId, existingIds)
      : presetId;
    await persistCategories([...categoriesForm, { id, label }], `«${label}» ангилал нэмэгдлээ.`);
  };

  const handleRemoveCategory = async (catId: string) => {
    const target = categoriesForm.find((c) => c.id === catId);
    const next = categoriesForm.filter((c) => c.id !== catId);
    await persistCategories(
      next,
      target ? `«${target.label}» ангилал устгагдлаа.` : 'Ангилал устгагдлаа.'
    );
  };

  const handleMoveCategory = async (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= categoriesForm.length) return;
    const next = [...categoriesForm];
    const [moved] = next.splice(index, 1);
    next.splice(targetIndex, 0, moved);
    await persistCategories(next, 'Ангиллын дараалал шинэчлэгдлээ.');
  };

  const handleSaveSiteContent = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction(true);
    setErrorMsg(null);
    try {
      const updatedCategories = activeCategories.map((c) => {
        if (c.id === 'Outerwear') return { ...c, label: contentForm.categoryOuterwearLabel };
        if (c.id === 'Hoodies') return { ...c, label: contentForm.categoryHoodiesLabel };
        if (c.id === 'Tees') return { ...c, label: contentForm.categoryTeesLabel };
        if (c.id === 'Bottoms') return { ...c, label: contentForm.categoryBottomsLabel };
        if (c.id === 'Accessories') return { ...c, label: contentForm.categoryAccessoriesLabel };
        return c;
      });
      setCategoriesForm(updatedCategories);
      await onUpdateStoreConfig({
        ...storeConfig,
        categories: updatedCategories,
        sizeCharts: sizeChartsForm,
        siteContent: contentForm,
      });
      showToast('Хуудасны бүх текст болон хэмжээний хүснэгт амжилттай хадгалагдлаа.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Хуудасны текст хадгалахад алдаа гарлаа.');
    } finally {
      setBusyAction(false);
    }
  };

  const handlePersistDropBanner = async (
    nextContent: SiteContent,
    toastMsg = 'Тоолуурын баннерын тохиргоо хадгалагдлаа.'
  ) => {
    setBusyAction(true);
    setErrorMsg(null);
    try {
      await onUpdateStoreConfig({
        ...storeConfig,
        siteContent: nextContent,
      });
      showToast(toastMsg);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Тоолуурын баннер хадгалахад алдаа гарлаа.');
    } finally {
      setBusyAction(false);
    }
  };

  const applyDropPresetHours = (hours: number) => {
    const targetIso = new Date(Date.now() + hours * 3600 * 1000).toISOString();
    setContentForm((prev) => ({
      ...prev,
      dropBannerTargetIso: targetIso,
    }));
  };

  const handleSaveBankConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction(true);
    setErrorMsg(null);
    try {
      await onUpdateStoreConfig({
        ...bankForm,
        currency: 'MNT',
        categories: storeConfig.categories,
        collections: storeConfig.collections,
        bundles: storeConfig.bundles,
        sizeCharts: storeConfig.sizeCharts,
        siteContent: mergeSiteContent(storeConfig.siteContent),
        textOffsets: storeConfig.textOffsets,
        textStyles: storeConfig.textStyles,
        customTexts: storeConfig.customTexts,
      });
      showToast('Хүлээн авах банкны дансны тохиргоо хадгалагдлаа.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Банкны тохиргоо хадгалахад алдаа гарлаа.');
    } finally {
      setBusyAction(false);
    }
  };

  const persistBundles = async (nextBundles: ProductBundle[], toastMsg: string) => {
    setBusyAction(true);
    setErrorMsg(null);
    try {
      const sanitized = sanitizeBundles(nextBundles);
      await onUpdateStoreConfig({
        ...storeConfig,
        siteContent: mergeSiteContent(storeConfig.siteContent),
        bundles: sanitized,
      });
      showToast(toastMsg);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Багц санал хадгалахад алдаа гарлаа.');
    } finally {
      setBusyAction(false);
    }
  };

  const persistCollections = async (nextCollections: StoreCollection[], toastMsg: string) => {
    setBusyAction(true);
    setErrorMsg(null);
    try {
      const sanitized = sanitizeCollections(nextCollections);
      await onUpdateStoreConfig({
        ...storeConfig,
        siteContent: mergeSiteContent(storeConfig.siteContent),
        collections: sanitized,
      });
      showToast(toastMsg);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Цуглуулга хадгалахад алдаа гарлаа.');
    } finally {
      setBusyAction(false);
    }
  };

  const resetCollectionForm = () => {
    setEditingCollectionId(null);
    setCollectionNameDraft('');
    setCollectionKickerDraft('');
    setCollectionSubtitleDraft('');
    setCollectionActiveDraft(true);
  };

  const handleEditCollection = (col: StoreCollection) => {
    setEditingCollectionId(col.id);
    setCollectionNameDraft(col.name);
    setCollectionKickerDraft(col.kicker ?? '');
    setCollectionSubtitleDraft(col.subtitle ?? '');
    setCollectionActiveDraft(col.active);
    setErrorMsg(null);
  };

  const handleSaveCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = collectionNameDraft.trim();
    if (cleanName.length < 2) {
      setErrorMsg('Цуглуулгын нэр дор хаяж 2 тэмдэгт байх ёстой.');
      return;
    }
    if (!editingCollectionId && configuredCollections.length >= MAX_COLLECTIONS) {
      setErrorMsg(`Хамгийн ихдээ ${MAX_COLLECTIONS} цуглуулга үүсгэх боломжтой.`);
      return;
    }
    const id =
      editingCollectionId ??
      generateCollectionId(
        cleanName,
        configuredCollections.map((c) => c.id)
      );
    const nextEntry: StoreCollection = {
      id,
      name: cleanName.slice(0, 80),
      ...(collectionKickerDraft.trim() ? { kicker: collectionKickerDraft.trim().slice(0, 60) } : {}),
      ...(collectionSubtitleDraft.trim()
        ? { subtitle: collectionSubtitleDraft.trim().slice(0, 300) }
        : {}),
      active: collectionActiveDraft,
    };
    const nextList = editingCollectionId
      ? configuredCollections.map((c) => (c.id === editingCollectionId ? nextEntry : c))
      : [...configuredCollections, nextEntry];

    await persistCollections(
      nextList,
      editingCollectionId
        ? `«${nextEntry.name}» цуглуулга шинэчлэгдлээ.`
        : `«${nextEntry.name}» цуглуулга нэмэгдлээ.`
    );
    resetCollectionForm();
  };

  const handleToggleCollectionActive = async (col: StoreCollection) => {
    const nextList = configuredCollections.map((c) =>
      c.id === col.id ? { ...c, active: !c.active } : c
    );
    await persistCollections(
      nextList,
      !col.active
        ? `«${col.name}» цуглуулга дэлгүүрт идэвхэжлээ.`
        : `«${col.name}» цуглуулга түр нуугдлаа.`
    );
  };

  const handleMoveCollection = async (idx: number, direction: -1 | 1) => {
    const target = idx + direction;
    if (target < 0 || target >= configuredCollections.length) return;
    const next = [...configuredCollections];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    await persistCollections(next, 'Цуглуулгын дараалал шинэчлэгдлээ.');
  };

  const handleDeleteCollection = async (colId: string) => {
    const col = configuredCollections.find((c) => c.id === colId);
    const nextList = configuredCollections.filter((c) => c.id !== colId);
    await persistCollections(
      nextList,
      col ? `«${col.name}» цуглуулга устгагдлаа.` : 'Цуглуулга устгагдлаа.'
    );
    setConfirmDeleteCollectionId(null);
    if (editingCollectionId === colId) resetCollectionForm();
    if (expandedCollectionId === colId) setExpandedCollectionId(null);
  };

  const handleToggleProductCollection = async (product: Product, collectionId: string) => {
    const isAssigned = product.collectionId === collectionId;
    setBusyAction(true);
    setErrorMsg(null);
    try {
      await onUpsertProduct(
        {
          ...product,
          collectionId: isAssigned ? undefined : collectionId,
        },
        false
      );
      showToast(
        isAssigned
          ? `«${product.name}» загварыг цуглуулгаас хаслаа.`
          : `«${product.name}» загварыг цуглуулгад нэмлээ.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Загварын цуглуулга шинэчлэхэд алдаа гарлаа.');
    } finally {
      setBusyAction(false);
    }
  };

  const resetBundleForm = () => {
    setEditingBundleId(null);
    setBundleName('');
    setBundleDescription('');
    setBundlePrice('');
    setBundleItemsDraft([]);
    setBundleProductToAdd('');
    setBundleImageUrl('');
    setBundleFeatured(false);
    setBundleActive(true);
  };

  const handleEditBundle = (bundle: ProductBundle) => {
    setEditingBundleId(bundle.id);
    setBundleName(bundle.name);
    setBundleDescription(bundle.description ?? '');
    setBundlePrice(String(bundle.bundlePrice));
    setBundleItemsDraft(bundle.items.map((item) => ({ ...item })));
    setBundleProductToAdd('');
    setBundleImageUrl(bundle.imageUrl ?? '');
    setBundleFeatured(Boolean(bundle.featured));
    setBundleActive(Boolean(bundle.active));
    setErrorMsg(null);
  };

  const handleAddProductToBundleDraft = () => {
    const productId = bundleProductToAdd || products.find((p) => !bundleItemsDraft.some((i) => i.productId === p.id))?.id || '';
    if (!productId) {
      setErrorMsg('Багцад нэмэх бараа сонгоно уу.');
      return;
    }
    setErrorMsg(null);
    setBundleItemsDraft((prev) => {
      const existing = prev.find((i) => i.productId === productId);
      if (existing) {
        return prev.map((i) =>
          i.productId === productId ? { ...i, quantity: Math.min(10, i.quantity + 1) } : i
        );
      }
      if (prev.length >= MAX_BUNDLE_ITEMS) {
        setErrorMsg(`Нэг багцад дээд тал нь ${MAX_BUNDLE_ITEMS} төрлийн бараа оруулна.`);
        return prev;
      }
      return [...prev, { productId, quantity: 1 }];
    });
    setBundleProductToAdd('');
  };

  const handleUpdateBundleItemQty = (productId: string, nextQty: number) => {
    const qty = Math.min(10, Math.max(1, Math.floor(nextQty) || 1));
    setBundleItemsDraft((prev) =>
      prev.map((item) => (item.productId === productId ? { ...item, quantity: qty } : item))
    );
  };

  const handleRemoveBundleItemFromDraft = (productId: string) => {
    setBundleItemsDraft((prev) => prev.filter((item) => item.productId !== productId));
  };

  const handleBundleImageUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploadingBundleImage(true);
    setErrorMsg(null);
    try {
      const idToken = user ? await user.getIdToken().catch(() => null) : null;
      const res = await uploadProductImageToServer(file, idToken, {
        maxDim: 1100,
        maxChars: 160000,
        prefix: `bundle-${Date.now().toString(36)}`,
      });
      setBundleImageUrl(res.url);
      showToast('Багцын зураг амжилттай байршлаа. Хадгалах товчийг дарна уу.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Багцын зураг ачаалахад алдаа гарлаа.');
    } finally {
      setUploadingBundleImage(false);
    }
  };

  const handleSaveBundle = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = bundleName.trim().slice(0, 80);
    if (cleanName.length < 2) {
      setErrorMsg('Багцын нэр дор хаяж 2 тэмдэгт байх ёстой.');
      return;
    }
    if (bundleItemsDraft.length === 0) {
      setErrorMsg('Багцад дор хаяж 1 бараа нэмнэ үү.');
      return;
    }
    const parsedPrice = Math.round(Number(bundlePrice));
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setErrorMsg('Багцын үнэ 0-ээс их байх ёстой.');
      return;
    }
    if (!editingBundleId && configuredBundles.length >= MAX_BUNDLES) {
      setErrorMsg(`Дээд тал нь ${MAX_BUNDLES} багц санал үүсгэх боломжтой.`);
      return;
    }

    const cleanId =
      editingBundleId ??
      generateBundleId(
        cleanName,
        configuredBundles.map((b) => b.id)
      );
    const cleanDesc = bundleDescription.trim().slice(0, 300);
    const cleanImg = bundleImageUrl.trim().slice(0, 450000);

    const nextBundle: ProductBundle = {
      id: cleanId,
      name: cleanName,
      ...(cleanDesc ? { description: cleanDesc } : {}),
      bundlePrice: Math.min(50000000, parsedPrice),
      items: bundleItemsDraft.map((i) => ({
        productId: i.productId,
        quantity: Math.min(10, Math.max(1, Math.floor(i.quantity))),
      })),
      ...(cleanImg ? { imageUrl: cleanImg } : {}),
      ...(bundleFeatured ? { featured: true } : {}),
      active: bundleActive,
    };

    const nextList = editingBundleId
      ? configuredBundles.map((b) => (b.id === editingBundleId ? nextBundle : b))
      : [...configuredBundles, nextBundle];

    await persistBundles(
      nextList,
      editingBundleId
        ? `«${cleanName}» багц санал шинэчлэгдлээ.`
        : `«${cleanName}» багц санал нэмэгдлээ.`
    );
    resetBundleForm();
  };

  const handleToggleBundleActive = async (bundleId: string) => {
    const target = configuredBundles.find((b) => b.id === bundleId);
    if (!target) return;
    const nextList = configuredBundles.map((b) =>
      b.id === bundleId ? { ...b, active: !b.active } : b
    );
    await persistBundles(
      nextList,
      `«${target.name}» багц ${target.active ? 'түр зогсоолоо' : 'идэвхжлээ'}.`
    );
  };

  const handleDeleteBundle = async (bundleId: string) => {
    const target = configuredBundles.find((b) => b.id === bundleId);
    const nextList = configuredBundles.filter((b) => b.id !== bundleId);
    await persistBundles(
      nextList,
      target ? `«${target.name}» багц санал устгагдлаа.` : 'Багц санал устгагдлаа.'
    );
    if (editingBundleId === bundleId) {
      resetBundleForm();
    }
    setConfirmDeleteBundleId(null);
  };

  const handleExportStoreBackup = () => {
    const payload: StoreBackupSnapshot = {
      version: 1,
      savedAt: new Date().toISOString(),
      storeConfig: {
        ...storeConfig,
        siteContent: mergeSiteContent(storeConfig.siteContent),
      },
      products,
      ...(Object.keys(productCosts).length > 0 ? { productCosts } : {}),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zyvesque-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Дэлгүүрийн бүх текст, тохиргоо ба барааны нөөц файл татагдлаа.');
  };

  const handleRestoreBackupData = async (backup: {
    storeConfig?: StoreConfig;
    products?: Product[];
    productCosts?: Record<string, number>;
  }) => {
    setBusyAction(true);
    setErrorMsg(null);
    try {
      const result = await onImportStoreBackup(backup);
      showToast(
        `Мэдээллийн санд амжилттай сэргээгдлээ (${result.configImported ? 'текст ба тохиргоо' : ''}${
          result.configImported && result.productsImported > 0 ? ', ' : ''
        }${result.productsImported > 0 ? `${result.productsImported} бараа` : ''}).`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Нөөц сэргээхэд алдаа гарлаа.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleImportStoreBackupFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<StoreBackupSnapshot>;
      if (!parsed || typeof parsed !== 'object' || (!parsed.storeConfig && !Array.isArray(parsed.products))) {
        setErrorMsg('Буруу нөөц файл байна. Zyvesque JSON нөөц файл сонгоно уу.');
        return;
      }
      await handleRestoreBackupData({
        storeConfig: parsed.storeConfig,
        products: Array.isArray(parsed.products) ? parsed.products : undefined,
        productCosts: parsed.productCosts,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'JSON файл уншихад алдаа гарлаа.');
    }
  };

  const handleAddAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newAdminUid.trim().length < 3 || !newAdminEmail.includes('@')) {
      setErrorMsg('Хүчинтэй Firebase UID болон имэйл хаяг оруулна уу.');
      return;
    }
    setBusyAction(true);
    setErrorMsg(null);
    try {
      await onAddAdminUser(newAdminUid.trim(), newAdminEmail.trim(), newAdminRole);
      setNewAdminUid('');
      setNewAdminEmail('');
      showToast('Firestore /admins хэсэгт админ эрх нэмэгдлээ.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Админ хэрэглэгч нэмэхэд алдаа гарлаа.');
    } finally {
      setBusyAction(false);
    }
  };

  const tabTitles: Record<AdminTab, string> = {
    overview: 'Борлуулалтын тойм',
    profit: 'Ашиг ба Өртгийн шинжилгээ',
    transfers: 'Банкны шилжүүлгийн бүртгэл',
    inventory: 'Хувцас, Зураг ба Агуулах',
    categories: 'Ангилал удирдах',
    collections: 'Цуглуулгууд удирдах',
    bundles: 'Багц санал удирдах',
    content: 'Хуудасны текст ба Хэмжээ',
    bank: 'Банкны данс',
    access: 'Эзэмшигчийн аюулгүй байдал ба Эрх',
  };

  const navItems: Array<{
    id: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'overview', label: 'Ерөнхий тойм', icon: BarChart3 },
    { id: 'profit', label: 'Ашиг & Өртөг', icon: Wallet },
    {
      id: 'transfers',
      label: 'Банкны шилжүүлэг',
      icon: Landmark,
      badge: allTimePendingCount > 0 ? allTimePendingCount : undefined,
    },
    {
      id: 'inventory',
      label: 'Хувцас & Зураг',
      icon: Package,
      badge: lowStockProducts.length > 0 ? lowStockProducts.length : undefined,
    },
    {
      id: 'categories',
      label: 'Ангилал',
      icon: Tag,
      badge: activeCategories.length > 0 ? activeCategories.length : undefined,
    },
    {
      id: 'collections',
      label: 'Цуглуулгууд',
      icon: BookOpen,
      badge: activeCollectionCount > 0 ? activeCollectionCount : undefined,
    },
    {
      id: 'bundles',
      label: 'Багц санал',
      icon: Layers,
      badge: activeBundleCount > 0 ? activeBundleCount : undefined,
    },
    { id: 'content', label: 'Хуудасны текст', icon: Type },
    { id: 'bank', label: 'Банкны данс', icon: ShieldCheck },
    { id: 'access', label: 'Эзэмшигчийн эрх', icon: KeyRound },
  ];

  const handleSelectTab = (tab: AdminTab) => {
    if (tab === 'bank') {
      setBankForm(storeConfig);
    } else if (tab === 'categories') {
      setCategoriesForm(resolveStoreCategories(storeConfig));
    } else if (tab === 'content') {
      setContentForm(mergeSiteContent(storeConfig.siteContent));
      setSizeChartsForm(resolveStoreSizeCharts(storeConfig));
      setCategoriesForm(resolveStoreCategories(storeConfig));
    }
    setActiveTab(tab);
  };

  return (
    <>
    <div className={`relative min-h-screen overflow-x-hidden ${printableOrders.length > 0 ? 'print:hidden' : ''}`}>
      <div className="print:hidden">
        <SpaceBackdrop />
      </div>
      <div className={`relative z-10 flex min-h-screen flex-col lg:flex-row ${t.canvas}`}>
        {/* Frosted Glass Sidebar Navigation */}
        <aside className={`w-full shrink-0 border-b lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:flex-col lg:border-b-0 lg:border-r ${t.panel}`}>
          <div className={`flex h-16 items-center justify-between border-b px-5 ${t.borderSoft}`}>
            <ZyvesqueNavbarLogo className="h-9 w-auto shrink-0" />
            <button
              type="button"
              onClick={onBackToStore}
              className={`text-xs font-medium lg:hidden cursor-pointer ${t.textMuted}`}
            >
              Дэлгүүр
            </button>
          </div>

          <nav aria-label="Админ хэсгүүд" className="flex gap-1.5 overflow-x-auto p-3 lg:flex-col">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTab(item.id)}
                  className={`flex items-center justify-between gap-2.5 rounded-lg px-3.5 py-2.5 text-[13px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? t.navActive : t.navIdle
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </span>
                  {item.badge !== undefined && (
                    <span className="font-mono-data rounded-md bg-amber-400/15 px-1.5 py-0.5 text-[11px] text-amber-300">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className={`hidden border-t p-4 lg:mt-auto lg:block ${t.borderSoft}`}>
            <p className={`text-[11px] font-medium ${t.accentText}`}>Баталгаажсан эзэмшигч</p>
            <p className={`mt-0.5 truncate font-mono-data text-xs ${t.textMuted}`}>
              {user?.email}
            </p>
            <button
              type="button"
              onClick={() => void onSignOut()}
              className={`mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium cursor-pointer ${t.btnSecondary}`}
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Гарах</span>
            </button>
          </div>
        </aside>

        {/* Main Content Area */}
        <div className="flex flex-1 flex-col">
          {/* Frosted Glass Top Bar */}
          <header className={`sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b px-6 ${t.panel}`}>
            <div className="flex items-center gap-2 text-sm">
              <span className={t.textMuted}>Zyvesque Админ</span>
              <span className={t.textFaint} aria-hidden="true">
                /
              </span>
              <h1 className={`font-semibold ${t.textPrimary}`}>{tabTitles[activeTab]}</h1>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => handleDownloadCsv(adminOrders)}
                className={`hidden sm:inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${t.btnSecondary}`}
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>CSV</span>
              </button>
              <button
                type="button"
                onClick={handleExportStoreBackup}
                disabled={busyAction}
                title="Бүх текст, тохиргоо ба барааг JSON нөөц файл болгон татах"
                className={`hidden md:inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${t.btnSecondary}`}
              >
                <Database className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Нөөц татах</span>
              </button>
              <button
                type="button"
                onClick={onBackToStore}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs whitespace-nowrap shrink-0 cursor-pointer ${t.btnPrimary}`}
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Дэлгүүр үзэх</span>
              </button>
            </div>
          </header>

          <main className="mx-auto w-full max-w-[1280px] flex-1 p-6 lg:p-8">
            <input
              ref={backupFileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={(e) => void handleImportStoreBackupFile(e)}
              className="hidden"
            />
            {storeConfigExistsInDb === false && previousProjectBackup && (
              <div
                className={`mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 ${t.card}`}
              >
                <div className="min-w-0">
                  <p className={`text-xs font-semibold ${t.textPrimary}`}>
                    Өмнөх Firebase өгөгдлийн сангийн нөөц олдлоо
                  </p>
                  <p className={`mt-0.5 text-xs ${t.textMuted}`}>
                    Энэ шинэ мэдээллийн сан хоосон байна. Өмнөх текст, тохиргоо болон{' '}
                    {previousProjectBackup.products.length} барааг шууд энэ мэдээллийн сан руу
                    хуулж сэргээж болно.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={() => void handleRestoreBackupData(previousProjectBackup)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs whitespace-nowrap shrink-0 cursor-pointer ${t.btnPrimary}`}
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Өмнөх өгөгдлөө сэргээх</span>
                </button>
              </div>
            )}
            {feedbackMsg && (
              <div role="status" className={`mb-6 rounded-lg border px-4 py-3 text-xs ${t.toastOk}`}>
                {feedbackMsg}
              </div>
            )}
            {errorMsg && (
              <div role="alert" className={`mb-6 rounded-lg border px-4 py-3 text-xs ${t.toastErr}`}>
                {errorMsg}
              </div>
            )}

          {/* OVERVIEW TAB */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* Date Range Selector + Low-Stock Alert Strip */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className={`flex flex-wrap gap-1 rounded-lg border p-1 ${t.panel}`}>
                  {(
                    [
                      ['today', 'Өнөөдөр'],
                      ['7d', '7 хоног'],
                      ['30d', '30 хоног'],
                      ['month', 'Энэ сар'],
                      ['all', 'Бүх цаг'],
                    ] as const
                  ).map(([presetId, presetLabel]) => (
                    <button
                      key={presetId}
                      type="button"
                      onClick={() => setDateRange(presetId)}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                        dateRange === presetId ? t.navActive : t.textMuted
                      }`}
                    >
                      {presetLabel}
                    </button>
                  ))}
                </div>

                {lowStockProducts.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setInventoryStockFilter('low');
                      handleSelectTab('inventory');
                    }}
                    className="inline-flex items-center gap-2 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-300 hover:bg-amber-500/20 cursor-pointer"
                  >
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {lowStockProducts.length} загвар бага үлдэгдэлтэй ({outOfStockCount} дууссан)
                    </span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className={`rounded-xl border p-5 ${t.card}`}>
                  <div className="flex items-center justify-between gap-2">
                    <p className={`text-xs font-medium ${t.textMuted}`}>Нийт захиалгын дүн</p>
                    {dateRange !== 'all' && periodComparison.deltas.grossRevenuePct !== null && (
                      <span
                        className={`inline-flex items-center gap-0.5 font-mono-data text-[11px] font-semibold ${
                          periodComparison.deltas.grossRevenuePct >= 0
                            ? 'text-emerald-400'
                            : 'text-rose-400'
                        }`}
                      >
                        {periodComparison.deltas.grossRevenuePct >= 0 ? (
                          <TrendingUp className="h-3 w-3" aria-hidden="true" />
                        ) : (
                          <TrendingDown className="h-3 w-3" aria-hidden="true" />
                        )}
                        {periodComparison.deltas.grossRevenuePct >= 0 ? '+' : ''}
                        {periodComparison.deltas.grossRevenuePct}%
                      </span>
                    )}
                  </div>
                  <p className={`font-mono-data mt-2 text-2xl font-semibold ${t.textPrimary}`}>
                    {formatCurrency(metrics.grossRevenue)}
                  </p>
                  <p className={`mt-1 text-xs ${t.textFaint}`}>
                    Нийт {metrics.totalOrders} захиалга
                  </p>
                </div>

                <div className={`rounded-xl border p-5 ${t.card}`}>
                  <div className="flex items-center justify-between gap-2">
                    <p className={`text-xs font-medium ${t.textMuted}`}>Баталгаажсан орлого</p>
                    {dateRange !== 'all' && periodComparison.deltas.verifiedRevenuePct !== null && (
                      <span
                        className={`inline-flex items-center gap-0.5 font-mono-data text-[11px] font-semibold ${
                          periodComparison.deltas.verifiedRevenuePct >= 0
                            ? 'text-emerald-400'
                            : 'text-rose-400'
                        }`}
                      >
                        {periodComparison.deltas.verifiedRevenuePct >= 0 ? '+' : ''}
                        {periodComparison.deltas.verifiedRevenuePct}%
                      </span>
                    )}
                  </div>
                  <p className="font-mono-data mt-2 text-2xl font-semibold text-emerald-300">
                    {formatCurrency(metrics.verifiedRevenue)}
                  </p>
                  <p className={`mt-1 text-xs ${t.textFaint}`}>
                    {metrics.verifiedCount + metrics.shippedCount} шилжүүлэг баталгаажсан
                  </p>
                </div>

                <div className={`rounded-xl border p-5 ${t.card}`}>
                  <div className="flex items-center justify-between gap-2">
                    <p className={`text-xs font-medium ${t.textMuted}`}>Шалгагдаж буй дүн</p>
                    {dateRange !== 'all' && periodComparison.deltas.pendingRevenuePct !== null && (
                      <span
                        className={`font-mono-data text-[11px] font-semibold ${
                          periodComparison.deltas.pendingRevenuePct >= 0
                            ? 'text-amber-400'
                            : 'text-emerald-400'
                        }`}
                      >
                        {periodComparison.deltas.pendingRevenuePct >= 0 ? '+' : ''}
                        {periodComparison.deltas.pendingRevenuePct}%
                      </span>
                    )}
                  </div>
                  <p className="font-mono-data mt-2 text-2xl font-semibold text-amber-300">
                    {formatCurrency(metrics.pendingRevenue)}
                  </p>
                  <p className={`mt-1 text-xs ${t.textFaint}`}>
                    {metrics.pendingCount} шилжүүлэг хүлээгдэж байна
                  </p>
                </div>

                <div className={`rounded-xl border p-5 ${t.card}`}>
                  <div className="flex items-center justify-between gap-2">
                    <p className={`text-xs font-medium ${t.textMuted}`}>Дундаж захиалга</p>
                    {dateRange !== 'all' && periodComparison.deltas.averageOrderValuePct !== null && (
                      <span
                        className={`font-mono-data text-[11px] font-semibold ${
                          periodComparison.deltas.averageOrderValuePct >= 0
                            ? 'text-emerald-400'
                            : 'text-rose-400'
                        }`}
                      >
                        {periodComparison.deltas.averageOrderValuePct >= 0 ? '+' : ''}
                        {periodComparison.deltas.averageOrderValuePct}%
                      </span>
                    )}
                  </div>
                  <p className={`font-mono-data mt-2 text-2xl font-semibold ${t.accentText}`}>
                    {formatCurrency(metrics.averageOrderValue)}
                  </p>
                  <p className={`mt-1 text-xs ${t.textFaint}`}>Идэвхтэй захиалгын дундаж</p>
                </div>
              </div>

              {/* Revenue Trend Chart */}
              <div className={`rounded-xl border p-6 ${t.card}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className={`text-sm font-semibold ${t.textPrimary}`}>Орлогын чиг хандлага</h2>
                    <p className={`mt-0.5 text-xs ${t.textMuted}`}>
                      Нийт идэвхтэй захиалга болон баталгаажсан орлогын харьцуулалт
                    </p>
                  </div>
                  <div className="flex items-center gap-4 text-[11px]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm bg-[#6F68D8]/45" />
                      <span className={t.textMuted}>Нийт захиалга</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
                      <span className={t.textMuted}>Баталгаажсан</span>
                    </span>
                  </div>
                </div>

                {(() => {
                  const maxRev = Math.max(1, ...trendSeries.map((pt) => pt.revenue));
                  return (
                    <div className="mt-5 grid grid-cols-6 gap-2 sm:grid-cols-10 items-end h-36">
                      {trendSeries.map((pt, idx) => {
                        const totalH = pt.revenue > 0 ? Math.max(8, Math.round((pt.revenue / maxRev) * 100)) : 2;
                        const verifiedH =
                          pt.verifiedRevenue > 0
                            ? Math.max(6, Math.round((pt.verifiedRevenue / maxRev) * 100))
                            : 0;
                        return (
                          <div
                            key={`${pt.label}-${idx}`}
                            title={`${pt.label}: Нийт ${formatCurrency(pt.revenue)} · Баталгаажсан ${formatCurrency(
                              pt.verifiedRevenue
                            )} (${pt.ordersCount} захиалга)`}
                            className="flex h-full flex-col items-center justify-end gap-1.5"
                          >
                            <div className="relative flex h-24 w-full max-w-[34px] items-end justify-center overflow-hidden rounded-t bg-[#6F68D8]/10">
                              <div
                                className="w-full rounded-t bg-[#6F68D8]/45 transition-all"
                                style={{ height: `${totalH}%` }}
                              />
                              {verifiedH > 0 && (
                                <div
                                  className="absolute bottom-0 left-0 right-0 rounded-t bg-emerald-500/85 transition-all"
                                  style={{ height: `${verifiedH}%` }}
                                />
                              )}
                            </div>
                            <span className={`font-mono-data text-[10px] ${t.textFaint}`}>
                              {pt.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>

              {/* 1.1 Status Conversion Donut & 1.2 Size Demand vs Stock */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* 1.1 Order Status & Transfer Conversion Donut */}
                <div className={`rounded-xl border p-6 lg:col-span-5 ${t.card}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className={`text-sm font-semibold ${t.textPrimary}`}>
                        Захиалгын төлөв ба Шилжүүлгийн хөрвөлт
                      </h2>
                      <p className={`mt-0.5 text-xs ${t.textMuted}`}>
                        Шилжүүлэг баталгаажилт болон хүргэлтийн хувь
                      </p>
                    </div>
                    <span className="font-mono-data rounded-md bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                      {statusFunnel.conversionRatePct}% батлагдсан
                    </span>
                  </div>

                  {(() => {
                    const total = Math.max(1, statusFunnel.totalOrders);
                    const r = 52;
                    const c = 2 * Math.PI * r;
                    const segments = [
                      {
                        key: 'verified',
                        label: getOrderStatusLabel('verified', contentForm),
                        count: statusFunnel.verifiedCount,
                        color: '#10B981',
                        dotClass: 'bg-emerald-500',
                      },
                      {
                        key: 'shipped',
                        label: getOrderStatusLabel('shipped', contentForm),
                        count: statusFunnel.shippedCount,
                        color: '#8E82FA',
                        dotClass: 'bg-[#8E82FA]',
                      },
                      {
                        key: 'pending',
                        label: getOrderStatusLabel('pending_verification', contentForm),
                        count: statusFunnel.pendingCount,
                        color: '#F59E0B',
                        dotClass: 'bg-amber-500',
                      },
                      {
                        key: 'cancelled',
                        label: getOrderStatusLabel('cancelled', contentForm),
                        count: statusFunnel.cancelledCount,
                        color: '#F43F5E',
                        dotClass: 'bg-rose-500',
                      },
                    ];

                    let accRatio = 0;
                    return (
                      <div className="mt-5 flex flex-col items-center gap-6 sm:flex-row">
                        <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
                          <svg viewBox="0 0 132 132" className="h-full w-full -rotate-90">
                            <circle
                              cx="66"
                              cy="66"
                              r={r}
                              fill="none"
                              stroke="#252A3B"
                              strokeWidth="14"
                            />
                            {statusFunnel.totalOrders > 0 &&
                              segments.map((seg) => {
                                if (seg.count <= 0) return null;
                                const ratio = seg.count / total;
                                const dashLen = ratio * c;
                                const dashOffset = -accRatio * c;
                                accRatio += ratio;
                                return (
                                  <circle
                                    key={seg.key}
                                    cx="66"
                                    cy="66"
                                    r={r}
                                    fill="none"
                                    stroke={seg.color}
                                    strokeWidth="14"
                                    strokeDasharray={`${dashLen} ${c}`}
                                    strokeDashoffset={dashOffset}
                                  />
                                );
                              })}
                          </svg>
                          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                            <span className={`font-mono-data text-xl font-semibold ${t.textPrimary}`}>
                              {statusFunnel.conversionRatePct}%
                            </span>
                            <span className={`text-[10px] ${t.textFaint}`}>хөрвөлт</span>
                          </div>
                        </div>

                        <div className="w-full flex-1 space-y-2.5 text-xs">
                          {segments.map((seg) => {
                            const pct =
                              statusFunnel.totalOrders > 0
                                ? Math.round((seg.count / statusFunnel.totalOrders) * 100)
                                : 0;
                            return (
                              <div key={seg.key} className="flex items-center justify-between gap-2">
                                <span className="inline-flex items-center gap-2">
                                  <span className={`h-2.5 w-2.5 rounded-full ${seg.dotClass}`} />
                                  <span className={t.textPrimary}>{seg.label}</span>
                                </span>
                                <span className={`font-mono-data ${t.textMuted}`}>
                                  {seg.count} ({pct}%)
                                </span>
                              </div>
                            );
                          })}
                          <div className={`border-t pt-2 text-[11px] ${t.borderSoft} ${t.textMuted}`}>
                            Илгээгдсэн / Баталгаажсан:{' '}
                            <strong className={t.accentText}>{statusFunnel.fulfillmentRatePct}%</strong>
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {/* 1.2 Size Demand vs Remaining Stock */}
                <div className={`rounded-xl border p-6 lg:col-span-7 ${t.card}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className={`text-sm font-semibold ${t.textPrimary}`}>
                        Размерийн эрэлт ба Үлдэгдлийн харьцуулалт
                      </h2>
                      <p className={`mt-0.5 text-xs ${t.textMuted}`}>
                        Аль размер хамгийн их зарагдаж, аль нь нөхөлт шаардлагатай байгааг хянана уу
                      </p>
                    </div>
                    <div className="flex items-center gap-3 text-[11px]">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-sm bg-[#8E82FA]" />
                        <span className={t.textMuted}>Зарагдсан</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
                        <span className={t.textMuted}>Үлдэгдэл</span>
                      </span>
                    </div>
                  </div>

                  {sizeDemandStats.length === 0 ? (
                    <p className={`mt-6 text-xs ${t.textMuted}`}>Размерийн мэдээлэл алга.</p>
                  ) : (
                    (() => {
                      const maxVal = Math.max(
                        1,
                        ...sizeDemandStats.map((s) => Math.max(s.soldUnits, s.currentStock))
                      );
                      return (
                        <div className="mt-4 space-y-3">
                          {sizeDemandStats.map((stat) => {
                            const soldPct =
                              stat.soldUnits > 0
                                ? Math.max(4, Math.round((stat.soldUnits / maxVal) * 100))
                                : 0;
                            const stockPct =
                              stat.currentStock > 0
                                ? Math.max(4, Math.round((stat.currentStock / maxVal) * 100))
                                : 0;
                            const needsRestock = stat.soldUnits > 0 && stat.currentStock <= 3;

                            return (
                              <div key={stat.size} className="space-y-1">
                                <div className="flex items-center justify-between text-xs">
                                  <div className="flex items-center gap-2">
                                    <span className="font-mono-data inline-block min-w-[34px] rounded bg-white/5 px-1.5 py-0.5 text-center text-[11px] font-semibold text-[#E3E7F2]">
                                      {stat.size}
                                    </span>
                                    {needsRestock && (
                                      <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-400">
                                        {stat.currentStock === 0 ? 'Дууссан' : 'Нөхөх шаардлагатай'}
                                      </span>
                                    )}
                                  </div>
                                  <span className={`font-mono-data text-[11px] ${t.textMuted}`}>
                                    Зарагдсан: <strong className={t.accentText}>{stat.soldUnits}ш</strong> ·{' '}
                                    Үлдэгдэл:{' '}
                                    <strong
                                      className={
                                        stat.currentStock === 0
                                          ? 'text-rose-400'
                                          : stat.currentStock <= 5
                                          ? 'text-amber-400'
                                          : 'text-emerald-400'
                                      }
                                    >
                                      {stat.currentStock}ш
                                    </strong>
                                  </span>
                                </div>
                                <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                                  <div
                                    className="h-2 w-full overflow-hidden rounded-full bg-[rgba(12,11,34,0.65)]"
                                    title={`Зарагдсан: ${stat.soldUnits}ш`}
                                  >
                                    <div
                                      className="h-full rounded-full bg-[#8E82FA] transition-all"
                                      style={{ width: `${soldPct}%` }}
                                    />
                                  </div>
                                  <div
                                    className="h-2 w-full overflow-hidden rounded-full bg-[rgba(12,11,34,0.65)]"
                                    title={`Агуулахын үлдэгдэл: ${stat.currentStock}ш`}
                                  >
                                    <div
                                      className={`h-full rounded-full transition-all ${
                                        stat.currentStock === 0
                                          ? 'bg-rose-500'
                                          : stat.currentStock <= 5
                                          ? 'bg-amber-500'
                                          : 'bg-emerald-500'
                                      }`}
                                      style={{ width: `${stockPct}%` }}
                                    />
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })()
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="space-y-6 lg:col-span-5">
                  <div className={`rounded-xl border p-6 ${t.card}`}>
                    <h2 className={`text-sm font-semibold ${t.textPrimary}`}>Ангиллаарх орлого</h2>
                    <div className="mt-4 space-y-4">
                      {metrics.categoryBreakdown.map((cat) => {
                        const maxRev = Math.max(
                          1,
                          ...metrics.categoryBreakdown.map((c) => c.revenue)
                        );
                        const pct = Math.round((cat.revenue / maxRev) * 100);
                        return (
                          <div key={cat.category}>
                            <div className="flex items-center justify-between text-xs">
                              <span className={t.textPrimary}>
                                {getCategoryLabel(cat.category, contentForm, activeCategories)}
                              </span>
                              <span className={`font-mono-data ${t.textMuted}`}>
                                {formatCurrency(cat.revenue)} · {cat.units}ш
                              </span>
                            </div>
                            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[rgba(12,11,34,0.65)]">
                              <div
                                className="h-full rounded-full bg-[#8E82FA]"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className={`rounded-xl border p-6 ${t.card}`}>
                    <h2 className={`text-sm font-semibold ${t.textPrimary}`}>
                      Хамгийн эрэлттэй загварууд
                    </h2>
                    {topProducts.length === 0 ? (
                      <p className={`mt-3 text-xs ${t.textMuted}`}>
                        Сонгосон хугацаанд борлуулалт бүртгэгдээгүй байна.
                      </p>
                    ) : (
                      <ul className={`mt-3 divide-y text-xs ${t.divide}`}>
                        {topProducts.map((item) => (
                          <li key={item.sku} className="flex items-center justify-between py-3">
                            <div>
                              <p className={`font-medium ${t.textPrimary}`}>{item.name}</p>
                              <p className={`font-mono-data text-[11px] ${t.textMuted}`}>
                                {item.units} ширхэг борлуулагдсан
                              </p>
                            </div>
                            <span className={`font-mono-data font-semibold ${t.accentText}`}>
                              {formatCurrency(item.revenue)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                <div className={`rounded-xl border p-6 lg:col-span-7 ${t.card}`}>
                  <div className="flex items-center justify-between">
                    <h2 className={`text-sm font-semibold ${t.textPrimary}`}>
                      Сүүлийн банкны шилжүүлгүүд
                    </h2>
                    <button
                      type="button"
                      onClick={() => handleSelectTab('transfers')}
                      className={`text-xs font-medium hover:underline cursor-pointer ${t.accentText}`}
                    >
                      Бүгдийг харах
                    </button>
                  </div>

                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full text-left text-[13px]">
                      <thead>
                        <tr className={`border-b ${t.borderSoft} ${t.textMuted}`}>
                          <th className="py-2.5 pr-3 font-medium">Захиалга</th>
                          <th className="py-2.5 pr-3 font-medium">Хэрэглэгч</th>
                          <th className="py-2.5 pr-3 font-medium">Гүйлгээний утга</th>
                          <th className="py-2.5 pr-3 font-medium">Төлөв</th>
                          <th className="py-2.5 text-right font-medium">Дүн</th>
                        </tr>
                      </thead>
                      <tbody className={`divide-y ${t.divide}`}>
                        {periodComparison.currentOrders.slice(0, 8).map((order) => (
                          <tr
                            key={order.id}
                            onClick={() => {
                              setSelectedOrderId(order.id);
                              handleSelectTab('transfers');
                            }}
                            className={`cursor-pointer transition-colors ${t.rowHover}`}
                          >
                            <td className={`font-mono-data py-3 pr-3 ${t.accentText}`}>
                              {order.orderNumber}
                            </td>
                            <td className={`py-3 pr-3 ${t.textPrimary}`}>{order.customerName}</td>
                            <td className={`font-mono-data py-3 pr-3 ${t.textMuted}`}>
                              {order.bankTransferRef}
                            </td>
                            <td className={`py-3 pr-3 font-medium ${t.status[order.status]}`}>
                              {getOrderStatusLabel(order.status, contentForm)}
                            </td>
                            <td className={`font-mono-data py-3 text-right ${t.textPrimary}`}>
                              {formatCurrency(order.total)}
                            </td>
                          </tr>
                        ))}
                        {periodComparison.currentOrders.length === 0 && (
                          <tr>
                            <td colSpan={5} className={`py-10 text-center text-xs ${t.textMuted}`}>
                              Сонгосон хугацаанд захиалга бүртгэгдээгүй байна.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* PROFIT & COST ANALYTICS TAB */}
          {activeTab === 'profit' && (
            <div className="space-y-6">
              {/* Top Controls: Date range & order scope */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className={`flex flex-wrap gap-1 rounded-lg border p-1 ${t.panel}`}>
                  {(
                    [
                      ['today', 'Өнөөдөр'],
                      ['7d', '7 хоног'],
                      ['30d', '30 хоног'],
                      ['month', 'Энэ сар'],
                      ['all', 'Бүх цаг'],
                    ] as const
                  ).map(([presetId, presetLabel]) => (
                    <button
                      key={presetId}
                      type="button"
                      onClick={() => setDateRange(presetId)}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                        dateRange === presetId ? t.navActive : t.textMuted
                      }`}
                    >
                      {presetLabel}
                    </button>
                  ))}
                </div>

                <div className={`flex gap-1 rounded-lg border p-1 ${t.panel}`}>
                  <button
                    type="button"
                    onClick={() => setProfitVerifiedOnly(false)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
                      !profitVerifiedOnly ? t.navActive : t.textMuted
                    }`}
                  >
                    Бүх идэвхтэй
                  </button>
                  <button
                    type="button"
                    onClick={() => setProfitVerifiedOnly(true)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
                      profitVerifiedOnly ? t.navActive : t.textMuted
                    }`}
                  >
                    Зөвхөн баталгаажсан
                  </button>
                </div>
              </div>

              {/* Missing Cost Warning */}
              {(profitMetrics.missingCostProductCount > 0 || profitMetrics.missingCostUnits > 0) && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      {profitMetrics.missingCostProductCount} загварт өртөг үнэ оруулаагүй байна
                      {profitMetrics.missingCostUnits > 0
                        ? ` (өртөггүй зарагдсан ${profitMetrics.missingCostUnits} ш — ${formatCurrency(
                            profitMetrics.untrackedRevenue
                          )} борлуулалт ашгийн тооцооноос тусгаарласан)`
                        : ''}.
                    </span>
                  </div>
                  <span className="font-medium opacity-90">
                    Доорх хүснэгтээс шууд оруулах боломжтой
                  </span>
                </div>
              )}

              {/* Primary Realized Profit KPI Cards */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className={`rounded-xl border p-5 ${t.card}`}>
                  <p className={`text-xs font-medium ${t.textMuted}`}>
                    Цэвэр борлуулалт (Хүргэлтгүй)
                  </p>
                  <p className={`font-mono-data mt-2 text-2xl font-semibold ${t.textPrimary}`}>
                    {formatCurrency(profitMetrics.netRevenue)}
                  </p>
                  <p className={`mt-1 text-xs ${t.textFaint}`}>
                    {profitMetrics.totalOrders} захиалга
                    {profitMetrics.totalDiscounts > 0
                      ? ` · Хямдрал -${formatCurrency(profitMetrics.totalDiscounts)}`
                      : ''}
                  </p>
                </div>

                <div className={`rounded-xl border p-5 ${t.card}`}>
                  <p className={`text-xs font-medium ${t.textMuted}`}>Нийт өртөг (Зарагдсан)</p>
                  <p className={`font-mono-data mt-2 text-2xl font-semibold ${t.textPrimary}`}>
                    {formatCurrency(profitMetrics.totalCost)}
                  </p>
                  <p className={`mt-1 text-xs ${t.textFaint}`}>
                    Өртөгтэй орлого: {formatCurrency(profitMetrics.trackedRevenue)}
                  </p>
                </div>

                <div className={`rounded-xl border p-5 ${t.card}`}>
                  <div className="flex items-center justify-between gap-2">
                    <p className={`text-xs font-medium ${t.textMuted}`}>Цэвэр ашиг</p>
                    <Lock className={`h-3.5 w-3.5 ${t.textFaint}`} aria-hidden="true" />
                  </div>
                  <p
                    className={`font-mono-data mt-2 text-2xl font-semibold ${
                      profitMetrics.grossProfit >= 0 ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {profitMetrics.grossProfit >= 0 ? '+' : ''}
                    {formatCurrency(profitMetrics.grossProfit)}
                  </p>
                  <p className={`mt-1 text-xs ${t.textFaint}`}>
                    Зөвхөн админд харагдана
                  </p>
                </div>

                <div className={`rounded-xl border p-5 ${t.card}`}>
                  <p className={`text-xs font-medium ${t.textMuted}`}>Ашгийн хувь (Маржин)</p>
                  <p
                    className={`font-mono-data mt-2 text-2xl font-semibold ${
                      profitMetrics.marginPct >= 0 ? 'text-[#A8A3F5]' : 'text-rose-400'
                    }`}
                  >
                    {profitMetrics.marginPct.toFixed(1)}%
                  </p>
                  <p className={`mt-1 text-xs ${t.textFaint}`}>
                    Өртөг оруулсан борлуулалтад
                  </p>
                </div>
              </div>

              {/* Cost vs Profit Ratio Bar + Inventory Potential Profit */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className={`rounded-xl border p-5 lg:col-span-5 ${t.card}`}>
                  <h3 className={`text-sm font-semibold ${t.textPrimary}`}>
                    Орлогын бүтэц (Өртөг ба Ашиг)
                  </h3>
                  <p className={`mt-1 text-xs ${t.textMuted}`}>
                    Өртөг бүртгэлтэй {formatCurrency(profitMetrics.trackedRevenue)} борлуулалтын хуваарилалт
                  </p>
                  {(() => {
                    const base = Math.max(profitMetrics.trackedRevenue, profitMetrics.totalCost, 1);
                    const costPct =
                      profitMetrics.trackedRevenue > 0
                        ? Math.min(100, Math.round((profitMetrics.totalCost / base) * 100))
                        : 0;
                    const profitPct =
                      profitMetrics.grossProfit > 0
                        ? Math.min(100 - costPct, Math.round((profitMetrics.grossProfit / base) * 100))
                        : 0;
                    return (
                      <div className="mt-4 space-y-3">
                        <div className="flex h-4 w-full overflow-hidden rounded-full bg-[rgba(18,16,48,0.68)]">
                          <div
                            className="h-full bg-[#8E82FA] transition-all"
                            style={{ width: `${costPct}%` }}
                          />
                          <div
                            className="h-full bg-emerald-400 transition-all"
                            style={{ width: `${profitPct}%` }}
                          />
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className={`inline-flex items-center gap-1.5 ${t.textMuted}`}>
                            <span className="h-2.5 w-2.5 rounded-full bg-[#6F68D8]" />
                            Өртөг: <strong className="font-mono-data">{costPct}%</strong>
                          </span>
                          <span className={`inline-flex items-center gap-1.5 ${t.textMuted}`}>
                            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                            Ашиг:{' '}
                            <strong className="font-mono-data">
                              {profitMetrics.marginPct.toFixed(1)}%
                            </strong>
                          </span>
                        </div>
                      </div>
                    );
                  })()}
                </div>

                <div className={`rounded-xl border p-5 lg:col-span-7 ${t.card}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className={`text-sm font-semibold ${t.textPrimary}`}>
                      Агуулахын хүлээгдэж буй ашиг
                    </h3>
                    <span className={`text-[11px] ${t.textFaint}`}>
                      {profitMetrics.inventoryTrackedProducts}/{products.length} загвар өртөгтэй
                    </span>
                  </div>
                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className={`rounded-lg border p-3.5 ${t.subCard}`}>
                      <p className={`text-[11px] ${t.textMuted}`}>Зарах нийт үнэ</p>
                      <p className={`font-mono-data mt-1 text-base font-semibold ${t.textPrimary}`}>
                        {formatCurrency(profitMetrics.inventorySellingValue)}
                      </p>
                    </div>
                    <div className={`rounded-lg border p-3.5 ${t.subCard}`}>
                      <p className={`text-[11px] ${t.textMuted}`}>Үлдэгдлийн өртөг</p>
                      <p className={`font-mono-data mt-1 text-base font-semibold ${t.textPrimary}`}>
                        {formatCurrency(profitMetrics.inventoryCostValue)}
                      </p>
                    </div>
                    <div className={`rounded-lg border p-3.5 ${t.subCard}`}>
                      <p className={`text-[11px] ${t.textMuted}`}>Боломжит цэвэр ашиг</p>
                      <p
                        className={`font-mono-data mt-1 text-base font-semibold ${
                          profitMetrics.inventoryPotentialProfit >= 0
                            ? 'text-emerald-300'
                            : 'text-rose-400'
                        }`}
                      >
                        {profitMetrics.inventoryPotentialProfit >= 0 ? '+' : ''}
                        {formatCurrency(profitMetrics.inventoryPotentialProfit)}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Per-Product Profit Breakdown Table */}
              <div className={`overflow-x-auto rounded-xl border ${t.card}`}>
                <div className={`flex flex-wrap items-center justify-between gap-2 border-b px-5 py-4 ${t.borderSoft}`}>
                  <div>
                    <h3 className={`text-sm font-semibold ${t.textPrimary}`}>
                      Загвар бүрийн ашиг ба өртөг
                    </h3>
                    <p className={`mt-0.5 text-xs ${t.textMuted}`}>
                      Өртөг үнэ дээр дарж шууд засварлах боломжтой. Худалдан авагчдад харагдахгүй.
                    </p>
                  </div>
                </div>
                <table className="w-full text-left text-[13px]">
                  <thead>
                    <tr className={`border-b ${t.borderSoft} ${t.tableHead}`}>
                      <th className="px-4 py-3 font-medium">Загвар</th>
                      <th className="px-4 py-3 text-right font-medium">Зарах үнэ</th>
                      <th className="px-4 py-3 text-right font-medium">Өртөг үнэ</th>
                      <th className="px-4 py-3 text-right font-medium">Нэгж ашиг</th>
                      <th className="px-4 py-3 text-right font-medium">Зарагдсан</th>
                      <th className="px-4 py-3 text-right font-medium">Нийт орлого</th>
                      <th className="px-4 py-3 text-right font-medium">Олсон ашиг</th>
                      <th className="px-4 py-3 text-right font-medium">Үлдэгдлийн ашиг</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${t.divide}`}>
                    {profitMetrics.byProduct.map((row) => {
                      const isEditingCost = inlineCostEditId === row.productId;
                      return (
                        <tr key={row.productId} className={t.rowHover}>
                          <td className="px-4 py-3">
                            <p className={`font-medium ${t.textPrimary}`}>{row.name}</p>
                            <p className={`text-[11px] ${t.textFaint}`}>
                              {row.sku} ·{' '}
                              {getCategoryLabel(row.category, contentForm, activeCategories)}
                            </p>
                          </td>
                          <td className={`font-mono-data px-4 py-3 text-right ${t.textPrimary}`}>
                            {formatCurrency(row.sellingPrice)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {isEditingCost ? (
                              <div className="inline-flex items-center justify-end gap-1">
                                <input
                                  type="number"
                                  min="0"
                                  autoFocus
                                  aria-label={`${row.name} өртөг үнэ`}
                                  value={inlineCostDraft}
                                  onChange={(e) => setInlineCostDraft(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      void handleSaveInlineCost(row.productId);
                                    } else if (e.key === 'Escape') {
                                      setInlineCostEditId(null);
                                      setInlineCostDraft('');
                                    }
                                  }}
                                  className={`font-mono-data w-24 rounded-md border px-2 py-1 text-right text-xs ${t.input}`}
                                />
                                <button
                                  type="button"
                                  disabled={busyAction}
                                  onClick={() => void handleSaveInlineCost(row.productId)}
                                  aria-label="Хадгалах"
                                  className={`rounded-md p-1.5 cursor-pointer ${t.btnPrimary}`}
                                >
                                  <Check className="h-3 w-3" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setInlineCostEditId(null);
                                    setInlineCostDraft('');
                                  }}
                                  aria-label="Болих"
                                  className={`rounded-md p-1.5 cursor-pointer ${t.btnSecondary}`}
                                >
                                  <X className="h-3 w-3" aria-hidden="true" />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setInlineCostEditId(row.productId);
                                  setInlineCostDraft(
                                    row.costPrice !== null ? String(row.costPrice) : ''
                                  );
                                }}
                                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-mono-data cursor-pointer ${
                                  row.costPrice !== null
                                    ? t.btnSecondary
                                    : 'border border-amber-500/35 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
                                }`}
                              >
                                {row.costPrice !== null ? (
                                  <>
                                    <span>{formatCurrency(row.costPrice)}</span>
                                    <Edit3 className="h-3 w-3 opacity-70" aria-hidden="true" />
                                  </>
                                ) : (
                                  <span>+ Оруулах</span>
                                )}
                              </button>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {row.unitProfit !== null ? (
                              <div className="font-mono-data">
                                <p
                                  className={`font-semibold ${
                                    row.unitProfit >= 0 ? 'text-emerald-300' : 'text-rose-400'
                                  }`}
                                >
                                  {row.unitProfit >= 0 ? '+' : ''}
                                  {formatCurrency(row.unitProfit)}
                                </p>
                                <p className={`text-[11px] ${t.textFaint}`}>
                                  {row.marginPct?.toFixed(1)}%
                                </p>
                              </div>
                            ) : (
                              <span className={`text-xs ${t.textFaint}`}>—</span>
                            )}
                          </td>
                          <td className={`font-mono-data px-4 py-3 text-right ${t.textPrimary}`}>
                            {row.unitsSold} ш
                          </td>
                          <td className={`font-mono-data px-4 py-3 text-right ${t.textPrimary}`}>
                            {formatCurrency(row.netRevenue)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {row.unitsSold > 0 && row.costPrice !== null ? (
                              <div className="font-mono-data">
                                <p
                                  className={`font-semibold ${
                                    row.realizedProfit >= 0 ? 'text-emerald-300' : 'text-rose-400'
                                  }`}
                                >
                                  {row.realizedProfit >= 0 ? '+' : ''}
                                  {formatCurrency(row.realizedProfit)}
                                </p>
                                {row.realizedMarginPct !== null && (
                                  <p className={`text-[11px] ${t.textFaint}`}>
                                    {row.realizedMarginPct.toFixed(1)}%
                                  </p>
                                )}
                              </div>
                            ) : row.hasMissingCostSale ? (
                              <span className="text-[11px] text-amber-400">Өртөггүй</span>
                            ) : (
                              <span className={`text-xs ${t.textFaint}`}>—</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {row.potentialProfit !== null ? (
                              <div className="font-mono-data">
                                <p
                                  className={
                                    row.potentialProfit >= 0 ? 'text-emerald-300' : 'text-rose-400'
                                  }
                                >
                                  {row.potentialProfit >= 0 ? '+' : ''}
                                  {formatCurrency(row.potentialProfit)}
                                </p>
                                <p className={`text-[11px] ${t.textFaint}`}>{row.stock} ш</p>
                              </div>
                            ) : (
                              <span className={`text-xs ${t.textFaint}`}>{row.stock} ш</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                    {profitMetrics.byProduct.length === 0 && (
                      <tr>
                        <td colSpan={8} className={`px-4 py-10 text-center text-xs ${t.textMuted}`}>
                          Бүртгэлтэй загвар алга байна.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* BANK TRANSFERS LEDGER TAB */}
          {activeTab === 'transfers' && (
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
              <div className="space-y-4 xl:col-span-7">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className={`flex flex-wrap gap-1 rounded-lg border p-1 ${t.panel}`}>
                    {(
                      [
                        ['all', 'Бүгд'],
                        ['pending_verification', getOrderStatusLabel('pending_verification', contentForm)],
                        ['verified', getOrderStatusLabel('verified', contentForm)],
                        ['shipped', getOrderStatusLabel('shipped', contentForm)],
                        ['cancelled', getOrderStatusLabel('cancelled', contentForm)],
                      ] as const
                    ).map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setStatusFilter(val)}
                        className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                          statusFilter === val ? t.navActive : t.textMuted
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <Search
                        className={`pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 ${t.textFaint}`}
                        aria-hidden="true"
                      />
                      <label htmlFor="admin-order-search" className="sr-only">
                        Захиалга хайх
                      </label>
                      <input
                        id="admin-order-search"
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Захиалга #, код, нэр..."
                        className={`w-full rounded-lg border py-2 pl-9 pr-3 text-xs sm:w-52 ${t.input}`}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDownloadCsv(filteredOrders)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium cursor-pointer ${t.btnSecondary}`}
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>CSV</span>
                    </button>
                  </div>
                </div>

                {/* Quick Selection & Bulk Action Bar */}
                {filteredOrders.length > 0 && (
                  <div
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
                      selectedBulkOrders.length > 0 ? t.subCard : t.panel
                    }`}
                  >
                    {selectedBulkOrders.length > 0 ? (
                      <>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`font-semibold ${t.accentText}`}>
                            {selectedBulkOrders.length} захиалга сонгосон
                          </span>
                          {bulkProgress && (
                            <span className={`font-mono-data text-[11px] ${t.textMuted}`}>
                              · Шинэчилж байна: {bulkProgress}
                            </span>
                          )}
                          <button
                            type="button"
                            disabled={busyAction}
                            onClick={() => {
                              setSelectedOrderIds([]);
                              setBulkConfirmCancel(false);
                            }}
                            className={`text-[11px] underline cursor-pointer ${t.textMuted} hover:opacity-80`}
                          >
                            Цэвэрлэх
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busyAction}
                            onClick={() => void handleBulkStatusUpdate('verified')}
                            className="inline-flex items-center gap-1 rounded-md border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-50 cursor-pointer"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Баталгаажуулах</span>
                          </button>
                          <button
                            type="button"
                            disabled={busyAction}
                            onClick={() => void handleBulkStatusUpdate('shipped')}
                            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold disabled:opacity-50 cursor-pointer ${t.btnPrimary}`}
                          >
                            <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Илгээгдсэн</span>
                          </button>
                          {bulkConfirmCancel ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={busyAction}
                                onClick={() => void handleBulkStatusUpdate('cancelled')}
                                className="rounded-md bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-500 disabled:opacity-50 cursor-pointer"
                              >
                                Цуцлахыг батлах ({selectedBulkOrders.length})
                              </button>
                              <button
                                type="button"
                                disabled={busyAction}
                                onClick={() => setBulkConfirmCancel(false)}
                                className={`rounded-md px-2 py-1 text-[11px] cursor-pointer ${t.btnSecondary}`}
                              >
                                Болих
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={busyAction}
                              onClick={() => setBulkConfirmCancel(true)}
                              className="inline-flex items-center gap-1 rounded-md border border-rose-500/35 px-2.5 py-1 text-[11px] font-medium text-rose-400 hover:bg-rose-500/10 disabled:opacity-50 cursor-pointer"
                            >
                              <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Цуцлах</span>
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busyAction}
                            onClick={() => setPrintableOrders(selectedBulkOrders)}
                            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${t.btnSecondary}`}
                          >
                            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Шошго хэвлэх ({selectedBulkOrders.length})</span>
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <span className={`text-[11px] ${t.textMuted}`}>
                          Бөөнөөр үйлдэл хийх болон шошго хэвлэхийн тулд захиалгуудаа сонгоно уу:
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => selectOrdersByStatus('pending_verification')}
                            className={`rounded-md px-2 py-1 text-[11px] font-medium cursor-pointer ${t.btnSecondary}`}
                          >
                            Шалгагдаж буй (
                            {filteredOrders.filter((o) => o.status === 'pending_verification').length})
                          </button>
                          <button
                            type="button"
                            onClick={() => selectOrdersByStatus('verified')}
                            className={`rounded-md px-2 py-1 text-[11px] font-medium cursor-pointer ${t.btnSecondary}`}
                          >
                            Баталгаажсан (
                            {filteredOrders.filter((o) => o.status === 'verified').length})
                          </button>
                          <button
                            type="button"
                            onClick={toggleSelectAllFiltered}
                            className={`rounded-md px-2 py-1 text-[11px] font-medium cursor-pointer ${t.btnSecondary}`}
                          >
                            Бүгдийг сонгох ({filteredOrders.length})
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                )}

                <div className={`overflow-x-auto rounded-xl border ${t.card}`}>
                  <table className="w-full text-left text-[13px]">
                    <thead>
                      <tr className={`border-b ${t.borderSoft} ${t.tableHead}`}>
                        <th className="w-10 px-3 py-3">
                          <input
                            type="checkbox"
                            aria-label="Бүх шүүсэн захиалгыг сонгох"
                            checked={allFilteredSelected}
                            onChange={toggleSelectAllFiltered}
                            disabled={filteredOrders.length === 0}
                            className="h-3.5 w-3.5 cursor-pointer accent-[#6F68D8]"
                          />
                        </th>
                        <th className="px-4 py-3 font-medium">Захиалга</th>
                        <th className="px-4 py-3 font-medium">Хэрэглэгч / Утас</th>
                        <th className="px-4 py-3 font-medium">Гүйлгээний утга</th>
                        <th className="px-4 py-3 font-medium">Төлөв</th>
                        <th className="px-4 py-3 text-right font-medium">Нийт</th>
                      </tr>
                    </thead>
                    <tbody className={`divide-y ${t.divide}`}>
                      {filteredOrders.map((order) => {
                        const isSelected = selectedOrder?.id === order.id;
                        const isChecked = selectedOrderIds.includes(order.id);
                        return (
                          <tr
                            key={order.id}
                            onClick={() => {
                              setSelectedOrderId(order.id);
                              setConfirmDeleteOrderId(null);
                            }}
                            className={`cursor-pointer transition-colors ${
                              isSelected ? t.rowActive : t.rowHover
                            }`}
                          >
                            <td
                              className="px-3 py-3.5"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <input
                                type="checkbox"
                                aria-label={`${order.orderNumber} сонгох`}
                                checked={isChecked}
                                onChange={() => toggleOrderSelection(order.id)}
                                className="h-3.5 w-3.5 cursor-pointer accent-[#6F68D8]"
                              />
                            </td>
                            <td className="px-4 py-3.5">
                              <button
                                type="button"
                                onClick={() => setSelectedOrderId(order.id)}
                                className={`font-mono-data font-semibold hover:underline cursor-pointer ${t.accentText}`}
                              >
                                {order.orderNumber}
                              </button>
                            </td>
                            <td className="px-4 py-3.5">
                              <p className={t.textPrimary}>{order.customerName}</p>
                              <p className={`font-mono-data text-xs ${t.textMuted}`}>
                                {order.customerPhone}
                              </p>
                            </td>
                            <td className={`font-mono-data px-4 py-3.5 ${t.textMuted}`}>
                              {order.bankTransferRef}
                            </td>
                            <td className={`px-4 py-3.5 font-medium ${t.status[order.status]}`}>
                              <div>{getOrderStatusLabel(order.status, contentForm)}</div>
                              {order.status === 'pending_verification' &&
                                order.paymentExpiresAt &&
                                (() => {
                                  const cd = formatOrderCountdown(
                                    order.paymentExpiresAt,
                                    expiryClockMs
                                  );
                                  if (!cd) return null;
                                  return (
                                    <div
                                      className={`font-mono-data mt-0.5 text-[10px] ${
                                        cd.expired ? 'text-rose-400' : 'text-amber-300/85'
                                      }`}
                                    >
                                      {cd.expired ? 'Хугацаа дууссан' : `Үлдсэн: ${cd.label}`}
                                    </div>
                                  );
                                })()}
                            </td>
                            <td className={`font-mono-data px-4 py-3.5 text-right ${t.textPrimary}`}>
                              {formatCurrency(order.total)}
                            </td>
                          </tr>
                        );
                      })}
                      {filteredOrders.length === 0 && (
                        <tr>
                          <td colSpan={6} className={`px-4 py-10 text-center text-xs ${t.textMuted}`}>
                            Хайлтад тохирох захиалга олдсонгүй.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Order Inspector */}
              <div className={`rounded-xl border p-6 xl:col-span-5 ${t.card}`}>
                {selectedOrder ? (
                  <div className="space-y-5">
                    <div className={`flex items-start justify-between border-b pb-4 ${t.borderSoft}`}>
                      <div>
                        <p className={`font-mono-data text-xs ${t.accentText}`}>
                          {selectedOrder.orderNumber}
                        </p>
                        <h3 className={`mt-1 text-base font-semibold ${t.textPrimary}`}>
                          {selectedOrder.customerName}
                        </h3>
                        <p className={`text-xs ${t.textMuted}`}>
                          {selectedOrder.customerEmail} · {selectedOrder.customerPhone}
                        </p>
                        <p className={`mt-1 font-mono-data text-[11px] ${t.textFaint}`}>
                          Бүртгэгдсэн: {new Date(selectedOrder.createdAtMs).toLocaleString()}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1.5">
                        <span className={`text-xs font-semibold ${t.status[selectedOrder.status]}`}>
                          {getOrderStatusLabel(selectedOrder.status, contentForm)}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                              selectedOrder.stockDeducted
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : 'bg-white/5 text-[#9BA2B8]'
                            }`}
                          >
                            {selectedOrder.stockDeducted
                              ? 'Нөөц хасагдсан'
                              : 'Нөөц хасагдаагүй'}
                          </span>
                          <button
                            type="button"
                            onClick={() => setPrintableOrders([selectedOrder])}
                            title="Хүргэлтийн шошго болон падаан хэвлэх"
                            className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium cursor-pointer ${t.btnSecondary}`}
                          >
                            <Printer className="h-3 w-3" aria-hidden="true" />
                            <span>Шошго хэвлэх</span>
                          </button>
                        </div>
                        {selectedOrder.status === 'pending_verification' &&
                          selectedOrder.paymentExpiresAt &&
                          (() => {
                            const cd = formatOrderCountdown(
                              selectedOrder.paymentExpiresAt,
                              expiryClockMs
                            );
                            if (!cd) return null;
                            return (
                              <span
                                className={`font-mono-data rounded border px-2 py-0.5 text-[10px] font-semibold ${
                                  cd.expired
                                    ? 'border-rose-500/35 bg-rose-500/15 text-rose-300'
                                    : 'border-amber-400/35 bg-amber-500/15 text-amber-200'
                                }`}
                              >
                                {cd.expired ? 'Хугацаа дууссан' : `Нөөц хадгалах: ${cd.label}`}
                              </span>
                            );
                          })()}
                      </div>
                    </div>

                    {/* 2.3 Customer Repeat Buyer CRM Summary */}
                    {selectedCustomerHistory && (
                      <div className={`rounded-lg border p-3 text-xs ${t.subCard}`}>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-semibold">
                            <UserCheck className={`h-3.5 w-3.5 ${t.accentText}`} aria-hidden="true" />
                            <span className={t.textPrimary}>
                              {selectedCustomerHistory.isRepeatCustomer
                                ? `Давтан үйлчлүүлэгч (${selectedCustomerHistory.totalOrders} захиалга)`
                                : 'Шинэ хэрэглэгч (Анхны захиалга)'}
                            </span>
                          </span>
                          <span className={`font-mono-data text-[11px] ${t.accentText}`}>
                            Нийт LTV: {formatCurrency(selectedCustomerHistory.lifetimeSpend)}
                          </span>
                        </div>
                        {selectedCustomerHistory.previousOrders.length > 0 && (
                          <div className="mt-2 space-y-1 border-t border-dashed border-[rgba(132,124,250,0.2)] pt-2">
                            <p className={`text-[10px] ${t.textFaint}`}>Өмнөх захиалгууд (дарж үзэх):</p>
                            <div className="flex flex-wrap gap-1.5">
                              {selectedCustomerHistory.previousOrders.slice(0, 5).map((prevOrd) => (
                                <button
                                  key={prevOrd.id}
                                  type="button"
                                  onClick={() => {
                                    setSelectedOrderId(prevOrd.id);
                                    setConfirmDeleteOrderId(null);
                                  }}
                                  className={`font-mono-data inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[10px] cursor-pointer ${t.btnSecondary}`}
                                >
                                  <span>{prevOrd.orderNumber}</span>
                                  <span className={t.status[prevOrd.status]}>
                                    {formatCurrency(prevOrd.total)}
                                  </span>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    <dl className="space-y-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <dt className={t.textMuted}>Гүйлгээний утга (Нэр, Утас)</dt>
                        <dd className="flex items-center gap-1.5">
                          <span className={`font-mono-data font-semibold ${t.accentText}`}>
                            {selectedOrder.bankTransferRef}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopy('ref', selectedOrder.bankTransferRef)}
                            aria-label="Гүйлгээний утга хуулах"
                            className={`rounded p-1 cursor-pointer ${t.btnSecondary}`}
                          >
                            {copiedKey === 'ref' ? (
                              <Check className="h-3 w-3 text-emerald-500" aria-hidden="true" />
                            ) : (
                              <Copy className="h-3 w-3" aria-hidden="true" />
                            )}
                          </button>
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className={t.textMuted}>Илгээсэн банк</dt>
                        <dd className={t.textPrimary}>{selectedOrder.senderBankName}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className={t.textMuted}>Илгээгчийн данс</dt>
                        <dd className={t.textPrimary}>{selectedOrder.senderAccountName}</dd>
                      </div>
                      <div className="flex justify-between gap-4">
                        <dt className={`shrink-0 ${t.textMuted}`}>Хүргэх хаяг</dt>
                        <dd className={`text-right ${t.textPrimary}`}>
                          {selectedOrder.shippingAddress}, {selectedOrder.city}
                          {selectedOrder.postalCode && selectedOrder.postalCode !== '00000'
                            ? ` ${selectedOrder.postalCode}`
                            : ''}
                        </dd>
                      </div>
                      {selectedOrder.transferNote && (
                        <div className="flex justify-between gap-4">
                          <dt className={`shrink-0 ${t.textMuted}`}>Хэрэглэгчийн тэмдэглэл</dt>
                          <dd className={`text-right ${t.accentText}`}>
                            {selectedOrder.transferNote}
                          </dd>
                        </div>
                      )}
                      {selectedOrder.verifiedBy && (
                        <div className="flex justify-between gap-4">
                          <dt className={`shrink-0 ${t.textMuted}`}>Баталгаажуулсан</dt>
                          <dd className="font-mono-data text-right text-emerald-300">
                            {selectedOrder.verifiedBy}
                          </dd>
                        </div>
                      )}
                    </dl>

                    <div className={`border-t pt-4 ${t.borderSoft}`}>
                      <p className={`text-xs font-medium ${t.textMuted}`}>Захиалсан бараа</p>
                      <ul className="mt-2 space-y-1.5 text-xs">
                        {selectedOrder.items.map((item, idx) => (
                          <li key={`${item.sku}-${idx}`} className="flex justify-between">
                            <span className={t.textPrimary}>
                              {item.quantity}x {item.name} ({item.size})
                            </span>
                            <span className={`font-mono-data ${t.textMuted}`}>
                              {formatCurrency(item.unitPrice * item.quantity)}
                            </span>
                          </li>
                        ))}
                      </ul>
                      <div className={`mt-3 space-y-1.5 border-t pt-2.5 text-xs ${t.borderSoft}`}>
                        <div className="flex justify-between">
                          <span className={t.textMuted}>Барааны дүн</span>
                          <span className="font-mono-data">{formatCurrency(selectedOrder.subtotal)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className={t.textMuted}>Хүргэлт</span>
                          <span className="font-mono-data">
                            {selectedOrder.shippingFee === 0
                              ? 'Үнэгүй'
                              : formatCurrency(selectedOrder.shippingFee)}
                          </span>
                        </div>
                        <div className="flex justify-between pt-1 text-sm font-semibold">
                          <span>Нийт шилжүүлэг</span>
                          <span className={`font-mono-data ${t.accentText}`}>
                            {formatCurrency(selectedOrder.total)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="admin-note" className={`block text-xs ${t.textMuted}`}>
                        Санхүү / Хүргэлтийн тэмдэглэл
                      </label>
                      <input
                        id="admin-note"
                        type="text"
                        value={adminNoteInput}
                        onChange={(e) => setAdminNoteInput(e.target.value)}
                        placeholder={
                          selectedOrder.adminNotes ?? 'ж.нь: Банкны хуулгаар шалгаж баталгаажуулав'
                        }
                        className={`mt-1.5 w-full rounded-lg border px-3 py-2 text-xs ${t.input}`}
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-1">
                      <button
                        type="button"
                        disabled={busyAction || selectedOrder.status === 'verified'}
                        onClick={() => void handleStatusChange(selectedOrder, 'verified')}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-40 cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Баталгаажуулах</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyAction || selectedOrder.status === 'shipped'}
                        onClick={() => void handleStatusChange(selectedOrder, 'shipped')}
                        className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold disabled:opacity-40 cursor-pointer ${t.btnPrimary}`}
                      >
                        <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Илгээх</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyAction || selectedOrder.status === 'cancelled'}
                        onClick={() => void handleStatusChange(selectedOrder, 'cancelled')}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-500/40 px-3 py-2 text-xs font-medium text-rose-400 hover:bg-rose-500/10 disabled:opacity-40 cursor-pointer"
                      >
                        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Цуцлах</span>
                      </button>
                    </div>

                    <div className={`border-t pt-3 ${t.borderSoft}`}>
                      {confirmDeleteOrderId === selectedOrder.id ? (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs text-rose-400">
                            {selectedOrder.orderNumber} захиалгыг устгах уу?
                          </span>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteOrderId(null)}
                              className={`rounded-md px-2.5 py-1 text-xs cursor-pointer ${t.btnSecondary}`}
                            >
                              Болих
                            </button>
                            <button
                              type="button"
                              disabled={busyAction}
                              onClick={() => void handleDeleteOrderConfirm(selectedOrder)}
                              className="rounded-md bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white cursor-pointer"
                            >
                              Устгах
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteOrderId(selectedOrder.id)}
                          className={`inline-flex items-center gap-1.5 text-xs hover:text-rose-400 cursor-pointer ${t.textMuted}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Захиалга устгах</span>
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className={`py-10 text-center text-xs ${t.textMuted}`}>
                    Банкны шилжүүлгийн баримт шалгах захиалгаа зүүн жагсаалтаас сонгоно уу.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* INVENTORY + PHOTO + ALL-FIELD TEXT EDITOR TAB */}
          {activeTab === 'inventory' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className={`text-base font-semibold ${t.textPrimary}`}>
                    Хувцасны зураг, текст болон үлдэгдэл
                  </h2>
                  <p className={`mt-1 text-xs ${t.textMuted}`}>
                    Бүх хувцасны нэр, тайлбар, материал, хэмжээ, үндсэн зураг болон нэмэлт цомог
                    зургийг шууд нэмж засна уу.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleSelectTab('categories')}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium cursor-pointer ${t.btnSecondary}`}
                  >
                    <Tag className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Ангилал удирдах ({activeCategories.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (editorMode === 'new') {
                        setEditorMode('closed');
                      } else {
                        setProductDraft(
                          emptyProductDraft(activeCategories[0]?.id ?? 'Hoodies')
                        );
                        setPrevPrimaryImageUrl(null);
                        setPrimaryUrlInput('');
                        setGalleryUrlInput('');
                        setEditorMode('new');
                      }
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer ${t.btnPrimary}`}
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{editorMode === 'new' ? 'Маягт хаах' : 'Шинэ загвар нэмэх'}</span>
                  </button>
                </div>
              </div>

              {/* One-click Base64 → Server URL Migration Banner */}
              {(() => {
                const inlineCount = products.filter(
                  (p) =>
                    Boolean(p.imageUrl?.startsWith('data:image/')) ||
                    Boolean(p.galleryUrls?.some((u) => u.startsWith('data:image/')))
                ).length;
                if (inlineCount === 0) return null;
                return (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-400/35 bg-indigo-500/10 px-4 py-3 text-xs text-indigo-100">
                    <span>
                      <strong>{inlineCount}</strong> загварын зураг мэдээллийн сан дотор inline хэлбэртэй байна. Сервер URL болговол сайт мэдэгдэхүйц хурдасна.
                    </span>
                    <button
                      type="button"
                      disabled={uploadingPhoto}
                      onClick={() => void handleMigrateInlineProductImages()}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50 ${t.btnPrimary}`}
                    >
                      {uploadingPhoto ? 'Шилжүүлж байна…' : 'URL болгож оновчлох'}
                    </button>
                  </div>
                );
              })()}

              {/* Low-stock Warning Banner */}
              {lowStockProducts.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      Анхаар: <strong>{lowStockProducts.length}</strong> загварын зарим размер эсвэл нийт үлдэгдэл{' '}
                      <strong>3 ба түүнээс цөөн</strong> ({outOfStockCount} дууссан) байна.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setInventoryStockFilter((prev) => (prev === 'low' ? 'all' : 'low'))
                    }
                    className="font-semibold underline cursor-pointer"
                  >
                    {inventoryStockFilter === 'low' ? 'Бүх барааг харах' : 'Зөвхөн бага үлдэгдэл шүүх'}
                  </button>
                </div>
              )}

              {/* Front-Page Product Limit & Card Feature Display Settings */}
              <div className={`rounded-xl border p-4 ${t.card}`}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className={`text-xs font-semibold ${t.textPrimary}`}>
                      Нүүр хуудас &amp; Хувцасны картын харагдац
                    </h3>
                    <p className={`mt-0.5 text-[11px] ${t.textMuted}`}>
                      Нүүр хуудсанд хэдэн загвар гаргах (0 = хязгааргүй бүгд) болон карт дээр ямар мэдээлэл харуулахаа тохируулна уу.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => void handleSaveDisplaySettings()}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold disabled:opacity-50 cursor-pointer ${t.btnPrimary}`}
                  >
                    Харагдац хадгалах
                  </button>
                </div>

                <div className="mt-3.5 flex flex-col gap-4 border-t pt-3.5 lg:flex-row lg:items-center lg:justify-between border-[rgba(154,146,255,0.16)]">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <label
                      htmlFor="inv-front-limit"
                      className={`text-xs font-medium ${t.textMuted}`}
                    >
                      Нүүр хуудсанд гарах тоо:
                    </label>
                    <input
                      id="inv-front-limit"
                      type="number"
                      min="0"
                      max="200"
                      value={frontPageLimitDraft}
                      onChange={(e) => setFrontPageLimitDraft(e.target.value)}
                      className={`font-mono-data w-20 rounded-lg border px-2.5 py-1.5 text-xs ${t.input}`}
                    />
                    <button
                      type="button"
                      onClick={() => setFrontPageLimitDraft('0')}
                      className={`rounded-md px-2.5 py-1.5 text-[11px] font-medium cursor-pointer ${
                        Number(frontPageLimitDraft) === 0 ? t.navActive : t.btnSecondary
                      }`}
                    >
                      Хязгааргүй (Бүгд)
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
                    {(
                      [
                        ['showCategory', 'Ангилал'],
                        ['showFabricSpec', 'Даавуу / материал'],
                        ['showPrice', 'Үнэ'],
                        ['showStock', 'Үлдэгдлийн тоо'],
                        ['showAddButton', 'Сагслах товч'],
                      ] as const
                    ).map(([key, label]) => (
                      <label key={key} className="inline-flex cursor-pointer items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={cardDisplayForm[key]}
                          onChange={(e) =>
                            setCardDisplayForm((prev) => ({ ...prev, [key]: e.target.checked }))
                          }
                          className="h-3.5 w-3.5 accent-[#6F68D8]"
                        />
                        <span className={t.textPrimary}>{label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>

              {/* Inventory Search & Filter Bar */}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-1 flex-wrap items-center gap-2">
                  <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
                    <Search
                      className={`pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 ${t.textFaint}`}
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={inventorySearch}
                      onChange={(e) => setInventorySearch(e.target.value)}
                      placeholder="Нэр, SKU эсвэл материалаар хайх..."
                      className={`w-full rounded-lg border py-2 pl-9 pr-3 text-xs ${t.input}`}
                    />
                  </div>
                  <select
                    aria-label="Ангиллаар шүүх"
                    value={inventoryCategoryFilter}
                    onChange={(e) =>
                      setInventoryCategoryFilter(e.target.value as 'All' | ProductCategory)
                    }
                    className={`rounded-lg border px-3 py-2 text-xs ${t.input}`}
                  >
                    <option value="All">Бүх ангилал</option>
                    {activeCategories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className={`flex rounded-lg border p-0.5 ${t.panel}`}>
                    <button
                      type="button"
                      onClick={() => setInventoryViewMode('table')}
                      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
                        inventoryViewMode === 'table' ? t.navActive : t.textMuted
                      }`}
                    >
                      <List className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Жагсаалт</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setInventoryViewMode('matrix')}
                      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
                        inventoryViewMode === 'matrix' ? t.navActive : t.textMuted
                      }`}
                    >
                      <Grid3X3 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Размерын матриц</span>
                    </button>
                  </div>

                  <div className={`flex flex-wrap gap-1 rounded-lg border p-1 ${t.panel}`}>
                    {(
                      [
                        ['all', `Бүгд (${products.length})`],
                        ['low', `Бага үлдэгдэл (${lowStockProducts.length})`],
                        ['out', `Дууссан (${outOfStockCount})`],
                      ] as const
                    ).map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setInventoryStockFilter(val)}
                        className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                          inventoryStockFilter === val ? t.navActive : t.textMuted
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>


              {editorMode !== 'closed' && (
                <form
                  onSubmit={(e) => void handleProductSubmit(e)}
                  className={`space-y-6 rounded-xl border p-6 ${t.card}`}
                >
                  <div className={`flex items-center justify-between border-b pb-4 ${t.borderSoft}`}>
                    <div>
                      <h3 className={`text-sm font-semibold ${t.textPrimary}`}>
                        {editorMode === 'new'
                          ? 'Шинэ хувцас нэмэх'
                          : `Засварлаж байна: ${productDraft.sku}`}
                      </h3>
                      <p className={`mt-0.5 text-xs ${t.textMuted}`}>
                        Зураг болон хувцасны бүх текстийг тохируулсны дараа хадгална уу.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditorMode('closed')}
                      className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs cursor-pointer ${t.btnSecondary}`}
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Хаах</span>
                    </button>
                  </div>

                  {/* Photo Manager Section */}
                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                    <div className={`rounded-xl border p-4 ${t.subCard}`}>
                      <p className={`text-xs font-semibold ${t.textPrimary}`}>
                        Үндсэн зураг (Дэлгүүрийн карт)
                      </p>
                      <p className={`mt-0.5 text-[11px] leading-relaxed ${t.textFaint}`}>
                        Арын дэвсгэргүй PNG/WebP зураг оруулбал картын нил ягаан фон хэвээр хадгалагдана.
                        Hover зураг оруулсан бол доорх зураг дээр хулгана аваачиж шалгаж болно.
                      </p>

                      <div className="mt-3 flex items-start gap-4">
                        <div className="group relative flex h-28 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[rgba(132,124,250,0.28)] bg-[radial-gradient(circle_at_50%_46%,#322E6B_0%,#19173A_42%,#09091A_72%,#04040E_100%)] p-1.5">
                          <div
                            className={`flex h-full w-full items-center justify-center transition-opacity duration-300 ${
                              productDraft.galleryUrls[0] ? 'group-hover:opacity-0' : ''
                            }`}
                          >
                            {productDraft.imageUrl ? (
                              <img
                                src={productDraft.imageUrl}
                                alt={productDraft.name || 'Урьдчилан харах'}
                                loading="lazy"
                                decoding="async"
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-contain drop-shadow-[0_10px_14px_rgba(0,0,0,0.7)]"
                              />
                            ) : (
                              <MotifRenderer motifType={productDraft.motifType} className="h-14 w-14" />
                            )}
                          </div>
                          {productDraft.galleryUrls[0] && (
                            <div
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-0 flex items-center justify-center p-1.5 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                            >
                              <img
                                src={productDraft.galleryUrls[0]}
                                alt=""
                                loading="lazy"
                                decoding="async"
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-contain drop-shadow-[0_10px_14px_rgba(0,0,0,0.7)]"
                              />
                            </div>
                          )}
                        </div>

                        <div className="flex-1 space-y-2.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <label
                              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium cursor-pointer ${t.btnSecondary}`}
                            >
                              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{uploadingPhoto ? 'Ачаалж байна...' : 'Зураг сонгох'}</span>
                              <input
                                type="file"
                                accept="image/*"
                                disabled={uploadingPhoto}
                                onChange={(e) => {
                                  void handlePrimaryPhotoUpload(e.target.files?.[0]);
                                  e.currentTarget.value = '';
                                }}
                                className="sr-only"
                              />
                            </label>

                            {productDraft.imageUrl && (
                              <button
                                type="button"
                                disabled={uploadingPhoto}
                                onClick={() => void handleRemovePrimaryBg()}
                                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium disabled:opacity-50 cursor-pointer ${t.btnSecondary}`}
                              >
                                <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Дэвсгэр арилгах</span>
                              </button>
                            )}

                            {prevPrimaryImageUrl && (
                              <button
                                type="button"
                                disabled={uploadingPhoto}
                                onClick={() => {
                                  setProductDraft((d) => ({ ...d, imageUrl: prevPrimaryImageUrl }));
                                  setPrevPrimaryImageUrl(null);
                                  showToast('Өмнөх зургийг буцаалаа.');
                                }}
                                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-xs font-medium cursor-pointer ${t.btnSecondary}`}
                              >
                                <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Буцаах</span>
                              </button>
                            )}

                            {productDraft.imageUrl && (
                              <button
                                type="button"
                                onClick={() => {
                                  setProductDraft((d) => ({ ...d, imageUrl: '' }));
                                  setPrevPrimaryImageUrl(null);
                                }}
                                className="inline-flex items-center gap-1 text-xs text-rose-400 hover:underline cursor-pointer"
                              >
                                <Trash2 className="h-3 w-3" aria-hidden="true" />
                                <span>Устгах</span>
                              </button>
                            )}
                          </div>

                          <div className="flex gap-1.5">
                            <input
                              type="url"
                              value={primaryUrlInput}
                              onChange={(e) => setPrimaryUrlInput(e.target.value)}
                              placeholder="https://... эсвэл зургийн холбоос"
                              className={`w-full rounded-lg border px-2.5 py-1.5 text-xs ${t.input}`}
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (!primaryUrlInput.trim()) return;
                                setPrevPrimaryImageUrl(null);
                                setProductDraft((d) => ({
                                  ...d,
                                  imageUrl: primaryUrlInput.trim(),
                                }));
                                setPrimaryUrlInput('');
                              }}
                              className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer ${t.btnSecondary}`}
                            >
                              Тавих
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className={`rounded-xl border p-4 ${t.subCard}`}>
                      <p className={`text-xs font-semibold ${t.textPrimary}`}>
                        Hover зураг (Дээр нь хулгана аваачихад харагдах)
                      </p>
                      <p className={`mt-0.5 text-[11px] leading-relaxed ${t.textFaint}`}>
                        Дэлгүүрийн карт болон админ жагсаалтын зураг дээр хулгана аваачихад энэ зураг солигдож харагдана.
                      </p>

                      <div className="mt-3 flex items-start gap-4">
                        <div className="flex h-28 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[rgba(132,124,250,0.28)] bg-[radial-gradient(circle_at_50%_46%,#322E6B_0%,#19173A_42%,#09091A_72%,#04040E_100%)] p-1.5">
                          {productDraft.galleryUrls[0] ? (
                            <img
                              src={productDraft.galleryUrls[0]}
                              alt="Hover зураг"
                              loading="lazy"
                              decoding="async"
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-contain drop-shadow-[0_10px_14px_rgba(0,0,0,0.7)]"
                            />
                          ) : (
                            <div className="flex flex-col items-center gap-1 text-center text-[#9B9BC2]">
                              <ImagePlus className="h-5 w-5 opacity-70" aria-hidden="true" />
                              <span className="text-[10px]">Hover</span>
                            </div>
                          )}
                        </div>

                        <div className="flex-1 space-y-2.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <label
                              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium cursor-pointer ${t.btnSecondary}`}
                            >
                              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{uploadingPhoto ? 'Ачаалж байна...' : 'Зураг сонгох'}</span>
                              <input
                                type="file"
                                accept="image/*"
                                disabled={uploadingPhoto}
                                onChange={(e) => {
                                  void handleGalleryUpload(e.target.files?.[0]);
                                  e.currentTarget.value = '';
                                }}
                                className="sr-only"
                              />
                            </label>

                            {productDraft.galleryUrls[0] && (
                              <button
                                type="button"
                                disabled={uploadingPhoto}
                                onClick={() => void handleRemoveGalleryBg(0)}
                                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium disabled:opacity-50 cursor-pointer ${t.btnSecondary}`}
                              >
                                <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Дэвсгэр арилгах</span>
                              </button>
                            )}

                            {productDraft.galleryUrls[0] && (
                              <button
                                type="button"
                                onClick={() => {
                                  setPrevPrimaryImageUrl(null);
                                  setProductDraft((d) => {
                                    const hoverUrl = d.galleryUrls[0];
                                    if (!hoverUrl) return d;
                                    return {
                                      ...d,
                                      imageUrl: hoverUrl,
                                      galleryUrls: d.imageUrl ? [d.imageUrl] : [],
                                    };
                                  });
                                }}
                                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-xs font-medium cursor-pointer ${t.btnSecondary}`}
                              >
                                <span>Үндсэн болгох</span>
                              </button>
                            )}

                            {productDraft.galleryUrls[0] && (
                              <button
                                type="button"
                                onClick={() =>
                                  setProductDraft((d) => ({
                                    ...d,
                                    galleryUrls: [],
                                  }))
                                }
                                className="inline-flex items-center gap-1 text-xs text-rose-400 hover:underline cursor-pointer"
                              >
                                <Trash2 className="h-3 w-3" aria-hidden="true" />
                                <span>Хасах</span>
                              </button>
                            )}
                          </div>

                          <div className="flex gap-1.5">
                            <input
                              type="url"
                              value={galleryUrlInput}
                              onChange={(e) => setGalleryUrlInput(e.target.value)}
                              placeholder="https://... эсвэл hover зургийн холбоос"
                              className={`w-full rounded-lg border px-2.5 py-1.5 text-xs ${t.input}`}
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (!galleryUrlInput.trim()) return;
                                setProductDraft((d) => ({
                                  ...d,
                                  galleryUrls: [galleryUrlInput.trim()],
                                }));
                                setGalleryUrlInput('');
                              }}
                              className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer ${t.btnSecondary}`}
                            >
                              Тавих
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Text & Specs Grid */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="sm:col-span-2">
                      <label htmlFor="pd-name" className={`block text-xs font-medium ${t.textMuted}`}>
                        Хувцасны нэр *
                      </label>
                      <input
                        id="pd-name"
                        type="text"
                        required
                        value={productDraft.name}
                        onChange={(e) => setProductDraft((d) => ({ ...d, name: e.target.value }))}
                        className={`mt-1.5 w-full rounded-lg border px-3 py-2 text-xs ${t.input}`}
                      />
                    </div>
                    <div>
                      <label htmlFor="pd-cat" className={`block text-xs font-medium ${t.textMuted}`}>
                        Ангилал
                      </label>
                      <select
                        id="pd-cat"
                        value={productDraft.category}
                        onChange={(e) =>
                          setProductDraft((d) => ({
                            ...d,
                            category: e.target.value as ProductCategory,
                          }))
                        }
                        className={`mt-1.5 w-full rounded-lg border px-3 py-2 text-xs ${t.input}`}
                      >
                        {activeCategories.map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {cat.label}
                          </option>
                        ))}
                        {!activeCategories.some((c) => c.id === productDraft.category) && (
                          <option value={productDraft.category}>
                            {getCategoryLabel(productDraft.category, contentForm, activeCategories)}
                          </option>
                        )}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="pd-collection" className={`block text-xs font-medium ${t.textMuted}`}>
                        Цуглуулга (Collection)
                      </label>
                      <select
                        id="pd-collection"
                        value={productDraft.collectionId}
                        onChange={(e) =>
                          setProductDraft((d) => ({
                            ...d,
                            collectionId: e.target.value,
                          }))
                        }
                        className={`mt-1.5 w-full rounded-lg border px-3 py-2 text-xs ${t.input}`}
                      >
                        <option value="">Цуглуулгагүй (Бусад загварууд)</option>
                        {configuredCollections.map((col) => (
                          <option key={col.id} value={col.id}>
                            {col.name}{col.active ? '' : ' (нуугдсан)'}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="pd-price" className={`block text-xs font-medium ${t.textMuted}`}>
                        Зарах үнэ (₮ / MNT)
                      </label>
                      <input
                        id="pd-price"
                        type="number"
                        min="1"
                        value={productDraft.price}
                        onChange={(e) => setProductDraft((d) => ({ ...d, price: e.target.value }))}
                        className={`font-mono-data mt-1.5 w-full rounded-lg border px-3 py-2 text-xs ${t.input}`}
                      />
                    </div>
                    <div>
                      <label htmlFor="pd-cost-price" className={`flex items-center gap-1 text-xs font-medium ${t.textMuted}`}>
                        <Lock className="h-3 w-3 opacity-70" aria-hidden="true" />
                        <span>Өөрийн үнэ / Өртөг (₮)</span>
                      </label>
                      <input
                        id="pd-cost-price"
                        type="number"
                        min="0"
                        placeholder="Жишээ: 150000"
                        value={productDraft.costPrice}
                        onChange={(e) =>
                          setProductDraft((d) => ({ ...d, costPrice: e.target.value }))
                        }
                        className={`font-mono-data mt-1.5 w-full rounded-lg border px-3 py-2 text-xs ${t.input}`}
                      />
                    </div>
                    <div
                      className={`flex flex-col justify-center rounded-lg border px-3 py-2 ${
                        draftUnitProfit.unitProfit === null
                          ? t.subCard
                          : draftUnitProfit.unitProfit >= 0
                          ? 'border-emerald-500/30 bg-emerald-950/35 text-emerald-200'
                          : 'border-rose-500/30 bg-rose-950/35 text-rose-200'
                      }`}
                    >
                      <p className={`text-[10px] font-medium ${t.textMuted}`}>
                        Нэгж ашиг (Зөвхөн админд)
                      </p>
                      {draftUnitProfit.unitProfit !== null ? (
                        <div className="mt-0.5 flex items-baseline justify-between gap-2 font-mono-data">
                          <span className="text-sm font-semibold">
                            {draftUnitProfit.unitProfit >= 0 ? '+' : ''}
                            {formatCurrency(draftUnitProfit.unitProfit)}
                          </span>
                          <span className="text-[11px] opacity-85">
                            {draftUnitProfit.marginPct?.toFixed(1)}%
                          </span>
                        </div>
                      ) : (
                        <p className={`mt-0.5 text-[11px] ${t.textFaint}`}>
                          Өртөг оруулбал автоматаар бодно
                        </p>
                      )}
                    </div>
                    <div>
                      <label htmlFor="pd-stock" className={`block text-xs font-medium ${t.textMuted}`}>
                        Нийт үлдэгдэл {productDraft.unlimitedStock ? '(Хязгааргүй)' : '(Автомат нийлбэр)'}
                      </label>
                      <input
                        id="pd-stock"
                        type="text"
                        readOnly
                        value={
                          productDraft.unlimitedStock
                            ? '∞ Хязгааргүй'
                            : String(
                                computeTotalStockFromSizes(
                                  syncSizeStockDraft(
                                    productDraft.sizesText
                                      .split(',')
                                      .map((s) => s.trim())
                                      .filter(Boolean),
                                    productDraft.sizeStock,
                                    Number(productDraft.stock) || 0
                                  )
                                )
                              )
                        }
                        className={`font-mono-data mt-1.5 w-full rounded-lg border px-3 py-2 text-xs opacity-75 ${t.input}`}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label htmlFor="pd-sizes" className={`block text-xs font-medium ${t.textMuted}`}>
                        Хэмжээнүүд (таслалаар)
                      </label>
                      <input
                        id="pd-sizes"
                        type="text"
                        value={productDraft.sizesText}
                        onChange={(e) => {
                          const nextText = e.target.value;
                          const parsed = nextText
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean)
                            .slice(0, 10);
                          setProductDraft((d) => {
                            const nextMap = syncSizeStockDraft(
                              parsed.length > 0 ? parsed : ['OS'],
                              d.sizeStock,
                              Number(d.stock) || 0
                            );
                            return {
                              ...d,
                              sizesText: nextText,
                              sizeStock: nextMap,
                              stock: String(computeTotalStockFromSizes(nextMap, parsed)),
                            };
                          });
                        }}
                        className={`font-mono-data mt-1.5 w-full rounded-lg border px-3 py-2 text-xs ${t.input}`}
                      />
                    </div>

                    {/* Per-Size Stock Breakdown Editor */}
                    <div className={`sm:col-span-3 rounded-lg border p-3.5 ${t.subCard}`}>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className={`text-xs font-semibold ${t.textPrimary}`}>
                            Хэмжээ тус бүрийн үлдэгдэл
                          </p>
                          <p className={`mt-0.5 text-[11px] ${t.textFaint}`}>
                            {productDraft.unlimitedStock
                              ? 'Тоо хязгааргүй горим идэвхтэй — энэ загвар үргэлж бэлэн харагдана.'
                              : '0 ширхэгтэй размер дэлгүүр дээр автоматаар «Дууссан» төлөвт шилжинэ.'}
                          </p>
                        </div>
                        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[rgba(154,146,255,0.28)] bg-[#6F68D8]/10 px-3 py-1.5 text-xs font-medium">
                          <input
                            type="checkbox"
                            checked={productDraft.unlimitedStock}
                            onChange={(e) =>
                              setProductDraft((d) => ({
                                ...d,
                                unlimitedStock: e.target.checked,
                              }))
                            }
                            className="h-3.5 w-3.5 accent-[#6F68D8]"
                          />
                          <InfinityIcon className={`h-3.5 w-3.5 ${t.accentText}`} aria-hidden="true" />
                          <span className={t.textPrimary}>Тоо хязгааргүй</span>
                        </label>
                      </div>
                      <div
                        className={`mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-6 ${
                          productDraft.unlimitedStock ? 'pointer-events-none opacity-40' : ''
                        }`}
                      >
                        {(productDraft.sizesText
                          .split(',')
                          .map((s) => s.trim())
                          .filter(Boolean)
                          .slice(0, 10).length > 0
                          ? productDraft.sizesText
                              .split(',')
                              .map((s) => s.trim())
                              .filter(Boolean)
                              .slice(0, 10)
                          : ['OS']
                        ).map((sz) => (
                          <div key={sz} className="space-y-1">
                            <label
                              htmlFor={`pd-sz-${sz}`}
                              className={`block font-mono-data text-[11px] font-semibold ${t.textMuted}`}
                            >
                              Размер {sz}
                            </label>
                            <input
                              id={`pd-sz-${sz}`}
                              type="number"
                              min="0"
                              max="100000"
                              disabled={productDraft.unlimitedStock}
                              value={productDraft.sizeStock[sz] ?? 0}
                              onChange={(e) => {
                                const val = Math.max(0, Math.floor(Number(e.target.value) || 0));
                                setProductDraft((d) => {
                                  const nextMap = { ...d.sizeStock, [sz]: val };
                                  const parsed = d.sizesText
                                    .split(',')
                                    .map((s) => s.trim())
                                    .filter(Boolean);
                                  return {
                                    ...d,
                                    sizeStock: nextMap,
                                    stock: String(computeTotalStockFromSizes(nextMap, parsed)),
                                  };
                                });
                              }}
                              className={`font-mono-data w-full rounded border px-2.5 py-1.5 text-xs ${t.input}`}
                            />
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Category vs Individual Size Chart Toggle & Editor */}
                    <div className={`sm:col-span-3 rounded-lg border p-3.5 ${t.subCard}`}>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className={`text-xs font-semibold ${t.textPrimary}`}>
                            Хэмжээний хүснэгтийн тохиргоо (Ангилал эсвэл Тусгай)
                          </p>
                          <p className={`mt-0.5 text-[11px] ${t.textFaint}`}>
                            Ангиллын ерөнхий хэмжээ ашиглах эсвэл яг энэ загварт тохирсон тусгай хэмжилт оруулна уу.
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setProductDraft((d) => ({
                                ...d,
                                useCustomSizeChart: false,
                              }))
                            }
                            className={`rounded-md px-2.5 py-1.5 text-[11px] font-medium cursor-pointer ${
                              !productDraft.useCustomSizeChart ? t.btnPrimary : t.btnSecondary
                            }`}
                          >
                            Ангиллын үндсэн хэмжээ
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setProductDraft((d) => {
                                const parsed = d.sizesText
                                  .split(',')
                                  .map((s) => s.trim())
                                  .filter(Boolean)
                                  .slice(0, 10);
                                const existingOrDefault =
                                  d.customSizeChart ??
                                  buildDefaultCustomSizeChartForProduct(
                                    {
                                      category: d.category,
                                      garmentType: d.garmentType,
                                      sizes: parsed,
                                    },
                                    sizeChartsForm
                                  );
                                return {
                                  ...d,
                                  useCustomSizeChart: true,
                                  customSizeChart: existingOrDefault,
                                };
                              })
                            }
                            className={`rounded-md px-2.5 py-1.5 text-[11px] font-medium cursor-pointer ${
                              productDraft.useCustomSizeChart ? t.btnPrimary : t.btnSecondary
                            }`}
                          >
                            Энэ загварт тусгай хэмжээ
                          </button>
                        </div>
                      </div>

                      {productDraft.useCustomSizeChart && productDraft.customSizeChart && (
                        <div className={`mt-3 space-y-3 border-t pt-3 ${t.borderSoft}`}>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 text-[11px]">
                              <span className={t.textMuted}>Хүснэгтийн төрөл:</span>
                              {(
                                [
                                  ['tops', 'Дээд хувцас'],
                                  ['bottoms', 'Өмд'],
                                  ['accessories', 'Аксессуар'],
                                ] as const
                              ).map(([modeId, modeLabel]) => (
                                <button
                                  key={modeId}
                                  type="button"
                                  onClick={() =>
                                    setProductDraft((d) => {
                                      const parsed = d.sizesText
                                        .split(',')
                                        .map((s) => s.trim())
                                        .filter(Boolean)
                                        .slice(0, 10);
                                      const generated = buildDefaultCustomSizeChartForProduct(
                                        {
                                          category:
                                            modeId === 'bottoms'
                                              ? 'Bottoms'
                                              : modeId === 'accessories'
                                              ? 'Accessories'
                                              : d.category === 'Tees'
                                              ? 'Tees'
                                              : 'Hoodies',
                                          garmentType:
                                            modeId === 'bottoms'
                                              ? 'cargo'
                                              : modeId === 'accessories'
                                              ? 'cap'
                                              : d.garmentType,
                                          sizes: parsed,
                                        },
                                        sizeChartsForm
                                      );
                                      return {
                                        ...d,
                                        customSizeChart: {
                                          ...generated,
                                          mode: modeId,
                                        },
                                      };
                                    })
                                  }
                                  className={`rounded px-2 py-1 text-[11px] font-medium cursor-pointer ${
                                    productDraft.customSizeChart?.mode === modeId
                                      ? t.navActive
                                      : t.btnSecondary
                                  }`}
                                >
                                  {modeLabel}
                                </button>
                              ))}
                            </div>

                            <button
                              type="button"
                              onClick={() =>
                                setProductDraft((d) => {
                                  const parsed = d.sizesText
                                    .split(',')
                                    .map((s) => s.trim())
                                    .filter(Boolean)
                                    .slice(0, 10);
                                  return {
                                    ...d,
                                    customSizeChart: buildDefaultCustomSizeChartForProduct(
                                      {
                                        category: d.category,
                                        garmentType: d.garmentType,
                                        sizes: parsed,
                                      },
                                      sizeChartsForm
                                    ),
                                  };
                                })
                              }
                              className={`rounded px-2.5 py-1 text-[11px] font-medium cursor-pointer ${t.btnSecondary}`}
                            >
                              Размерууд & ангиллаас шинэчлэх
                            </button>
                          </div>

                          {productDraft.customSizeChart.mode === 'accessories' ? (
                            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                              <div>
                                <label className={`block text-[11px] ${t.textMuted}`}>
                                  Хэмжээний нэр
                                </label>
                                <input
                                  type="text"
                                  value={productDraft.customSizeChart.accessorySizeLabel ?? 'Нэг размер (OS)'}
                                  onChange={(e) =>
                                    setProductDraft((d) =>
                                      d.customSizeChart
                                        ? {
                                            ...d,
                                            customSizeChart: {
                                              ...d.customSizeChart,
                                              accessorySizeLabel: e.target.value,
                                            },
                                          }
                                        : d
                                    )
                                  }
                                  className={`mt-1 w-full rounded border px-2 py-1 text-xs ${t.input}`}
                                />
                              </div>
                              <div>
                                <label className={`block text-[11px] ${t.textMuted}`}>
                                  Хүрээ
                                </label>
                                <input
                                  type="text"
                                  value={productDraft.customSizeChart.accessoryRange ?? '55 – 61 см'}
                                  onChange={(e) =>
                                    setProductDraft((d) =>
                                      d.customSizeChart
                                        ? {
                                            ...d,
                                            customSizeChart: {
                                              ...d.customSizeChart,
                                              accessoryRange: e.target.value,
                                            },
                                          }
                                        : d
                                    )
                                  }
                                  className={`mt-1 w-full rounded border px-2 py-1 text-xs ${t.input}`}
                                />
                              </div>
                              <div>
                                <label className={`block text-[11px] ${t.textMuted}`}>
                                  Тайлбар
                                </label>
                                <input
                                  type="text"
                                  value={productDraft.customSizeChart.accessoryNote ?? ''}
                                  onChange={(e) =>
                                    setProductDraft((d) =>
                                      d.customSizeChart
                                        ? {
                                            ...d,
                                            customSizeChart: {
                                              ...d.customSizeChart,
                                              accessoryNote: e.target.value,
                                            },
                                          }
                                        : d
                                    )
                                  }
                                  className={`mt-1 w-full rounded border px-2 py-1 text-xs ${t.input}`}
                                />
                              </div>
                            </div>
                          ) : productDraft.customSizeChart.mode === 'bottoms' ? (
                            <div className="overflow-x-auto">
                              <table className="w-full text-left text-xs">
                                <thead>
                                  <tr className={`border-b ${t.borderSoft} ${t.textMuted}`}>
                                    <th className="py-1.5 pr-2">Размер</th>
                                    <th className="py-1.5 pr-2">Өндөр (см)</th>
                                    <th className="py-1.5">Жин (кг)</th>
                                  </tr>
                                </thead>
                                <tbody className={`divide-y ${t.divide}`}>
                                  {(productDraft.customSizeChart.bottoms ?? []).map((row, idx) => (
                                    <tr key={`${row.size}-${idx}`}>
                                      <td className="font-mono-data py-1.5 pr-2 font-semibold">
                                        {row.size}
                                      </td>
                                      <td className="py-1.5 pr-2">
                                        <input
                                          type="text"
                                          value={row.heightRange}
                                          onChange={(e) =>
                                            setProductDraft((d) =>
                                              d.customSizeChart
                                                ? {
                                                    ...d,
                                                    customSizeChart: {
                                                      ...d.customSizeChart,
                                                      bottoms: (d.customSizeChart.bottoms ?? []).map(
                                                        (r, i) =>
                                                          i === idx
                                                            ? { ...r, heightRange: e.target.value }
                                                            : r
                                                      ),
                                                    },
                                                  }
                                                : d
                                            )
                                          }
                                          className={`w-full max-w-[160px] rounded border px-2 py-1 text-xs ${t.input}`}
                                        />
                                      </td>
                                      <td className="py-1.5">
                                        <input
                                          type="text"
                                          value={row.weightRange}
                                          onChange={(e) =>
                                            setProductDraft((d) =>
                                              d.customSizeChart
                                                ? {
                                                    ...d,
                                                    customSizeChart: {
                                                      ...d.customSizeChart,
                                                      bottoms: (d.customSizeChart.bottoms ?? []).map(
                                                        (r, i) =>
                                                          i === idx
                                                            ? { ...r, weightRange: e.target.value }
                                                            : r
                                                      ),
                                                    },
                                                  }
                                                : d
                                            )
                                          }
                                          className={`w-full max-w-[140px] rounded border px-2 py-1 text-xs ${t.input}`}
                                        />
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          ) : (
                            <div className="overflow-x-auto">
                              <table className="w-full text-left text-xs">
                                <thead>
                                  <tr className={`border-b ${t.borderSoft} ${t.textMuted}`}>
                                    <th className="py-1.5 pr-2">Размер</th>
                                    <th className="py-1.5 pr-2">Өндөр (см)</th>
                                    <th className="py-1.5">Жин (кг)</th>
                                  </tr>
                                </thead>
                                <tbody className={`divide-y ${t.divide}`}>
                                  {(productDraft.customSizeChart.tops ?? []).map((row, idx) => (
                                    <tr key={`${row.size}-${idx}`}>
                                      <td className="font-mono-data py-1.5 pr-2 font-semibold">
                                        {row.size}
                                      </td>
                                      <td className="py-1.5 pr-2">
                                        <input
                                          type="text"
                                          value={row.heightRange}
                                          onChange={(e) =>
                                            setProductDraft((d) =>
                                              d.customSizeChart
                                                ? {
                                                    ...d,
                                                    customSizeChart: {
                                                      ...d.customSizeChart,
                                                      tops: (d.customSizeChart.tops ?? []).map(
                                                        (r, i) =>
                                                          i === idx
                                                            ? { ...r, heightRange: e.target.value }
                                                            : r
                                                      ),
                                                    },
                                                  }
                                                : d
                                            )
                                          }
                                          className={`w-full max-w-[160px] rounded border px-2 py-1 text-xs ${t.input}`}
                                        />
                                      </td>
                                      <td className="py-1.5">
                                        <input
                                          type="text"
                                          value={row.weightRange}
                                          onChange={(e) =>
                                            setProductDraft((d) =>
                                              d.customSizeChart
                                                ? {
                                                    ...d,
                                                    customSizeChart: {
                                                      ...d.customSizeChart,
                                                      tops: (d.customSizeChart.tops ?? []).map(
                                                        (r, i) =>
                                                          i === idx
                                                            ? { ...r, weightRange: e.target.value }
                                                            : r
                                                      ),
                                                    },
                                                  }
                                                : d
                                            )
                                          }
                                          className={`w-full max-w-[140px] rounded border px-2 py-1 text-xs ${t.input}`}
                                        />
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                    <div className="sm:col-span-3">
                      <label htmlFor="pd-fabric" className={`block text-xs font-medium ${t.textMuted}`}>
                        Даавуу ба бүтэц
                      </label>
                      <input
                        id="pd-fabric"
                        type="text"
                        value={productDraft.fabricSpec}
                        onChange={(e) =>
                          setProductDraft((d) => ({ ...d, fabricSpec: e.target.value }))
                        }
                        className={`mt-1.5 w-full rounded-lg border px-3 py-2 text-xs ${t.input}`}
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <div className={`rounded-lg border p-3.5 ${t.subCard}`}>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label
                            htmlFor="pd-release-at"
                            className={`inline-flex items-center gap-1.5 text-xs font-semibold ${t.textPrimary}`}
                          >
                            <Clock className={`h-3.5 w-3.5 ${t.accentText}`} aria-hidden="true" />
                            <span>Автоматаар нээгдэх цаг (Drop Auto-Unlock)</span>
                          </label>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {contentForm.dropBannerTargetIso && (
                              <button
                                type="button"
                                onClick={() =>
                                  setProductDraft((d) => ({
                                    ...d,
                                    releaseAt: isoToDatetimeLocalInput(
                                      contentForm.dropBannerTargetIso
                                    ),
                                  }))
                                }
                                className={`rounded-md px-2.5 py-1 text-[11px] font-medium cursor-pointer ${t.btnSecondary}`}
                              >
                                Баннерын цагтай тааруулах
                              </button>
                            )}
                            {productDraft.releaseAt && (
                              <button
                                type="button"
                                onClick={() =>
                                  setProductDraft((d) => ({ ...d, releaseAt: '' }))
                                }
                                className={`rounded-md px-2.5 py-1 text-[11px] font-medium cursor-pointer ${t.btnSecondary}`}
                              >
                                Цэвэрлэх (Шууд нээх)
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="mt-2 grid grid-cols-1 items-center gap-3 sm:grid-cols-2">
                          <input
                            id="pd-release-at"
                            type="datetime-local"
                            value={productDraft.releaseAt}
                            onChange={(e) =>
                              setProductDraft((d) => ({ ...d, releaseAt: e.target.value }))
                            }
                            className={`font-mono-data w-full rounded-lg border px-3 py-2 text-xs ${t.input}`}
                          />
                          <p className={`text-[11px] leading-relaxed ${t.textMuted}`}>
                            {productDraft.releaseAt
                              ? 'Энэ цаг болтол хувцас дэлгүүр дээр нууцлагдаж, цаг нь болоход хуудсыг дахин ачаалахгүйгээр автоматаар нээгдэнэ.'
                              : 'Хоосон орхивол «Идэвхтэй» үед шууд дэлгүүр дээр харагдана.'}
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="sm:col-span-3">
                      <div className={`rounded-lg border p-3.5 ${t.subCard}`}>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label
                            htmlFor="pd-restock-at"
                            className={`inline-flex items-center gap-1.5 text-xs font-semibold ${t.textPrimary}`}
                          >
                            <Clock className={`h-3.5 w-3.5 ${t.accentText}`} aria-hidden="true" />
                            <span>Дахин нөөцлөгдөх цаг (Дууссан үеийн тоолуур)</span>
                          </label>
                          {productDraft.restockAt && (
                            <button
                              type="button"
                              onClick={() =>
                                setProductDraft((d) => ({ ...d, restockAt: '' }))
                              }
                              className={`rounded-md px-2.5 py-1 text-[11px] font-medium cursor-pointer ${t.btnSecondary}`}
                            >
                              Цэвэрлэх
                            </button>
                          )}
                        </div>
                        <div className="mt-2 grid grid-cols-1 items-center gap-3 sm:grid-cols-2">
                          <input
                            id="pd-restock-at"
                            type="datetime-local"
                            value={productDraft.restockAt}
                            onChange={(e) =>
                              setProductDraft((d) => ({ ...d, restockAt: e.target.value }))
                            }
                            className={`font-mono-data w-full rounded-lg border px-3 py-2 text-xs ${t.input}`}
                          />
                          <p className={`text-[11px] leading-relaxed ${t.textMuted}`}>
                            {productDraft.restockAt
                              ? 'Үлдэгдэл дууссан үед дэлгүүр дээр энэ цаг хүртэл тоолуур (countdown) харагдана.'
                              : 'Сонгоогүй бол дууссан үед тоолуур гарахгүй.'}
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="sm:col-span-3">
                      <label htmlFor="pd-desc" className={`block text-xs font-medium ${t.textMuted}`}>
                        Дэлгэрэнгүй тайлбар текст
                      </label>
                      <textarea
                        id="pd-desc"
                        rows={2}
                        value={productDraft.description}
                        onChange={(e) =>
                          setProductDraft((d) => ({ ...d, description: e.target.value }))
                        }
                        className={`mt-1.5 w-full rounded-lg border px-3 py-2 text-xs leading-relaxed ${t.input}`}
                      />
                    </div>
                  </div>

                  <div className={`flex flex-wrap items-center justify-between gap-4 border-t pt-4 ${t.borderSoft}`}>
                    <div className="flex flex-wrap items-center gap-5">
                      <label className="inline-flex cursor-pointer items-center gap-2 text-xs">
                        <input
                          type="checkbox"
                          checked={productDraft.active}
                          onChange={(e) =>
                            setProductDraft((d) => ({ ...d, active: e.target.checked }))
                          }
                          className="h-4 w-4 accent-[#6F68D8]"
                        />
                        <span className={t.textPrimary}>Дэлгүүр дээр ил харагдах (Идэвхтэй)</span>
                      </label>
                      <label className="inline-flex cursor-pointer items-center gap-2 text-xs">
                        <input
                          type="checkbox"
                          checked={productDraft.featured}
                          onChange={(e) =>
                            setProductDraft((d) => ({ ...d, featured: e.target.checked }))
                          }
                          className="h-4 w-4 accent-[#6F68D8]"
                        />
                        <span className={t.textPrimary}>Нүүр хуудасны «Онцлох» хэсэгт гаргах</span>
                      </label>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setEditorMode('closed')}
                        className={`rounded-lg px-4 py-2 text-xs font-medium cursor-pointer ${t.btnSecondary}`}
                      >
                        Болих
                      </button>
                      <button
                        type="submit"
                        disabled={busyAction || uploadingPhoto}
                        className={`rounded-lg px-5 py-2 text-xs font-semibold disabled:opacity-50 cursor-pointer ${t.btnPrimary}`}
                      >
                        {editorMode === 'new' ? 'Шинэ загвар хадгалах' : 'Өөрчлөлтийг хадгалах'}
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {/* 2.1 Inventory List OR Quick Size × Stock Matrix */}
              {inventoryViewMode === 'matrix' ? (
                <div className={`space-y-4 rounded-xl border p-5 ${t.card}`}>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3 border-[rgba(132,124,250,0.16)]">
                    <div>
                      <h3 className={`text-sm font-semibold ${t.textPrimary}`}>
                        Размер × Үлдэгдлийн шуурхай матриц
                      </h3>
                      <p className={`mt-0.5 text-xs ${t.textMuted}`}>
                        Размер тус бүрийн тоог шууд + / - товчоор өөрчилж Firestore-д хадгална уу.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-4 text-xs">
                      <span className={t.textMuted}>
                        Нийт нөөц:{' '}
                        <strong className={`font-mono-data ${t.textPrimary}`}>
                          {inventorySummary.totalUnits}ш
                        </strong>
                      </span>
                      <span className={t.textMuted}>
                        Нийт үнийн дүн:{' '}
                        <strong className={`font-mono-data ${t.accentText}`}>
                          {formatCurrency(inventorySummary.totalValue)}
                        </strong>
                      </span>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {filteredInventoryProducts.map((product) => {
                      const sizes = product.sizes.length > 0 ? product.sizes : ['OS'];
                      const totalStock = getTotalProductStock(product);
                      return (
                        <div
                          key={product.id}
                          className={`flex flex-col gap-3 rounded-lg border p-3.5 lg:flex-row lg:items-center lg:justify-between ${t.subCard}`}
                        >
                          <div className="flex items-center gap-3 min-w-[220px]">
                            <div className="group relative flex h-11 w-9 shrink-0 items-center justify-center overflow-hidden rounded border border-[rgba(132,124,250,0.24)] bg-[#060616] p-0.5">
                              <div
                                className={`flex h-full w-full items-center justify-center transition-opacity duration-300 ${
                                  product.galleryUrls?.[0] ? 'group-hover:opacity-0' : ''
                                }`}
                              >
                                {product.imageUrl ? (
                                  <img
                                    src={product.imageUrl}
                                    alt={product.name}
                                    loading="lazy"
                                    decoding="async"
                                    referrerPolicy="no-referrer"
                                    className="h-full w-full object-contain"
                                  />
                                ) : (
                                  <MotifRenderer motifType={product.motifType} className="h-6 w-6" />
                                )}
                              </div>
                              {product.galleryUrls?.[0] && (
                                <div
                                  aria-hidden="true"
                                  className="pointer-events-none absolute inset-0 flex items-center justify-center p-0.5 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                                >
                                  <img
                                    src={product.galleryUrls[0]}
                                    alt=""
                                    loading="lazy"
                                    decoding="async"
                                    referrerPolicy="no-referrer"
                                    className="h-full w-full object-contain"
                                  />
                                </div>
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <p className={`truncate text-xs font-semibold ${t.textPrimary}`}>
                                  {product.name}
                                </p>
                                {isProductScheduled(product) && product.releaseAt && (
                                  <span className="inline-flex items-center gap-1 rounded bg-[#6F68D8]/20 px-1.5 py-0.5 font-mono-data text-[10px] font-semibold text-[#A9A0FF]">
                                    <Clock className="h-2.5 w-2.5" aria-hidden="true" />
                                    {new Date(product.releaseAt).toLocaleString([], {
                                      month: '2-digit',
                                      day: '2-digit',
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })}
                                  </span>
                                )}
                              </div>
                              <p className={`font-mono-data text-[11px] ${t.textMuted}`}>
                                {product.sku} · {product.unlimitedStock ? 'Тоо хязгааргүй (∞)' : `Нийт ${totalStock}ш`}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {product.unlimitedStock ? (
                              <span className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-400/35 bg-indigo-500/15 px-3 py-1.5 text-xs font-semibold text-indigo-200">
                                <InfinityIcon className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Хязгааргүй захиалга</span>
                              </span>
                            ) : (
                              sizes.map((sz) => {
                                const qty = getSizeStock(product, sz);
                                const cellColor =
                                  qty <= 0
                                    ? 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                                    : qty <= 3
                                    ? 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                                    : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200';
                                return (
                                  <div
                                    key={sz}
                                    className={`flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs ${cellColor}`}
                                  >
                                    <span className="font-mono-data font-semibold">{sz}</span>
                                    <button
                                      type="button"
                                      disabled={busyAction || qty <= 0}
                                      onClick={() => void handleQuickSizeStockDelta(product, sz, -1)}
                                      aria-label={`${product.name} ${sz} хасах 1`}
                                      className="rounded p-0.5 hover:bg-black/15 disabled:opacity-30 cursor-pointer"
                                    >
                                      <Minus className="h-3 w-3" aria-hidden="true" />
                                    </button>
                                    <span className="font-mono-data min-w-[20px] text-center font-bold">
                                      {qty}
                                    </span>
                                    <button
                                      type="button"
                                      disabled={busyAction}
                                      onClick={() => void handleQuickSizeStockDelta(product, sz, 1)}
                                      aria-label={`${product.name} ${sz} нэмэх 1`}
                                      className="rounded p-0.5 hover:bg-black/15 disabled:opacity-30 cursor-pointer"
                                    >
                                      <Plus className="h-3 w-3" aria-hidden="true" />
                                    </button>
                                  </div>
                                );
                              })
                            )}

                            <button
                              type="button"
                              onClick={() => {
                                setProductDraft(draftFromProduct(product, productCosts[product.id]));
                                setPrevPrimaryImageUrl(null);
                                setPrimaryUrlInput('');
                                setGalleryUrlInput('');
                                setEditorMode('edit');
                                window.scrollTo({ top: 0, behavior: 'smooth' });
                              }}
                              className={`ml-1 inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-[11px] font-medium cursor-pointer ${t.btnSecondary}`}
                            >
                              <Edit3 className="h-3 w-3" aria-hidden="true" />
                              <span>Засах</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                    {filteredInventoryProducts.length === 0 && (
                      <p className={`py-8 text-center text-xs ${t.textMuted}`}>
                        Шүүлтэд тохирох хувцас олдсонгүй.
                      </p>
                    )}
                  </div>
                </div>
              ) : (
              <div className={`overflow-x-auto rounded-xl border ${t.card}`}>
                <table className="w-full text-left text-[13px]">
                  <thead>
                    <tr className={`border-b ${t.borderSoft} ${t.tableHead}`}>
                      <th className="px-3 py-3 font-medium">Дараалал</th>
                      <th className="px-4 py-3 font-medium">Зураг</th>
                      <th className="px-4 py-3 font-medium">Хувцасны нэр &amp; Тайлбар</th>
                      <th className="px-4 py-3 font-medium">Ангилал</th>
                      <th className="px-4 py-3 text-right font-medium">Үнэ</th>
                      <th className="px-4 py-3 text-right font-medium">Үлдэгдэл (Хэмжээгээр)</th>
                      <th className="px-4 py-3 text-right font-medium">Үйлдэл</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${t.divide}`}>
                    {filteredInventoryProducts.map((product) => {
                      const totalStock = getTotalProductStock(product);
                      const isLow = hasLowStockWarning(product, 3);
                      const globalIdx = products.findIndex((p) => p.id === product.id);
                      return (
                        <tr key={product.id} className={t.rowHover}>
                          <td className="px-3 py-3">
                            <div className="flex items-center gap-1">
                              <div className="flex flex-col gap-0.5">
                                <button
                                  type="button"
                                  disabled={busyAction || globalIdx <= 0}
                                  onClick={() => void handleMoveProductOrder(product.id, -1)}
                                  aria-label={`${product.name} дээш зөөх`}
                                  className={`rounded p-0.5 disabled:opacity-25 cursor-pointer ${t.btnSecondary}`}
                                >
                                  <ArrowUp className="h-3 w-3" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  disabled={busyAction || globalIdx >= products.length - 1}
                                  onClick={() => void handleMoveProductOrder(product.id, 1)}
                                  aria-label={`${product.name} доош зөөх`}
                                  className={`rounded p-0.5 disabled:opacity-25 cursor-pointer ${t.btnSecondary}`}
                                >
                                  <ArrowDown className="h-3 w-3" aria-hidden="true" />
                                </button>
                              </div>
                              <button
                                type="button"
                                disabled={busyAction}
                                onClick={() => void handleToggleFeatured(product)}
                                title={
                                  product.featured
                                    ? 'Онцлох хэсгээс хасах'
                                    : 'Нүүр хуудасны Онцлох хэсэгт гаргах'
                                }
                                aria-label={`${product.name} онцлох төлөв солих`}
                                className={`rounded-md p-1.5 cursor-pointer ${
                                  product.featured
                                    ? 'bg-amber-400/15 text-amber-400'
                                    : `${t.textFaint} hover:text-amber-400`
                                }`}
                              >
                                <Star
                                  className="h-3.5 w-3.5"
                                  fill={product.featured ? 'currentColor' : 'none'}
                                  aria-hidden="true"
                                />
                              </button>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="group relative flex h-12 w-10 items-center justify-center overflow-hidden rounded-md border border-[rgba(132,124,250,0.24)] bg-[radial-gradient(circle_at_50%_46%,#322E6B_0%,#19173A_42%,#09091A_72%,#04040E_100%)] p-0.5">
                              <div
                                className={`flex h-full w-full items-center justify-center transition-opacity duration-300 ${
                                  product.galleryUrls?.[0] ? 'group-hover:opacity-0' : ''
                                }`}
                              >
                                {product.imageUrl ? (
                                  <img
                                    src={product.imageUrl}
                                    alt={product.name}
                                    loading="lazy"
                                    decoding="async"
                                    referrerPolicy="no-referrer"
                                    className="h-full w-full object-contain"
                                  />
                                ) : (
                                  <MotifRenderer motifType={product.motifType} className="h-7 w-7" />
                                )}
                              </div>
                              {product.galleryUrls?.[0] && (
                                <div
                                  aria-hidden="true"
                                  className="pointer-events-none absolute inset-0 flex items-center justify-center p-0.5 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                                >
                                  <img
                                    src={product.galleryUrls[0]}
                                    alt=""
                                    loading="lazy"
                                    decoding="async"
                                    referrerPolicy="no-referrer"
                                    className="h-full w-full object-contain"
                                  />
                                </div>
                              )}
                            </div>
                          </td>
                          <td className="max-w-xs px-4 py-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className={`font-medium ${t.textPrimary}`}>{product.name}</p>
                              {product.featured && (
                                <span className="rounded bg-amber-400/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-400">
                                  Онцлох
                                </span>
                              )}
                              {product.customSizeChart && (
                                <span className="rounded bg-[#6F68D8]/20 px-1.5 py-0.5 text-[10px] font-semibold text-[#A9A0FF]">
                                  Тусгай хэмжээ
                                </span>
                              )}
                              {isProductScheduled(product) && product.releaseAt && (
                                <span
                                  title={`Автоматаар нээгдэх цаг: ${new Date(product.releaseAt).toLocaleString()}`}
                                  className="inline-flex items-center gap-1 rounded bg-indigo-500/20 px-1.5 py-0.5 font-mono-data text-[10px] font-semibold text-indigo-300"
                                >
                                  <Clock className="h-2.5 w-2.5" aria-hidden="true" />
                                  <span>
                                    Товлогдсон:{' '}
                                    {new Date(product.releaseAt).toLocaleString([], {
                                      month: '2-digit',
                                      day: '2-digit',
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })}
                                  </span>
                                </span>
                              )}
                            </div>
                            <p className={`mt-0.5 truncate text-xs ${t.textMuted}`}>
                              {product.sku} · {product.fabricSpec}
                            </p>
                          </td>
                          <td className={`px-4 py-3 text-xs ${t.textMuted}`}>
                            {getCategoryLabel(product.category, contentForm, activeCategories)}
                          </td>
                          <td className="font-mono-data px-4 py-3 text-right">
                            <p className={t.textPrimary}>{formatCurrency(product.price)}</p>
                            {(() => {
                              const unit = computeUnitProfit(product.price, productCosts[product.id]);
                              if (unit.costPrice === null || unit.unitProfit === null) return null;
                              return (
                                <p
                                  className={`mt-0.5 text-[10px] ${
                                    unit.unitProfit >= 0 ? 'text-emerald-300/90' : 'text-rose-400'
                                  }`}
                                >
                                  Өртөг {formatCurrency(unit.costPrice)} ·{' '}
                                  {unit.unitProfit >= 0 ? '+' : ''}
                                  {formatCurrency(unit.unitProfit)} ({unit.marginPct?.toFixed(0)}%)
                                </p>
                              );
                            })()}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {product.unlimitedStock ? (
                              <span className="inline-flex items-center gap-1 rounded bg-indigo-500/20 px-2 py-1 text-[11px] font-semibold text-indigo-200">
                                <InfinityIcon className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Хязгааргүй</span>
                              </span>
                            ) : (
                              <div className="flex flex-col items-end gap-1">
                                <div className="flex items-center gap-1.5">
                                  {totalStock <= 0 ? (
                                    <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-rose-400">
                                      Дууссан
                                    </span>
                                  ) : isLow ? (
                                    <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-400">
                                      Бага үлдэгдэл
                                    </span>
                                  ) : null}
                                  <span className={`font-mono-data font-semibold ${t.textPrimary}`}>
                                    {totalStock}
                                  </span>
                                </div>
                                <div className="flex flex-wrap justify-end gap-1">
                                  {product.sizes.map((sz) => {
                                    const qty = getSizeStock(product, sz);
                                    return (
                                      <span
                                        key={sz}
                                        className={`font-mono-data rounded px-1.5 py-0.5 text-[10px] ${
                                          qty <= 0
                                            ? 'bg-rose-500/15 text-rose-400'
                                            : qty <= 3
                                            ? 'bg-amber-500/15 text-amber-400'
                                            : 'bg-white/5 text-[#9BA2B8]'
                                        }`}
                                      >
                                        {sz}:{qty}
                                      </span>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busyAction || Boolean(product.unlimitedStock)}
                                onClick={() => void handleQuickStockDelta(product, -1)}
                                className={`rounded-md px-2 py-1 text-[11px] disabled:opacity-30 cursor-pointer ${t.btnSecondary}`}
                              >
                                -1
                              </button>
                              <button
                                type="button"
                                disabled={busyAction || Boolean(product.unlimitedStock)}
                                onClick={() => void handleQuickStockDelta(product, 5)}
                                className={`rounded-md px-2 py-1 text-[11px] disabled:opacity-30 cursor-pointer ${t.btnSecondary}`}
                              >
                                +5
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setProductDraft(draftFromProduct(product, productCosts[product.id]));
                                  setPrevPrimaryImageUrl(null);
                                  setPrimaryUrlInput('');
                                  setGalleryUrlInput('');
                                  setEditorMode('edit');
                                  window.scrollTo({ top: 0, behavior: 'smooth' });
                                }}
                                aria-label={`${product.name} засах`}
                                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium cursor-pointer ${t.btnSecondary}`}
                              >
                                <Edit3 className="h-3 w-3" aria-hidden="true" />
                                <span>Зураг &amp; Засах</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void onUpsertProduct({ ...product, active: !product.active }, false)
                                }
                                className={`rounded-md px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                                  product.active
                                    ? 'border border-emerald-500/35 text-emerald-300'
                                    : 'border border-rose-500/35 text-rose-300'
                                }`}
                              >
                                {product.active ? 'Идэвхтэй' : 'Нуугдсан'}
                              </button>
                              {confirmDeleteProductId === product.id ? (
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteProductConfirm(product)}
                                  className="rounded-md bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                                >
                                  Батлах
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteProductId(product.id)}
                                  aria-label={`${product.name} устгах`}
                                  className="rounded-md border border-rose-500/30 p-1.5 text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {filteredInventoryProducts.length === 0 && (
                      <tr>
                        <td colSpan={7} className={`px-4 py-10 text-center text-xs ${t.textMuted}`}>
                          Хайлт болон шүүлтэд тохирох хувцас олдсонгүй.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              )}
            </div>
          )}

          {/* CATEGORIES MANAGER TAB */}
          {activeTab === 'categories' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className={`text-base font-semibold ${t.textPrimary}`}>
                    Барааны ангилал удирдах
                  </h2>
                  <p className={`mt-1 text-xs ${t.textMuted}`}>
                    Дэлгүүрийн шүүлтүүрт харагдах ангиллуудыг (Хүүди, Куртка, Футболк гэх мэт) нэмэх,
                    нэр өөрчлөх, дараалал солих болон устгах боломжтой.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={() =>
                    void persistCategories(categoriesForm, 'Ангиллын өөрчлөлт хадгалагдлаа.')
                  }
                  className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer ${t.btnPrimary}`}
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Өөрчлөлт хадгалах</span>
                </button>
              </div>

              <div className={`space-y-4 rounded-xl border p-5 ${t.card}`}>
                <div>
                  <h3 className={`text-sm font-semibold ${t.textPrimary}`}>
                    Шинэ ангилал нэмэх
                  </h3>
                  <p className={`mt-0.5 text-xs ${t.textMuted}`}>
                    Өөрөө нэр бичиж нэмэх эсвэл доорх бэлэн ангиллуудаас нэг товшилтоор нэмээрэй.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    maxLength={60}
                    value={newCategoryLabel}
                    onChange={(e) => setNewCategoryLabel(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleAddCategory();
                      }
                    }}
                    placeholder="Шинэ ангиллын нэр (жишээ: Хүүди, Куртка, Малгай)..."
                    className={`min-w-[220px] flex-1 rounded-lg border px-3 py-2 text-xs ${t.input}`}
                  />
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => void handleAddCategory()}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer ${t.btnPrimary}`}
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Нэмэх</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className={`text-[11px] ${t.textFaint}`}>Түгээмэл сонголт:</span>
                  {(
                    [
                      ['Hoodies', 'Хүүди'],
                      ['Outerwear', 'Куртка'],
                      ['Tees', 'Футболк'],
                      ['Bottoms', 'Өмд'],
                      ['Headwear', 'Малгай'],
                      ['Bags', 'Цүнх'],
                      ['Accessories', 'Аксессуар'],
                    ] as const
                  ).map(([presetId, presetLabel]) => {
                    const exists = categoriesForm.some(
                      (c) =>
                        c.id.toLowerCase() === presetId.toLowerCase() ||
                        c.label.toLowerCase() === presetLabel.toLowerCase()
                    );
                    return (
                      <button
                        key={presetId}
                        type="button"
                        disabled={busyAction || exists || categoriesForm.length >= 20}
                        onClick={() => void handleQuickAddCategory(presetId, presetLabel)}
                        className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${t.btnSecondary}`}
                      >
                        <Plus className="h-3 w-3" aria-hidden="true" />
                        <span>{presetLabel}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className={`space-y-4 rounded-xl border p-5 ${t.card}`}>
                <div className="flex items-center justify-between gap-2">
                  <h3 className={`text-sm font-semibold ${t.textPrimary}`}>
                    Одоо байгаа ангиллууд ({categoriesForm.length}/20)
                  </h3>
                  <span className={`text-[11px] ${t.textFaint}`}>
                    Дараалал дэлгүүрт яг энэ чигээрээ харагдана
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {categoriesForm.map((cat, idx) => {
                    const itemCount = products.filter((p) => p.category === cat.id).length;
                    return (
                      <div
                        key={cat.id}
                        className={`flex items-center gap-2.5 rounded-lg border p-3 ${t.subCard}`}
                      >
                        <div className="min-w-0 flex-1">
                          <input
                            type="text"
                            maxLength={60}
                            aria-label={`${cat.label} ангиллын нэр`}
                            value={cat.label}
                            onChange={(e) =>
                              setCategoriesForm((prev) =>
                                prev.map((row) =>
                                  row.id === cat.id ? { ...row, label: e.target.value } : row
                                )
                              )
                            }
                            className={`w-full rounded border px-2.5 py-1.5 text-xs font-medium ${t.input}`}
                          />
                          <div className="mt-1.5 flex items-center justify-between gap-2">
                            <p className={`text-[10px] ${t.textFaint}`}>
                              {itemCount} загвар
                            </p>
                            {itemCount > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  handleSelectTab('inventory');
                                  setInventorySearch(cat.label);
                                }}
                                className={`text-[10px] font-medium hover:underline cursor-pointer ${t.accentText}`}
                              >
                                Загварууд үзэх
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="flex flex-col gap-1">
                          <button
                            type="button"
                            disabled={busyAction || idx === 0}
                            onClick={() => void handleMoveCategory(idx, -1)}
                            aria-label={`${cat.label} дээш зөөх`}
                            className={`rounded p-1 disabled:opacity-30 cursor-pointer ${t.btnSecondary}`}
                          >
                            <ArrowUp className="h-3 w-3" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={busyAction || idx === categoriesForm.length - 1}
                            onClick={() => void handleMoveCategory(idx, 1)}
                            aria-label={`${cat.label} доош зөөх`}
                            className={`rounded p-1 disabled:opacity-30 cursor-pointer ${t.btnSecondary}`}
                          >
                            <ArrowDown className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </div>
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() => void handleRemoveCategory(cat.id)}
                          aria-label={`${cat.label} ангилал устгах`}
                          className="rounded-md border border-rose-500/30 p-1.5 text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    );
                  })}
                  {categoriesForm.length === 0 && (
                    <p className={`py-6 text-center text-xs sm:col-span-2 lg:col-span-3 ${t.textMuted}`}>
                      Одоогоор ангилал алга — дэлгүүрт зөвхөн «Бүгд» шүүлтүүр харагдана. Дээрээс
                      шинэ ангилал нэмээрэй.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'collections' && (
            <div className="space-y-6">
              <div className={`rounded-xl border p-5 ${t.card}`}>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className={`text-base font-semibold ${t.textPrimary}`}>
                      {editingCollectionId ? 'Цуглуулга засах' : 'Шинэ цуглуулга үүсгэх'}
                    </h2>
                    <p className={`mt-0.5 text-xs ${t.textMuted}`}>
                      All Collections хуудас дээр цуглуулга бүр тусдаа хэсэг (section) болж дарааллаараа харагдана.
                    </p>
                  </div>
                  <span className={`font-mono-data text-xs ${t.textFaint}`}>
                    {configuredCollections.length}/{MAX_COLLECTIONS}
                  </span>
                </div>

                <form onSubmit={(e) => void handleSaveCollection(e)} className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="col-name" className={`block text-xs font-medium ${t.textMuted}`}>
                      Цуглуулгын нэр *
                    </label>
                    <input
                      id="col-name"
                      type="text"
                      maxLength={80}
                      placeholder="Ж: Midnight Collection, Drop 01..."
                      value={collectionNameDraft}
                      onChange={(e) => setCollectionNameDraft(e.target.value)}
                      className={`mt-1.5 w-full rounded-lg border px-3 py-2 text-xs ${t.input}`}
                    />
                  </div>
                  <div>
                    <label htmlFor="col-kicker" className={`block text-xs font-medium ${t.textMuted}`}>
                      Дээд шошго (заавал биш)
                    </label>
                    <input
                      id="col-kicker"
                      type="text"
                      maxLength={60}
                      placeholder="Ж: 2026 · ӨВЛИЙН ЦУВРАЛ"
                      value={collectionKickerDraft}
                      onChange={(e) => setCollectionKickerDraft(e.target.value)}
                      className={`mt-1.5 w-full rounded-lg border px-3 py-2 text-xs ${t.input}`}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="col-subtitle" className={`block text-xs font-medium ${t.textMuted}`}>
                      Товч тайлбар (заавал биш)
                    </label>
                    <textarea
                      id="col-subtitle"
                      rows={2}
                      maxLength={300}
                      placeholder="Энэхүү цуглуулгын уур амьсгал, материалын онцлог..."
                      value={collectionSubtitleDraft}
                      onChange={(e) => setCollectionSubtitleDraft(e.target.value)}
                      className={`mt-1.5 w-full rounded-lg border px-3 py-2 text-xs ${t.input}`}
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
                    <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={collectionActiveDraft}
                        onChange={(e) => setCollectionActiveDraft(e.target.checked)}
                        className="h-4 w-4 rounded accent-[#8E82FA]"
                      />
                      <span className={t.textPrimary}>Дэлгүүрт харагдуулах (Идэвхтэй)</span>
                    </label>

                    <div className="flex items-center gap-2">
                      {editingCollectionId && (
                        <button
                          type="button"
                          onClick={resetCollectionForm}
                          className={`rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer ${t.btnSecondary}`}
                        >
                          Цуцлах
                        </button>
                      )}
                      <button
                        type="submit"
                        disabled={busyAction}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50 cursor-pointer ${t.btnPrimary}`}
                      >
                        {editingCollectionId ? (
                          <>
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Өөрчлөлт хадгалах</span>
                          </>
                        ) : (
                          <>
                            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Цуглуулга нэмэх</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </form>
              </div>

              <div className={`rounded-xl border p-5 ${t.card}`}>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <h3 className={`text-sm font-semibold ${t.textPrimary}`}>
                    Бүртгэлтэй цуглуулгууд ({configuredCollections.length})
                  </h3>
                  <span className={`text-[11px] ${t.textFaint}`}>
                    Хуудасны дараалал эндхийн дарааллаар харагдана
                  </span>
                </div>

                {configuredCollections.length === 0 ? (
                  <p className={`py-8 text-center text-xs ${t.textMuted}`}>
                    Одоогоор цуглуулга алга. Дээрээс анхны цуглуулгаа үүсгээд хувцаснуудаа ангилаарай.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {configuredCollections.map((col, idx) => {
                      const assignedProducts = products.filter((p) => p.collectionId === col.id);
                      const isExpanded = expandedCollectionId === col.id;
                      const isConfirmingDelete = confirmDeleteCollectionId === col.id;
                      return (
                        <div
                          key={col.id}
                          className={`rounded-lg border p-4 ${t.subCard}`}
                        >
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className={`font-mono-data text-xs ${t.accentText}`}>
                                  {String(idx + 1).padStart(2, '0')}
                                </span>
                                <h4 className={`text-sm font-semibold ${t.textPrimary}`}>
                                  {col.name}
                                </h4>
                                <span
                                  className={`text-[11px] font-medium ${
                                    col.active ? 'text-emerald-400' : t.textFaint
                                  }`}
                                >
                                  {col.active ? 'Идэвхтэй' : 'Нуугдсан'}
                                </span>
                              </div>
                              {col.kicker && (
                                <p className={`mt-1 font-pixel text-[10px] tracking-[0.12em] ${t.textFaint}`}>
                                  {col.kicker}
                                </p>
                              )}
                              {col.subtitle && (
                                <p className={`mt-1 text-xs leading-relaxed ${t.textMuted}`}>
                                  {col.subtitle}
                                </p>
                              )}
                              <p className={`mt-2 text-[11px] ${t.textFaint}`}>
                                {assignedProducts.length} загвар холбогдсон
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={busyAction || idx === 0}
                                onClick={() => void handleMoveCollection(idx, -1)}
                                aria-label={`${col.name} дээш зөөх`}
                                className={`rounded border p-1.5 disabled:opacity-30 cursor-pointer ${t.btnSecondary}`}
                              >
                                <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                disabled={busyAction || idx === configuredCollections.length - 1}
                                onClick={() => void handleMoveCollection(idx, 1)}
                                aria-label={`${col.name} доош зөөх`}
                                className={`rounded border p-1.5 disabled:opacity-30 cursor-pointer ${t.btnSecondary}`}
                              >
                                <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                disabled={busyAction}
                                onClick={() => void handleToggleCollectionActive(col)}
                                className={`rounded border px-2.5 py-1.5 text-[11px] font-medium cursor-pointer ${t.btnSecondary}`}
                              >
                                {col.active ? 'Нуух' : 'Идэвхжүүлэх'}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedCollectionId(isExpanded ? null : col.id)
                                }
                                className={`rounded border px-2.5 py-1.5 text-[11px] font-medium cursor-pointer ${
                                  isExpanded ? 'border-[#A9A0FF] text-white bg-[rgba(142,130,250,0.2)]' : t.btnSecondary
                                }`}
                              >
                                Бараа оноох
                              </button>
                              <button
                                type="button"
                                onClick={() => handleEditCollection(col)}
                                aria-label={`${col.name} засах`}
                                className={`rounded border p-1.5 cursor-pointer ${t.btnSecondary}`}
                              >
                                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              {isConfirmingDelete ? (
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={busyAction}
                                    onClick={() => void handleDeleteCollection(col.id)}
                                    className="rounded bg-rose-500 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-rose-600 cursor-pointer"
                                  >
                                    Устгах
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteCollectionId(null)}
                                    className={`rounded border px-2 py-1.5 text-[11px] cursor-pointer ${t.btnSecondary}`}
                                  >
                                    Үгүй
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  disabled={busyAction}
                                  onClick={() => setConfirmDeleteCollectionId(col.id)}
                                  aria-label={`${col.name} устгах`}
                                  className="rounded border border-rose-500/30 p-1.5 text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              )}
                            </div>
                          </div>

                          {isExpanded && (
                            <div className={`mt-4 border-t pt-3.5 ${t.borderSoft}`}>
                              <p className={`mb-2.5 text-[11px] font-medium ${t.textMuted}`}>
                                Энэ цуглуулгад орох загваруудаа сонгоно уу (дарж нэмэх / хасах):
                              </p>
                              {products.length === 0 ? (
                                <p className={`text-xs ${t.textFaint}`}>Бараа алга.</p>
                              ) : (
                                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                                  {products.map((product) => {
                                    const checked = product.collectionId === col.id;
                                    const otherCol =
                                      product.collectionId && product.collectionId !== col.id
                                        ? configuredCollections.find(
                                            (c) => c.id === product.collectionId
                                          )?.name
                                        : undefined;
                                    return (
                                      <button
                                        key={product.id}
                                        type="button"
                                        disabled={busyAction}
                                        onClick={() => void handleToggleProductCollection(product, col.id)}
                                        className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors cursor-pointer disabled:opacity-50 ${
                                          checked
                                            ? 'border-[#A9A0FF] bg-[rgba(142,130,250,0.2)] text-white'
                                            : `${t.borderSoft} ${t.textMuted} hover:border-[rgba(169,160,255,0.45)] hover:text-white`
                                        }`}
                                      >
                                        <span className="min-w-0 truncate">
                                          <span className="block truncate font-medium">
                                            {product.name}
                                          </span>
                                          {otherCol && (
                                            <span className={`block truncate text-[10px] ${t.textFaint}`}>
                                              Одоо: {otherCol}
                                            </span>
                                          )}
                                        </span>
                                        {checked && (
                                          <Check className="h-3.5 w-3.5 shrink-0 text-[#A9A0FF]" aria-hidden="true" />
                                        )}
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* PACKAGE DEALS / BUNDLES MANAGER TAB */}
          {activeTab === 'bundles' && (() => {
            const parsedBundlePrice = Math.max(0, Math.round(Number(bundlePrice) || 0));
            const draftSavings = Math.max(0, Math.round(bundleDraftRegularTotal - parsedBundlePrice));
            const draftSavingsPct =
              bundleDraftRegularTotal > 0 && draftSavings > 0
                ? Math.round((draftSavings / bundleDraftRegularTotal) * 100)
                : 0;
            const productMap = new Map(products.map((p) => [p.id, p]));

            return (
              <div className="space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h2 className={`text-base font-semibold ${t.textPrimary}`}>
                      Багц санал (Package Deals) удирдах
                    </h2>
                    <p className={`mt-1 text-xs ${t.textMuted}`}>
                      Хэд хэдэн барааг нэгтгэж тогтмол тусгай үнээр худалдаалах багц үүсгэнэ үү.
                      Хэрэглэгч багцын бараа бүрийн хэмжээг өөрөө сонгож сагсанд нэмэх боломжтой.
                    </p>
                  </div>
                  {editingBundleId && (
                    <button
                      type="button"
                      onClick={resetBundleForm}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium cursor-pointer ${t.btnSecondary}`}
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Засварлахыг цуцлах</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                  {/* Create / Edit Bundle Form */}
                  <form
                    onSubmit={(e) => void handleSaveBundle(e)}
                    className={`space-y-5 rounded-xl border p-6 lg:col-span-5 ${t.card}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className={`flex items-center gap-2 text-sm font-semibold ${t.textPrimary}`}>
                        <Layers className={`h-4 w-4 ${t.accentText}`} aria-hidden="true" />
                        <span>{editingBundleId ? 'Багц засах' : 'Шинэ багц үүсгэх'}</span>
                      </h3>
                      <span className={`font-mono-data text-[11px] ${t.textFaint}`}>
                        {configuredBundles.length}/{MAX_BUNDLES}
                      </span>
                    </div>

                    <div className="space-y-3">
                      <div>
                        <label htmlFor="bundle-name" className={`block text-xs ${t.textMuted}`}>
                          Багцын нэр *
                        </label>
                        <input
                          id="bundle-name"
                          type="text"
                          maxLength={80}
                          value={bundleName}
                          onChange={(e) => setBundleName(e.target.value)}
                          placeholder="ж.нь: Өвлийн иж бүрдэл"
                          className={`mt-1.5 w-full rounded-lg border px-3 py-2 text-xs ${t.input}`}
                        />
                      </div>

                      <div>
                        <label htmlFor="bundle-desc" className={`block text-xs ${t.textMuted}`}>
                          Тайлбар (заавал биш)
                        </label>
                        <textarea
                          id="bundle-desc"
                          rows={2}
                          maxLength={300}
                          value={bundleDescription}
                          onChange={(e) => setBundleDescription(e.target.value)}
                          placeholder="Багцын товч тайлбар..."
                          className={`mt-1.5 w-full rounded-lg border px-3 py-2 text-xs ${t.input}`}
                        />
                      </div>

                      {/* Member products selector */}
                      <div className={`space-y-2.5 rounded-lg border p-3 ${t.subCard}`}>
                        <div className="flex items-center justify-between">
                          <span className={`text-xs font-medium ${t.textPrimary}`}>
                            Багцад орох бараанууд ({bundleItemsDraft.length}/{MAX_BUNDLE_ITEMS})
                          </span>
                        </div>
                        <div className="flex gap-2">
                          <select
                            aria-label="Багцад нэмэх бараа"
                            value={bundleProductToAdd}
                            onChange={(e) => setBundleProductToAdd(e.target.value)}
                            className={`min-w-0 flex-1 rounded-lg border px-2.5 py-2 text-xs ${t.input}`}
                          >
                            <option value="">Бараа сонгох...</option>
                            {products.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name} — {formatCurrency(p.price)}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={handleAddProductToBundleDraft}
                            disabled={products.length === 0}
                            className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-3 py-2 text-xs font-semibold cursor-pointer disabled:opacity-40 ${t.btnSecondary}`}
                          >
                            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Нэмэх</span>
                          </button>
                        </div>

                        {bundleItemsDraft.length > 0 ? (
                          <ul className={`divide-y text-xs ${t.divide}`}>
                            {bundleItemsDraft.map((item) => {
                              const prod = productMap.get(item.productId);
                              return (
                                <li
                                  key={item.productId}
                                  className="flex items-center justify-between gap-2 py-2"
                                >
                                  <div className="flex min-w-0 items-center gap-2.5">
                                    {prod?.imageUrl ? (
                                      <img
                                        src={prod.imageUrl}
                                        alt={prod.name}
                                        loading="lazy"
                                        decoding="async"
                                        className="h-9 w-9 shrink-0 rounded-md object-cover border border-white/10"
                                      />
                                    ) : (
                                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-white/10 bg-white/5">
                                        <Package className="h-4 w-4 text-[#8F87F6]" aria-hidden="true" />
                                      </div>
                                    )}
                                    <div className="min-w-0">
                                      <p className={`truncate font-medium ${t.textPrimary}`}>
                                        {prod ? prod.name : `Устгагдсан бараа (${item.productId})`}
                                      </p>
                                      {prod && (
                                        <p className={`font-mono-data text-[10px] ${t.textFaint}`}>
                                          {formatCurrency(prod.price)} × {item.quantity} ={' '}
                                          {formatCurrency(prod.price * item.quantity)}
                                        </p>
                                      )}
                                    </div>
                                  </div>

                                  <div className="flex shrink-0 items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleUpdateBundleItemQty(item.productId, item.quantity - 1)
                                      }
                                      aria-label="Тоо хасах"
                                      className={`rounded p-1 cursor-pointer ${t.btnSecondary}`}
                                    >
                                      <Minus className="h-3 w-3" aria-hidden="true" />
                                    </button>
                                    <span className="font-mono-data w-5 text-center text-xs">
                                      {item.quantity}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleUpdateBundleItemQty(item.productId, item.quantity + 1)
                                      }
                                      aria-label="Тоо нэмэх"
                                      className={`rounded p-1 cursor-pointer ${t.btnSecondary}`}
                                    >
                                      <Plus className="h-3 w-3" aria-hidden="true" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveBundleItemFromDraft(item.productId)}
                                      aria-label="Багцаас хасах"
                                      className="rounded border border-rose-500/30 p-1 text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                                    >
                                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                                    </button>
                                  </div>
                                </li>
                              );
                            })}
                          </ul>
                        ) : (
                          <p className={`py-3 text-center text-[11px] ${t.textFaint}`}>
                            Дээрх жагсаалтаас багцад орох бараануудыг нэмнэ үү.
                          </p>
                        )}
                      </div>

                      {/* Fixed Bundle Price + Quick Discount Helpers */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <label htmlFor="bundle-price" className={`text-xs ${t.textMuted}`}>
                            Багцын тогтмол үнэ (₮) *
                          </label>
                          {bundleDraftRegularTotal > 0 && (
                            <span className={`font-mono-data text-[11px] ${t.textFaint}`}>
                              Тусдаа: {formatCurrency(bundleDraftRegularTotal)}
                            </span>
                          )}
                        </div>
                        <input
                          id="bundle-price"
                          type="number"
                          min="1"
                          max="50000000"
                          value={bundlePrice}
                          onChange={(e) => setBundlePrice(e.target.value)}
                          placeholder="ж.нь: 390000"
                          className={`font-mono-data w-full rounded-lg border px-3 py-2 text-xs ${t.input}`}
                        />
                        {bundleDraftRegularTotal > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {[10, 15, 20, 25].map((pct) => {
                              const discounted = Math.max(
                                1,
                                Math.round((bundleDraftRegularTotal * (100 - pct)) / 100 / 100) * 100
                              );
                              return (
                                <button
                                  key={pct}
                                  type="button"
                                  onClick={() => setBundlePrice(String(discounted))}
                                  className={`rounded-md px-2 py-1 text-[10px] font-mono-data cursor-pointer ${t.btnSecondary}`}
                                >
                                  -{pct}% ({formatCurrency(discounted)})
                                </button>
                              );
                            })}
                          </div>
                        )}
                        {bundleDraftRegularTotal > 0 && parsedBundlePrice > 0 && (
                          <div
                            className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs ${
                              draftSavings > 0
                                ? 'border-emerald-500/30 bg-emerald-950/35 text-emerald-200'
                                : 'border-amber-500/30 bg-amber-950/30 text-amber-200'
                            }`}
                          >
                            <span>
                              {draftSavings > 0
                                ? `Хэмнэлт: ${formatCurrency(draftSavings)} (-${draftSavingsPct}%)`
                                : 'Санамж: Багцын үнэ тусдаа нийлбэрээс багагүй байна.'}
                            </span>
                            <span className="font-mono-data font-semibold">
                              {formatCurrency(parsedBundlePrice)}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Optional Custom Cover Image */}
                      <div>
                        <label htmlFor="bundle-img-url" className={`block text-xs ${t.textMuted}`}>
                          Багцын зураг (заавал биш — хоосон бол барааны зургуудыг хамт харуулна)
                        </label>
                        <div className="mt-1.5 flex gap-2">
                          <input
                            id="bundle-img-url"
                            type="text"
                            value={bundleImageUrl}
                            onChange={(e) => setBundleImageUrl(e.target.value)}
                            placeholder="https://... эсвэл зураг байршуулах"
                            className={`min-w-0 flex-1 rounded-lg border px-3 py-2 text-xs ${t.input}`}
                          />
                          <label
                            className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-3 py-2 text-xs cursor-pointer ${t.btnSecondary} ${
                              uploadingBundleImage ? 'opacity-50 pointer-events-none' : ''
                            }`}
                          >
                            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{uploadingBundleImage ? '...' : 'Зураг'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="sr-only"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                e.target.value = '';
                                void handleBundleImageUpload(file);
                              }}
                            />
                          </label>
                        </div>
                        {bundleImageUrl && (
                          <div className="mt-2 flex items-center gap-2">
                            <img
                              src={bundleImageUrl}
                              alt="Багцын урьдчилан харах"
                              loading="lazy"
                              decoding="async"
                              className="h-12 w-12 rounded-md border border-white/15 object-cover"
                            />
                            <button
                              type="button"
                              onClick={() => setBundleImageUrl('')}
                              className="text-[11px] text-rose-400 hover:underline cursor-pointer"
                            >
                              Зураг арилгах
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Toggles */}
                      <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
                        <label className="inline-flex cursor-pointer items-center gap-2">
                          <input
                            type="checkbox"
                            checked={bundleActive}
                            onChange={(e) => setBundleActive(e.target.checked)}
                            className="h-4 w-4 accent-[#8E82FA]"
                          />
                          <span className={t.textPrimary}>Дэлгүүрт идэвхтэй</span>
                        </label>
                        <label className="inline-flex cursor-pointer items-center gap-2">
                          <input
                            type="checkbox"
                            checked={bundleFeatured}
                            onChange={(e) => setBundleFeatured(e.target.checked)}
                            className="h-4 w-4 accent-[#8E82FA]"
                          />
                          <span className={t.textPrimary}>Онцлох багц</span>
                        </label>
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <button
                        type="submit"
                        disabled={busyAction || uploadingBundleImage}
                        className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-4 py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-50 ${t.btnPrimary}`}
                      >
                        {editingBundleId ? (
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>{editingBundleId ? 'Өөрчлөлт хадгалах' : 'Багц нэмэх'}</span>
                      </button>
                      {editingBundleId && (
                        <button
                          type="button"
                          onClick={resetBundleForm}
                          className={`rounded-lg px-4 py-2.5 text-xs cursor-pointer ${t.btnSecondary}`}
                        >
                          Цуцлах
                        </button>
                      )}
                    </div>
                  </form>

                  {/* Configured Bundles List */}
                  <div className={`space-y-4 rounded-xl border p-6 lg:col-span-7 ${t.card}`}>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className={`text-sm font-semibold ${t.textPrimary}`}>
                        Бүртгэлтэй багц саналууд ({configuredBundles.length})
                      </h3>
                      <span className={`text-[11px] ${t.textMuted}`}>
                        Идэвхтэй: {activeBundleCount}
                      </span>
                    </div>

                    {configuredBundles.length === 0 ? (
                      <div className={`rounded-xl border border-dashed py-12 text-center ${t.borderSoft}`}>
                        <Layers className={`mx-auto h-8 w-8 ${t.textFaint}`} aria-hidden="true" />
                        <p className={`mt-2 text-xs font-medium ${t.textPrimary}`}>
                          Одоогоор багц санал үүсгээгүй байна
                        </p>
                        <p className={`mt-1 text-[11px] ${t.textFaint}`}>
                          Зүүн талын маягтаар анхны багцаа үүсгэвэл дэлгүүрт шууд харагдана.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {configuredBundles.map((bundle) => {
                          const evalRes = evaluateBundle(bundle, products);
                          const coverThumbs = evalRes.resolvedItems
                            .slice(0, 3)
                            .map((r) => r.product.imageUrl)
                            .filter((u): u is string => Boolean(u));

                          return (
                            <div
                              key={bundle.id}
                              className={`flex flex-col gap-4 rounded-xl border p-4 sm:flex-row sm:items-start sm:justify-between ${t.subCard}`}
                            >
                              <div className="flex min-w-0 flex-1 items-start gap-3.5">
                                {bundle.imageUrl ? (
                                  <img
                                    src={bundle.imageUrl}
                                    alt={bundle.name}
                                    loading="lazy"
                                    decoding="async"
                                    className="h-16 w-16 shrink-0 rounded-lg border border-white/10 object-cover"
                                  />
                                ) : coverThumbs.length > 0 ? (
                                  <div className="flex h-16 w-16 shrink-0 -space-x-3 overflow-hidden rounded-lg border border-white/10 bg-[#0d0c28] p-1">
                                    {coverThumbs.map((src, idx) => (
                                      <img
                                        key={`${bundle.id}-thumb-${idx}`}
                                        src={src}
                                        alt=""
                                        loading="lazy"
                                        decoding="async"
                                        className="h-full w-10 rounded object-cover ring-1 ring-[#0d0c28]"
                                      />
                                    ))}
                                  </div>
                                ) : (
                                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5">
                                    <Layers className="h-6 w-6 text-[#8F87F6]" aria-hidden="true" />
                                  </div>
                                )}

                                <div className="min-w-0 flex-1 space-y-1.5">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <h4 className={`text-sm font-semibold ${t.textPrimary}`}>
                                      {bundle.name}
                                    </h4>
                                    {bundle.featured && (
                                      <span className="inline-flex items-center gap-1 rounded bg-[#8E82FA]/20 px-1.5 py-0.5 text-[10px] font-medium text-[#D5D0FF]">
                                        <Star className="h-2.5 w-2.5" aria-hidden="true" />
                                        Онцлох
                                      </span>
                                    )}
                                    <span
                                      className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                        bundle.active && evalRes.available
                                          ? 'bg-emerald-500/15 text-emerald-300'
                                          : !bundle.active
                                          ? 'bg-white/10 text-[#A8A8CC]'
                                          : 'bg-amber-500/15 text-amber-300'
                                      }`}
                                    >
                                      {!bundle.active
                                        ? 'Зогссон'
                                        : evalRes.available
                                        ? 'Бэлэн'
                                        : 'Нөөц/Бараа дутуу'}
                                    </span>
                                  </div>

                                  {bundle.description && (
                                    <p className={`text-[11px] ${t.textMuted}`}>
                                      {bundle.description}
                                    </p>
                                  )}

                                  <div className="flex flex-wrap items-baseline gap-2.5">
                                    <span className={`font-mono-data text-sm font-semibold ${t.accentText}`}>
                                      {formatCurrency(bundle.bundlePrice)}
                                    </span>
                                    {evalRes.regularPrice > bundle.bundlePrice && (
                                      <>
                                        <span className={`font-mono-data text-xs line-through ${t.textFaint}`}>
                                          {formatCurrency(evalRes.regularPrice)}
                                        </span>
                                        <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono-data text-[10px] font-semibold text-emerald-300">
                                          -{evalRes.savingsPct}% ({formatCurrency(evalRes.savingsAmount)})
                                        </span>
                                      </>
                                    )}
                                  </div>

                                  <ul className={`flex flex-wrap gap-1.5 text-[11px] ${t.textMuted}`}>
                                    {bundle.items.map((item) => {
                                      const prod = productMap.get(item.productId);
                                      return (
                                        <li
                                          key={`${bundle.id}-${item.productId}`}
                                          className={`rounded border px-2 py-0.5 ${t.borderSoft} ${
                                            prod ? 'bg-white/5' : 'border-rose-500/30 bg-rose-950/30 text-rose-300'
                                          }`}
                                        >
                                          {item.quantity}× {prod ? prod.name : 'Устгагдсан бараа'}
                                        </li>
                                      );
                                    })}
                                  </ul>

                                  {!evalRes.available && bundle.active && evalRes.unavailableReason && (
                                    <p className="text-[11px] text-amber-300">
                                      {evalRes.unavailableReason}
                                    </p>
                                  )}
                                </div>
                              </div>

                              <div className="flex shrink-0 flex-wrap items-center gap-1.5 sm:flex-col sm:items-end">
                                <button
                                  type="button"
                                  disabled={busyAction}
                                  onClick={() => void handleToggleBundleActive(bundle.id)}
                                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                                    bundle.active
                                      ? 'border border-emerald-500/35 text-emerald-300 hover:bg-emerald-500/10'
                                      : t.btnSecondary
                                  }`}
                                >
                                  {bundle.active ? 'Идэвхтэй' : 'Идэвхжүүлэх'}
                                </button>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={busyAction}
                                    onClick={() => handleEditBundle(bundle)}
                                    aria-label={`${bundle.name} засах`}
                                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] cursor-pointer ${t.btnSecondary}`}
                                  >
                                    <Edit3 className="h-3 w-3" aria-hidden="true" />
                                    <span>Засах</span>
                                  </button>
                                  {confirmDeleteBundleId === bundle.id ? (
                                    <button
                                      type="button"
                                      disabled={busyAction}
                                      onClick={() => void handleDeleteBundle(bundle.id)}
                                      className="rounded-md bg-rose-500 px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer hover:bg-rose-600"
                                    >
                                      Батлах
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      disabled={busyAction}
                                      onClick={() => setConfirmDeleteBundleId(bundle.id)}
                                      aria-label={`${bundle.name} устгах`}
                                      className="rounded-md border border-rose-500/30 p-1.5 text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* PAGE CONTENT TEXT EDITOR TAB */}
          {activeTab === 'content' && (
            <form onSubmit={(e) => void handleSaveSiteContent(e)} className="space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className={`text-base font-semibold ${t.textPrimary}`}>
                    Веб хуудасны бүх текстийг тохируулах
                  </h2>
                  <p className={`mt-1 text-xs ${t.textMuted}`}>
                    Цэс, эхлэл хэсэг, цуглуулга, захиалах заавар, хэмжээний хуудас, сагс болон
                    захиалга хянагчийн бүх текстийг шууд шинэчилж хадгална уу.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {onEnterVisualEditor && (
                    <button
                      type="button"
                      onClick={onEnterVisualEditor}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#A9A0FF]/45 bg-[#5848F2]/20 px-3.5 py-2 text-xs font-semibold text-[#EFE0F7] hover:bg-[#5848F2]/35 transition-colors cursor-pointer"
                    >
                      <Move className="h-3.5 w-3.5 text-[#A9A0FF]" aria-hidden="true" />
                      <span>Вэб хуудас дээр шууд сонгож засах / зөөх</span>
                    </button>
                  )}
                  {lastDeletedAdminText && (
                    <button
                      type="button"
                      onClick={() => {
                        setContentForm((prev) => ({
                          ...prev,
                          [lastDeletedAdminText.key]: lastDeletedAdminText.text,
                        }));
                        adminFieldBaselineRef.current = {
                          key: lastDeletedAdminText.key,
                          text: lastDeletedAdminText.text,
                        };
                        setLastDeletedAdminText(null);
                      }}
                      title={`Сүүлд устгасан текстийг сэргээх: ${lastDeletedAdminText.text}`}
                      className={`inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/45 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 cursor-pointer`}
                    >
                      <Undo2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="max-w-[180px] truncate">
                        Сэргээх: &ldquo;{lastDeletedAdminText.text.trim()}&rdquo;
                      </span>
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={busyAction}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-5 py-2 text-xs font-semibold disabled:opacity-50 cursor-pointer ${t.btnPrimary}`}
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{busyAction ? 'Хадгалж байна...' : 'Бүх текстийг хадгалах'}</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className={`flex flex-wrap gap-1 rounded-lg border p-1 ${t.panel}`}>
                  {CONTENT_GROUPS.map((g) => {
                    const count =
                      g.id === 'all'
                        ? CONTENT_FIELDS.length
                        : CONTENT_FIELDS.filter((f) => f.group === g.id).length;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setContentGroup(g.id)}
                        className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                          contentGroup === g.id ? t.navActive : t.textMuted
                        }`}
                      >
                        {g.label} ({count})
                      </button>
                    );
                  })}
                </div>

                <div className="relative sm:w-64">
                  <Search
                    className={`pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 ${t.textFaint}`}
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={contentSearch}
                    onChange={(e) => setContentSearch(e.target.value)}
                    placeholder="Текст эсвэл хэсэг хайх..."
                    className={`w-full rounded-lg border py-2 pl-9 pr-3 text-xs ${t.input}`}
                  />
                </div>
              </div>

              {(contentGroup === 'all' || contentGroup === 'nav' || contentGroup === 'hero') && (() => {
                const previewCountdown = computeDropCountdown(
                  contentForm.dropBannerTargetIso,
                  countdownPreviewNow
                );
                const pad2 = (n: number) => String(Math.max(0, Math.floor(n))).padStart(2, '0');
                return (
                  <div className={`space-y-4 rounded-xl border p-5 ${t.card}`}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#8E82FA]/35 bg-[#5848F2]/15 text-[#A9A0FF]">
                          <Clock className="h-4 w-4" aria-hidden="true" />
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className={`text-sm font-semibold ${t.textPrimary}`}>
                              Хязгаарлагдмал нээлт / Хямдралын тоолуур (Drop Countdown)
                            </h3>
                            <span
                              className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                                dropBannerEnabledForm
                                  ? 'border border-emerald-400/35 bg-emerald-500/15 text-emerald-400'
                                  : `border ${t.borderSoft} ${t.textMuted}`
                              }`}
                            >
                              {dropBannerEnabledForm ? 'Идэвхтэй' : 'Унтраалттай'}
                            </span>
                          </div>
                          <p className={`mt-0.5 text-xs ${t.textMuted}`}>
                            Шинэ цувралын нээлт эсвэл богино хугацааны хямдралын тоолуурын баннерыг дэлгүүрийн дээд хэсэгт асааж, унтраана уу.
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={dropBannerEnabledForm}
                          disabled={busyAction}
                          onClick={() => {
                            const nextEnabled = !dropBannerEnabledForm;
                            const nextTargetIso =
                              nextEnabled && !contentForm.dropBannerTargetIso.trim()
                                ? new Date(Date.now() + 24 * 3600 * 1000).toISOString()
                                : contentForm.dropBannerTargetIso;
                            const nextContent: SiteContent = {
                              ...contentForm,
                              dropBannerEnabled: nextEnabled ? 'true' : 'false',
                              dropBannerTargetIso: nextTargetIso,
                            };
                            setContentForm(nextContent);
                            void handlePersistDropBanner(
                              nextContent,
                              nextEnabled
                                ? 'Тоолуурын баннер асаалаа — дэлгүүрт шууд харагдаж байна.'
                                : 'Тоолуурын баннер унтраалаа.'
                            );
                          }}
                          className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                            dropBannerEnabledForm
                              ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                              : `${t.btnSecondary}`
                          }`}
                        >
                          <span
                            className={`inline-block h-2 w-2 rounded-full ${
                              dropBannerEnabledForm ? 'bg-emerald-400' : 'bg-slate-500'
                            }`}
                            aria-hidden="true"
                          />
                          <span>{dropBannerEnabledForm ? 'Унтраах' : 'Асаах'}</span>
                        </button>

                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() => void handlePersistDropBanner(contentForm)}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold disabled:opacity-50 cursor-pointer ${t.btnPrimary}`}
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Хадгалах</span>
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                      <div>
                        <label
                          htmlFor="drop-banner-target"
                          className={`block text-[11px] font-medium ${t.textMuted}`}
                        >
                          Дуусах / Нээгдэх огноо ба цаг
                        </label>
                        <input
                          id="drop-banner-target"
                          type="datetime-local"
                          value={isoToDatetimeLocalInput(contentForm.dropBannerTargetIso)}
                          onChange={(e) =>
                            setContentForm((prev) => ({
                              ...prev,
                              dropBannerTargetIso: datetimeLocalInputToIso(e.target.value),
                            }))
                          }
                          className={`font-mono-data mt-1 w-full rounded-lg border px-3 py-2 text-xs ${t.input}`}
                        />
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {(
                            [
                              [6, '+6 цаг'],
                              [24, '+24 цаг'],
                              [72, '+3 өдөр'],
                              [168, '+7 өдөр'],
                            ] as const
                          ).map(([hrs, label]) => (
                            <button
                              key={hrs}
                              type="button"
                              onClick={() => applyDropPresetHours(hrs)}
                              className={`rounded border px-2 py-0.5 text-[11px] font-medium cursor-pointer ${t.btnSecondary}`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="drop-banner-badge"
                          className={`block text-[11px] font-medium ${t.textMuted}`}
                        >
                          Шошго (ж.нь: ХЯЗГААРЛАГДМАЛ НЭЭЛТ / FLASH SALE)
                        </label>
                        <input
                          id="drop-banner-badge"
                          type="text"
                          maxLength={60}
                          value={contentForm.dropBannerBadge}
                          onChange={(e) =>
                            setContentForm((prev) => ({
                              ...prev,
                              dropBannerBadge: e.target.value,
                            }))
                          }
                          className={`mt-1 w-full rounded-lg border px-3 py-2 text-xs ${t.input}`}
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="drop-banner-title"
                          className={`block text-[11px] font-medium ${t.textMuted}`}
                        >
                          Баннерын үндсэн гарчиг
                        </label>
                        <input
                          id="drop-banner-title"
                          type="text"
                          maxLength={160}
                          value={contentForm.dropBannerTitle}
                          onChange={(e) =>
                            setContentForm((prev) => ({
                              ...prev,
                              dropBannerTitle: e.target.value,
                            }))
                          }
                          className={`mt-1 w-full rounded-lg border px-3 py-2 text-xs ${t.input}`}
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="drop-banner-cta"
                          className={`block text-[11px] font-medium ${t.textMuted}`}
                        >
                          Товчны текст (хоосон орхивол нуугдана)
                        </label>
                        <input
                          id="drop-banner-cta"
                          type="text"
                          maxLength={60}
                          value={contentForm.dropBannerCtaLabel}
                          onChange={(e) =>
                            setContentForm((prev) => ({
                              ...prev,
                              dropBannerCtaLabel: e.target.value,
                            }))
                          }
                          className={`mt-1 w-full rounded-lg border px-3 py-2 text-xs ${t.input}`}
                        />
                      </div>

                      <div className="md:col-span-2">
                        <label
                          htmlFor="drop-banner-expired"
                          className={`block text-[11px] font-medium ${t.textMuted}`}
                        >
                          Хугацаа дуусахад харагдах мессеж
                        </label>
                        <input
                          id="drop-banner-expired"
                          type="text"
                          maxLength={180}
                          value={contentForm.dropBannerExpiredText}
                          onChange={(e) =>
                            setContentForm((prev) => ({
                              ...prev,
                              dropBannerExpiredText: e.target.value,
                            }))
                          }
                          className={`mt-1 w-full rounded-lg border px-3 py-2 text-xs ${t.input}`}
                        />
                      </div>
                    </div>

                    {/* Live Preview Strip */}
                    <div className="rounded-lg border border-[rgba(148,140,255,0.34)] bg-gradient-to-r from-[#090720] via-[#171244] to-[#090720] px-4 py-2.5 text-xs text-[#F2F0FA]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[10px] uppercase tracking-wider text-[#9B9BC2]">
                            Урьдчилсан харагдац:
                          </span>
                          {contentForm.dropBannerBadge.trim() && (
                            <span className="inline-flex items-center gap-1 rounded border border-[#A9A0FF]/45 bg-[#5848F2]/28 px-2 py-0.5 text-[10px] font-semibold text-[#EFE0F7]">
                              <Flame className="h-3 w-3 text-[#C2BAFF]" aria-hidden="true" />
                              {contentForm.dropBannerBadge.trim()}
                            </span>
                          )}
                          <span className="font-medium text-[#ECE9FF]">
                            {previewCountdown.valid && previewCountdown.expired
                              ? contentForm.dropBannerExpiredText.trim() ||
                                contentForm.dropBannerTitle.trim()
                              : contentForm.dropBannerTitle.trim()}
                          </span>
                        </div>
                        {previewCountdown.valid && !previewCountdown.expired ? (
                          <span className="font-mono-data tabular-nums font-semibold text-[#C2BAFF]">
                            {pad2(previewCountdown.days)}ө : {pad2(previewCountdown.hours)}ц :{' '}
                            {pad2(previewCountdown.minutes)}м : {pad2(previewCountdown.seconds)}с
                          </span>
                        ) : previewCountdown.valid && previewCountdown.expired ? (
                          <span className="text-[11px] font-semibold text-emerald-300">
                            Хугацаа дууссан (нээгдсэн төлөв)
                          </span>
                        ) : (
                          <span className="text-[11px] text-[#9B9BC2]">Огноо сонгоогүй байна</span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {(contentGroup === 'all' || contentGroup === 'nav') && (
                <div className={`space-y-4 rounded-xl border p-5 ${t.card}`}>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className={`text-sm font-semibold ${t.textPrimary}`}>
                        Instagram хуудас холбох
                      </h3>
                      <p className={`mt-0.5 text-xs ${t.textMuted}`}>
                        Эхлэл хэсэг (Hero) болон Хөл хэсэгт (Footer) харагдах Instagram хаяг ба холбоос.
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className={`block text-xs font-medium ${t.textMuted}`}>
                        Instagram нэр (Handle)
                      </label>
                      <input
                        type="text"
                        maxLength={60}
                        placeholder="@zyvesque"
                        value={contentForm.instagramHandle}
                        onChange={(e) => {
                          const handle = e.target.value;
                          const clean = handle.replace(/^@/, '').trim();
                          setContentForm((prev) => ({
                            ...prev,
                            instagramHandle: handle,
                            instagramUrl:
                              clean &&
                              (prev.instagramUrl === 'https://instagram.com/zyvesque' ||
                                prev.instagramUrl.startsWith('https://instagram.com/'))
                                ? `https://instagram.com/${clean}`
                                : prev.instagramUrl,
                          }));
                        }}
                        className={`mt-1.5 w-full rounded-lg border px-3 py-2 text-xs ${t.input}`}
                      />
                    </div>
                    <div>
                      <label className={`block text-xs font-medium ${t.textMuted}`}>
                        Instagram бүтэн холбоос (URL)
                      </label>
                      <input
                        type="url"
                        maxLength={200}
                        placeholder="https://instagram.com/zyvesque"
                        value={contentForm.instagramUrl}
                        onChange={(e) =>
                          setContentForm((prev) => ({ ...prev, instagramUrl: e.target.value }))
                        }
                        className={`mt-1.5 w-full rounded-lg border px-3 py-2 text-xs ${t.input}`}
                      />
                    </div>
                  </div>
                </div>
              )}

              {(contentGroup === 'all' || contentGroup === 'catalog') && (
                <div className={`space-y-4 rounded-xl border p-5 ${t.card}`}>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className={`text-sm font-semibold ${t.textPrimary}`}>
                        Цуглуулгын ангилал нэмэх ба хасах ({categoriesForm.length})
                      </h3>
                      <p className={`mt-0.5 text-xs ${t.textMuted}`}>
                        Дэлгүүрийн шүүлтүүрийн мөрөнд («Бүгд»-ийн ард) харагдах ангиллуудыг шууд нэмэх,
                        нэр солих болон устгах боломжтой.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={() =>
                          void persistCategories(categoriesForm, 'Ангиллын өөрчлөлт хадгалагдлаа.')
                        }
                        className={`inline-flex items-center gap-1 rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${t.btnPrimary}`}
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Ангилал хадгалах</span>
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      maxLength={60}
                      value={newCategoryLabel}
                      onChange={(e) => setNewCategoryLabel(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void handleAddCategory();
                        }
                      }}
                      placeholder="Шинэ ангиллын нэр (жишээ: Малгай, Цүнх)..."
                      className={`min-w-[220px] flex-1 rounded-lg border px-3 py-2 text-xs ${t.input}`}
                    />
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={() => void handleAddCategory()}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer ${t.btnPrimary}`}
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Нэмэх</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {categoriesForm.map((cat, idx) => (
                      <div
                        key={cat.id}
                        className={`flex items-center gap-2 rounded-lg border p-2.5 ${t.subCard}`}
                      >
                        <input
                          type="text"
                          maxLength={60}
                          aria-label={`${cat.label} ангиллын нэр`}
                          value={cat.label}
                          onChange={(e) =>
                            setCategoriesForm((prev) =>
                              prev.map((row) =>
                                row.id === cat.id ? { ...row, label: e.target.value } : row
                              )
                            )
                          }
                          className={`min-w-0 flex-1 rounded border px-2.5 py-1.5 text-xs font-medium ${t.input}`}
                        />
                        <button
                          type="button"
                          disabled={busyAction || idx === 0}
                          onClick={() => void handleMoveCategory(idx, -1)}
                          aria-label={`${cat.label} дээш зөөх`}
                          className={`rounded p-1 disabled:opacity-30 cursor-pointer ${t.btnSecondary}`}
                        >
                          <ArrowUp className="h-3 w-3" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={busyAction || idx === categoriesForm.length - 1}
                          onClick={() => void handleMoveCategory(idx, 1)}
                          aria-label={`${cat.label} доош зөөх`}
                          className={`rounded p-1 disabled:opacity-30 cursor-pointer ${t.btnSecondary}`}
                        >
                          <ArrowDown className="h-3 w-3" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() => void handleRemoveCategory(cat.id)}
                          aria-label={`${cat.label} ангилал устгах`}
                          className="rounded-md border border-rose-500/30 p-1.5 text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {(contentGroup === 'all' || contentGroup === 'sizing') && (
                <div className={`space-y-4 rounded-xl border p-5 ${t.card}`}>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className={`text-sm font-semibold ${t.textPrimary}`}>
                        Хэмжээний хүснэгтийн тоон үзүүлэлт засах
                      </h3>
                      <p className={`mt-0.5 text-xs ${t.textMuted}`}>
                        «Хэмжээ» хуудсанд харагдах өндөр болон жингийн хязгаарыг эндээс засаад дээрх Хадгалах товчийг дарна уу.
                      </p>
                    </div>
                  </div>

                  <div className={`inline-flex flex-wrap gap-1 rounded-lg border p-1 ${t.panel}`}>
                    {(
                      [
                        ['tops', 'Хүүди / Куртка'],
                        ['tees', 'Футболк'],
                        ['bottoms', 'Өмд'],
                        ['accessories', 'Аксессуар'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setSizeChartEditTab(id)}
                        className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                          sizeChartEditTab === id ? t.navActive : t.textMuted
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {sizeChartEditTab === 'accessories' ? (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div>
                        <label className={`block text-[11px] font-medium ${t.textMuted}`}>
                          Хэмжээний нэр
                        </label>
                        <input
                          type="text"
                          maxLength={60}
                          value={sizeChartsForm.accessorySizeLabel}
                          onChange={(e) =>
                            setSizeChartsForm((prev) => ({
                              ...prev,
                              accessorySizeLabel: e.target.value,
                            }))
                          }
                          className={`mt-1 w-full rounded-lg border px-3 py-1.5 text-xs ${t.input}`}
                        />
                      </div>
                      <div>
                        <label className={`block text-[11px] font-medium ${t.textMuted}`}>
                          Хүрээ (ж.нь: 55 – 61 см)
                        </label>
                        <input
                          type="text"
                          maxLength={60}
                          value={sizeChartsForm.accessoryRange}
                          onChange={(e) =>
                            setSizeChartsForm((prev) => ({
                              ...prev,
                              accessoryRange: e.target.value,
                            }))
                          }
                          className={`mt-1 w-full rounded-lg border px-3 py-1.5 text-xs ${t.input}`}
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <label className={`block text-[11px] font-medium ${t.textMuted}`}>
                          Нэмэлт тайлбар
                        </label>
                        <input
                          type="text"
                          maxLength={300}
                          value={sizeChartsForm.accessoryNote}
                          onChange={(e) =>
                            setSizeChartsForm((prev) => ({
                              ...prev,
                              accessoryNote: e.target.value,
                            }))
                          }
                          className={`mt-1 w-full rounded-lg border px-3 py-1.5 text-xs ${t.input}`}
                        />
                      </div>
                    </div>
                  ) : sizeChartEditTab === 'bottoms' ? (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className={`border-b ${t.borderSoft} ${t.textMuted}`}>
                            <th className="py-2 pr-2">Размер</th>
                            <th className="py-2 pr-2">Өндөр (см)</th>
                            <th className="py-2">Жин (кг)</th>
                          </tr>
                        </thead>
                        <tbody className={`divide-y ${t.divide}`}>
                          {sizeChartsForm.bottoms.map((row, idx) => (
                            <tr key={row.size}>
                              <td className="font-mono-data py-2 pr-2 font-semibold">{row.size}</td>
                              <td className="py-2 pr-2">
                                <input
                                  type="text"
                                  value={row.heightRange}
                                  onChange={(e) =>
                                    setSizeChartsForm((prev) => ({
                                      ...prev,
                                      bottoms: prev.bottoms.map((r, i) =>
                                        i === idx ? { ...r, heightRange: e.target.value } : r
                                      ),
                                    }))
                                  }
                                  className={`w-full max-w-[180px] rounded border px-2 py-1 text-xs ${t.input}`}
                                />
                              </td>
                              <td className="py-2">
                                <input
                                  type="text"
                                  value={row.weightRange}
                                  onChange={(e) =>
                                    setSizeChartsForm((prev) => ({
                                      ...prev,
                                      bottoms: prev.bottoms.map((r, i) =>
                                        i === idx ? { ...r, weightRange: e.target.value } : r
                                      ),
                                    }))
                                  }
                                  className={`w-full max-w-[160px] rounded border px-2 py-1 text-xs ${t.input}`}
                                />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    (() => {
                      const chartKey = sizeChartEditTab === 'tees' ? 'tees' : 'tops';
                      const rows = sizeChartsForm[chartKey];
                      return (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead>
                              <tr className={`border-b ${t.borderSoft} ${t.textMuted}`}>
                                <th className="py-2 pr-2">Размер</th>
                                <th className="py-2 pr-2">Өндөр (см)</th>
                                <th className="py-2">Жин (кг)</th>
                              </tr>
                            </thead>
                            <tbody className={`divide-y ${t.divide}`}>
                              {rows.map((row, idx) => (
                                <tr key={row.size}>
                                  <td className="font-mono-data py-2 pr-2 font-semibold">
                                    {row.size}
                                  </td>
                                  <td className="py-2 pr-2">
                                    <input
                                      type="text"
                                      value={row.heightRange}
                                      onChange={(e) =>
                                        setSizeChartsForm((prev) => ({
                                          ...prev,
                                          [chartKey]: prev[chartKey].map((r, i) =>
                                            i === idx ? { ...r, heightRange: e.target.value } : r
                                          ),
                                        }))
                                      }
                                      className={`w-full max-w-[180px] rounded border px-2 py-1 text-xs ${t.input}`}
                                    />
                                  </td>
                                  <td className="py-2">
                                    <input
                                      type="text"
                                      value={row.weightRange}
                                      onChange={(e) =>
                                        setSizeChartsForm((prev) => ({
                                          ...prev,
                                          [chartKey]: prev[chartKey].map((r, i) =>
                                            i === idx ? { ...r, weightRange: e.target.value } : r
                                          ),
                                        }))
                                      }
                                      className={`w-full max-w-[160px] rounded border px-2 py-1 text-xs ${t.input}`}
                                    />
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      );
                    })()
                  )}
                </div>
              )}

              <div className={`grid grid-cols-1 gap-5 rounded-xl border p-6 md:grid-cols-2 ${t.card}`}>
                {filteredContentFields.map((field) => (
                  <div
                    key={field.key}
                    className={field.multiline ? 'md:col-span-2' : undefined}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor={`sc-${field.key}`}
                        className={`text-xs font-medium ${t.textPrimary}`}
                      >
                        {field.label}
                      </label>
                      {hasVisibleText(contentForm[field.key]) ? (
                        <button
                          type="button"
                          onClick={() => {
                            const snap = createDeletedFieldSnapshot({
                              key: field.key,
                              label: field.label,
                              text: contentForm[field.key],
                            });
                            if (snap && snap.kind === 'field') {
                              setLastDeletedAdminText(snap);
                            }
                            adminFieldBaselineRef.current = null;
                            setContentForm((prev) => ({
                              ...prev,
                              [field.key]: '',
                            }));
                          }}
                          className="text-[11px] text-rose-400 hover:underline cursor-pointer"
                        >
                          Устгах
                        </button>
                      ) : lastDeletedAdminText?.key === field.key ? (
                        <button
                          type="button"
                          onClick={() => {
                            setContentForm((prev) => ({
                              ...prev,
                              [field.key]: lastDeletedAdminText.text,
                            }));
                            adminFieldBaselineRef.current = {
                              key: field.key,
                              text: lastDeletedAdminText.text,
                            };
                            setLastDeletedAdminText(null);
                          }}
                          className={`text-[11px] hover:underline cursor-pointer ${t.accentText}`}
                        >
                          Сэргээх
                        </button>
                      ) : null}
                    </div>
                    {field.multiline ? (
                      <textarea
                        id={`sc-${field.key}`}
                        rows={2}
                        maxLength={400}
                        value={contentForm[field.key]}
                        onFocus={() => {
                          const cur = contentForm[field.key];
                          adminFieldBaselineRef.current = hasVisibleText(cur)
                            ? { key: field.key, text: cur }
                            : null;
                        }}
                        onChange={(e) => {
                          const nextVal = e.target.value;
                          const prevVal = contentForm[field.key];
                          if (hasVisibleText(nextVal)) {
                            if (
                              !adminFieldBaselineRef.current ||
                              adminFieldBaselineRef.current.key !== field.key ||
                              nextVal.length >= adminFieldBaselineRef.current.text.length
                            ) {
                              adminFieldBaselineRef.current = { key: field.key, text: nextVal };
                            }
                          } else if (hasVisibleText(prevVal)) {
                            const remembered =
                              adminFieldBaselineRef.current?.key === field.key &&
                              hasVisibleText(adminFieldBaselineRef.current.text)
                                ? adminFieldBaselineRef.current.text
                                : prevVal;
                            const snap = createDeletedFieldSnapshot({
                              key: field.key,
                              label: field.label,
                              text: remembered,
                            });
                            if (snap && snap.kind === 'field') {
                              setLastDeletedAdminText(snap);
                            }
                            adminFieldBaselineRef.current = null;
                          }
                          setContentForm((prev) => ({ ...prev, [field.key]: nextVal }));
                        }}
                        className={`mt-1.5 w-full rounded-lg border px-3 py-2 text-xs leading-relaxed ${t.input}`}
                      />
                    ) : (
                      <input
                        id={`sc-${field.key}`}
                        type="text"
                        maxLength={400}
                        value={contentForm[field.key]}
                        onFocus={() => {
                          const cur = contentForm[field.key];
                          adminFieldBaselineRef.current = hasVisibleText(cur)
                            ? { key: field.key, text: cur }
                            : null;
                        }}
                        onChange={(e) => {
                          const nextVal = e.target.value;
                          const prevVal = contentForm[field.key];
                          if (hasVisibleText(nextVal)) {
                            if (
                              !adminFieldBaselineRef.current ||
                              adminFieldBaselineRef.current.key !== field.key ||
                              nextVal.length >= adminFieldBaselineRef.current.text.length
                            ) {
                              adminFieldBaselineRef.current = { key: field.key, text: nextVal };
                            }
                          } else if (hasVisibleText(prevVal)) {
                            const remembered =
                              adminFieldBaselineRef.current?.key === field.key &&
                              hasVisibleText(adminFieldBaselineRef.current.text)
                                ? adminFieldBaselineRef.current.text
                                : prevVal;
                            const snap = createDeletedFieldSnapshot({
                              key: field.key,
                              label: field.label,
                              text: remembered,
                            });
                            if (snap && snap.kind === 'field') {
                              setLastDeletedAdminText(snap);
                            }
                            adminFieldBaselineRef.current = null;
                          }
                          setContentForm((prev) => ({ ...prev, [field.key]: nextVal }));
                        }}
                        className={`mt-1.5 w-full rounded-lg border px-3 py-2 text-xs ${t.input}`}
                      />
                    )}
                  </div>
                ))}
                {filteredContentFields.length === 0 && (
                  <p className={`py-8 text-center text-xs md:col-span-2 ${t.textMuted}`}>
                    Хайлтад тохирох текст талбар олдсонгүй.
                  </p>
                )}
              </div>
            </form>
          )}

          {/* BANK ACCOUNT SETTINGS TAB */}
          {activeTab === 'bank' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <form
                onSubmit={(e) => void handleSaveBankConfig(e)}
                className={`space-y-4 rounded-xl border p-6 lg:col-span-7 ${t.card}`}
              >
                <div>
                  <h2 className={`text-base font-semibold ${t.textPrimary}`}>
                    Хүлээн авах банкны мэдээлэл
                  </h2>
                  <p className={`mt-1 text-xs ${t.textMuted}`}>
                    Zyvesque хэрэглэгчдэд Банкны шилжүүлгийн төлбөрийн цонхонд шууд харагдана.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="cfg-bank" className={`block text-xs ${t.textMuted}`}>
                      Банкны нэр
                    </label>
                    <input
                      id="cfg-bank"
                      type="text"
                      value={bankForm.bankName}
                      onChange={(e) => setBankForm((b) => ({ ...b, bankName: e.target.value }))}
                      className={`mt-1.5 w-full rounded-lg border px-3 py-2 text-xs ${t.input}`}
                    />
                  </div>
                  <div>
                    <label htmlFor="cfg-holder" className={`block text-xs ${t.textMuted}`}>
                      Хүлээн авагчийн нэр
                    </label>
                    <input
                      id="cfg-holder"
                      type="text"
                      value={bankForm.accountHolder}
                      onChange={(e) =>
                        setBankForm((b) => ({ ...b, accountHolder: e.target.value }))
                      }
                      className={`mt-1.5 w-full rounded-lg border px-3 py-2 text-xs ${t.input}`}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="cfg-acct" className={`block text-xs ${t.textMuted}`}>
                      Дансны / IBAN дугаар
                    </label>
                    <input
                      id="cfg-acct"
                      type="text"
                      value={bankForm.accountNumber}
                      onChange={(e) =>
                        setBankForm((b) => ({ ...b, accountNumber: e.target.value }))
                      }
                      className={`font-mono-data mt-1.5 w-full rounded-lg border px-3 py-2 text-xs ${t.input}`}
                    />
                  </div>
                  <div>
                    <label htmlFor="cfg-thresh" className={`block text-xs ${t.textMuted}`}>
                      Үнэгүй хүргэлтийн босго (₮)
                    </label>
                    <input
                      id="cfg-thresh"
                      type="number"
                      value={bankForm.freeShippingThreshold}
                      onChange={(e) =>
                        setBankForm((b) => ({
                          ...b,
                          freeShippingThreshold: Number(e.target.value),
                        }))
                      }
                      className={`font-mono-data mt-1.5 w-full rounded-lg border px-3 py-2 text-xs ${t.input}`}
                    />
                  </div>
                  <div>
                    <label htmlFor="cfg-fee" className={`block text-xs ${t.textMuted}`}>
                      Хүргэлтийн хураамж (₮)
                    </label>
                    <input
                      id="cfg-fee"
                      type="number"
                      value={bankForm.flatShippingFee}
                      onChange={(e) =>
                        setBankForm((b) => ({ ...b, flatShippingFee: Number(e.target.value) }))
                      }
                      className={`font-mono-data mt-1.5 w-full rounded-lg border px-3 py-2 text-xs ${t.input}`}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label htmlFor="cfg-expiry" className={`block text-xs ${t.textMuted}`}>
                        Төлөгдөөгүй захиалга автоматаар цуцлах хугацаа (минут)
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          { label: '15 мин', value: 15 },
                          { label: '30 мин', value: 30 },
                          { label: '60 мин', value: 60 },
                          { label: 'Унтраах', value: 0 },
                        ].map((preset) => {
                          const current = bankForm.orderExpiryMinutes ?? 30;
                          const active = current === preset.value;
                          return (
                            <button
                              key={preset.value}
                              type="button"
                              onClick={() =>
                                setBankForm((b) => ({ ...b, orderExpiryMinutes: preset.value }))
                              }
                              className={`rounded border px-2 py-0.5 text-[11px] font-medium cursor-pointer ${
                                active
                                  ? 'border-[#8E82FA] bg-[#8E82FA]/25 text-[#F2F0FA]'
                                  : 'border-white/15 bg-white/5 text-[#9BA2B8] hover:text-white'
                              }`}
                            >
                              {preset.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <input
                      id="cfg-expiry"
                      type="number"
                      min={0}
                      max={1440}
                      value={bankForm.orderExpiryMinutes ?? 30}
                      onChange={(e) =>
                        setBankForm((b) => ({
                          ...b,
                          orderExpiryMinutes: Math.min(
                            1440,
                            Math.max(0, Math.floor(Number(e.target.value) || 0))
                          ),
                        }))
                      }
                      className={`font-mono-data mt-1.5 w-full rounded-lg border px-3 py-2 text-xs ${t.input}`}
                    />
                    <p className={`mt-1 text-[11px] ${t.textFaint}`}>
                      Захиалга үүсэхэд барааны нөөц шууд хадгалагдаж, энэ хугацаанд баталгаажаагүй бол захиалга автоматаар цуцлагдан нөөц буцаагдана (0 бол унтраана).
                    </p>
                  </div>
                </div>

                <div>
                  <label htmlFor="cfg-inst" className={`block text-xs ${t.textMuted}`}>
                    Хэрэглэгчид харагдах шилжүүлгийн заавар
                  </label>
                  <textarea
                    id="cfg-inst"
                    rows={3}
                    value={bankForm.transferInstructions}
                    onChange={(e) =>
                      setBankForm((b) => ({ ...b, transferInstructions: e.target.value }))
                    }
                    className={`mt-1.5 w-full rounded-lg border px-3 py-2 text-xs leading-relaxed ${t.input}`}
                  />
                </div>

                <button
                  type="submit"
                  disabled={busyAction}
                  className={`rounded-lg px-5 py-2.5 text-xs font-semibold cursor-pointer ${t.btnPrimary}`}
                >
                  Банкны тохиргоо хадгалах
                </button>
              </form>

              <div className="space-y-6 lg:col-span-5">
                <div className={`rounded-xl border p-6 ${t.card}`}>
                  <p className={`text-xs font-semibold ${t.accentText}`}>
                    Төлбөрийн цонхонд харагдах байдал
                  </p>
                  <div className={`mt-4 rounded-xl border p-4 ${t.subCard}`}>
                    <div className={`flex items-center gap-2 text-xs font-semibold ${t.accentText}`}>
                      <Landmark className="h-4 w-4" aria-hidden="true" />
                      <span>Хүлээн авах банкны данс</span>
                    </div>
                    <p className={`mt-2 text-xs leading-relaxed ${t.textMuted}`}>
                      {bankForm.transferInstructions}
                    </p>
                    <dl className={`mt-4 space-y-2 border-t pt-3 text-xs ${t.borderSoft}`}>
                      <div className="flex justify-between">
                        <dt className={t.textMuted}>Банк</dt>
                        <dd className={t.textPrimary}>{bankForm.bankName}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className={t.textMuted}>Хүлээн авагч</dt>
                        <dd className={t.textPrimary}>{bankForm.accountHolder}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className={t.textMuted}>Дансны дугаар</dt>
                        <dd className={`font-mono-data ${t.accentText}`}>{bankForm.accountNumber}</dd>
                      </div>
                    </dl>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* OWNER SECURITY & ACCESS TAB */}
          {activeTab === 'access' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className={`space-y-4 rounded-xl border p-6 lg:col-span-6 ${t.card}`}>
                <h2 className={`text-base font-semibold ${t.textPrimary}`}>
                  Эзэмшигчийн аюулгүй байдлын мэдээлэл
                </h2>
                <dl className="space-y-3 text-xs">
                  <div className={`flex items-center justify-between border-b pb-3 ${t.borderSoft}`}>
                    <dt className={t.textMuted}>Үндсэн эзэмшигчийн эрх</dt>
                    <dd className="text-right text-emerald-300">Хамгаалагдсан (Нууцлагдсан)</dd>
                  </div>
                  <div className={`flex items-center justify-between border-b pb-3 ${t.borderSoft}`}>
                    <dt className={t.textMuted}>Таны одоогийн Firebase UID</dt>
                    <dd className="flex items-center gap-2">
                      <span className={`font-mono-data ${t.textPrimary}`}>{user?.uid}</span>
                      {user?.uid && (
                        <button
                          type="button"
                          onClick={() => handleCopy('uid', user.uid)}
                          aria-label="Firebase UID хуулах"
                          className={`rounded p-1 cursor-pointer ${t.btnSecondary}`}
                        >
                          {copiedKey === 'uid' ? (
                            <Check className="h-3 w-3 text-emerald-500" aria-hidden="true" />
                          ) : (
                            <Copy className="h-3 w-3" aria-hidden="true" />
                          )}
                        </button>
                      )}
                    </dd>
                  </div>
                  <div className={`flex items-center justify-between border-b pb-3 ${t.borderSoft}`}>
                    <dt className={t.textMuted}>Шууд админ холбоос</dt>
                    <dd className={`font-mono-data ${t.textPrimary}`}>/admin</dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className={t.textMuted}>Firestore дүрмийн хамгаалалт</dt>
                    <dd className="text-emerald-300">
                      Зөвхөн баталгаажсан админ
                    </dd>
                  </div>
                </dl>
              </div>

              <div className={`space-y-4 rounded-xl border p-6 lg:col-span-6 ${t.card}`}>
                <h2 className={`text-base font-semibold ${t.textPrimary}`}>
                  Итгэмжлэгдсэн админ UID-ууд (/admins)
                </h2>
                <p className={`text-xs ${t.textMuted}`}>
                  Үндсэн эзэмшигчийн эрх системд хамгаалагдсан байна. Хэрэв хүсвэл доорх хэсэгт
                  баталгаажсан өөр Google UID нэмж админ эрх олгоно уу.
                </p>

                <form
                  onSubmit={(e) => void handleAddAdminSubmit(e)}
                  className="grid grid-cols-1 gap-3 sm:grid-cols-3"
                >
                  <input
                    type="text"
                    placeholder="Firebase UID"
                    value={newAdminUid}
                    onChange={(e) => setNewAdminUid(e.target.value)}
                    className={`font-mono-data rounded-lg border px-3 py-2 text-xs ${t.input}`}
                  />
                  <input
                    type="email"
                    placeholder="staff@zyvesque.com"
                    value={newAdminEmail}
                    onChange={(e) => setNewAdminEmail(e.target.value)}
                    className={`rounded-lg border px-3 py-2 text-xs ${t.input}`}
                  />
                  <div className="flex gap-2">
                    <select
                      value={newAdminRole}
                      onChange={(e) => setNewAdminRole(e.target.value as 'admin' | 'owner')}
                      className={`rounded-lg border px-2 py-2 text-xs ${t.input}`}
                    >
                      <option value="admin">Админ</option>
                      <option value="owner">Эзэмшигч</option>
                    </select>
                    <button
                      type="submit"
                      disabled={busyAction}
                      className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold cursor-pointer ${t.btnPrimary}`}
                    >
                      Нэмэх
                    </button>
                  </div>
                </form>

                <ul className={`divide-y text-xs ${t.divide}`}>
                  {adminUsers.map((rec) => (
                    <li key={rec.uid} className="flex items-center justify-between py-3">
                      <div>
                        <p className={`font-medium ${t.textPrimary}`}>{rec.email}</p>
                        <p className={`font-mono-data text-[11px] ${t.textMuted}`}>
                          {rec.uid} · {rec.role === 'owner' ? 'Эзэмшигч' : 'Админ'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void onRemoveAdminUser(rec.uid)}
                        className="rounded-md border border-rose-500/35 px-2.5 py-1 text-[11px] text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                      >
                        Эрх цуцлах
                      </button>
                    </li>
                  ))}
                  {adminUsers.length === 0 && (
                    <li className={`py-4 text-xs ${t.textMuted}`}>
                      Нэмэлт итгэмжлэгдсэн админ бүртгэгдээгүй байна. Одоогоор зөвхөн үндсэн
                      эзэмшигчийн эрх идэвхтэй байна.
                    </li>
                  )}
                </ul>
              </div>

              <div className={`space-y-4 rounded-xl border p-6 lg:col-span-12 ${t.card}`}>
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className={`text-base font-semibold ${t.textPrimary}`}>
                      Мэдээллийн сангийн нөөц ба шилжүүлэг (JSON)
                    </h2>
                    <p className={`mt-1 text-xs ${t.textMuted}`}>
                      Вэбийн бүх текст, ангилал, хэмжээний хүснэгт, банкны тохиргоо болон бараануудыг
                      нөөцөлж хадгалах эсвэл өөр Firebase төсөл рүү шилжүүлэхдээ нэг дарж сэргээнэ.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={handleExportStoreBackup}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-medium cursor-pointer ${t.btnSecondary}`}
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Бүрэн нөөц татах (JSON)</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={() => backupFileInputRef.current?.click()}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs cursor-pointer ${t.btnPrimary}`}
                    >
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Нөөц файлаас сэргээх</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
        </div>
      </div>
    </div>

    {/* 2.2 Printable Packing Slip / Batch Courier Labels Modal */}
    {printableOrders.length > 0 && (() => {
      const isOrderRural = (ord: Order) => {
        const cityLower = ord.city.trim().toLowerCase();
        return (
          !cityLower.includes('улаанбаатар') &&
          !cityLower.includes('ulaanbaatar') &&
          cityLower !== 'ub' &&
          cityLower !== 'уб'
        );
      };

      const buildSlipText = (ord: Order) => {
        const rural = isOrderRural(ord);
        return [
          `ZYVESQUE · ${ord.orderNumber} (${rural ? 'ОРОН НУТАГ' : 'УЛААНБААТАР'})`,
          `Хүлээн авагч: ${ord.customerName}`,
          `Утас: ${ord.customerPhone}`,
          `Хаяг: ${ord.shippingAddress}, ${ord.city}`,
          'Бараа:',
          ...ord.items.map((it) => `- ${it.quantity}x ${it.name} (${it.size})`),
          `Нийт дүн: ${formatCurrency(ord.total)} (${getOrderStatusLabel(ord.status, contentForm)})`,
        ].join('\n');
      };

      const allSlipText = printableOrders.map(buildSlipText).join('\n\n────────────────────\n\n');

      const renderSlipCard = (ord: Order, isPrintSheet = false) => {
        const isRural = isOrderRural(ord);
        return (
          <div
            key={ord.id}
            className={`rounded-lg border-2 border-slate-900 bg-white p-6 text-slate-900 ${
              isPrintSheet ? 'print:break-after-page last:print:break-after-auto' : ''
            }`}
          >
            <div className="flex items-start justify-between border-b-2 border-slate-900 pb-4">
              <div>
                <p className="text-xl font-bold tracking-widest">ZYVESQUE</p>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                  ХҮРГЭЛТИЙН ШОШГО &amp; ПАДААН
                </p>
              </div>
              <div className="text-right">
                <span className="inline-block rounded border border-slate-900 bg-slate-900 px-2.5 py-0.5 text-[11px] font-bold text-white">
                  {isRural ? 'ОРОН НУТАГ' : 'УЛААНБААТАР ХОТ'}
                </span>
                <p className="font-mono-data mt-1 text-sm font-bold">{ord.orderNumber}</p>
                <p className="font-mono-data text-[11px] text-slate-600">
                  {new Date(ord.createdAtMs).toLocaleDateString()}
                </p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 border-b border-slate-300 pb-4 sm:grid-cols-2">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  ХҮЛЭЭН АВАГЧ
                </p>
                <p className="mt-1 text-base font-bold">{ord.customerName}</p>
                <p className="font-mono-data text-base font-bold">{ord.customerPhone}</p>
                <p className="text-xs text-slate-600">{ord.customerEmail}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  ХҮРГЭЛТИЙН ХАЯГ
                </p>
                <p className="mt-1 text-sm font-semibold">{ord.city}</p>
                <p className="text-xs leading-relaxed text-slate-800">
                  {ord.shippingAddress}
                  {ord.postalCode && ord.postalCode !== '00000' ? ` (${ord.postalCode})` : ''}
                </p>
              </div>
            </div>

            <table className="mt-4 w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-300 text-[10px] uppercase tracking-wider text-slate-600">
                  <th className="py-1.5">Загвар / SKU</th>
                  <th className="py-1.5">Размер</th>
                  <th className="py-1.5 text-center">Тоо</th>
                  <th className="py-1.5 text-right">Дүн</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {ord.items.map((item, idx) => (
                  <tr key={`${item.sku}-${idx}`}>
                    <td className="py-2 font-medium">
                      {item.name}{' '}
                      <span className="font-mono-data text-[10px] text-slate-500">
                        ({item.sku})
                      </span>
                    </td>
                    <td className="font-mono-data py-2 font-bold">{item.size}</td>
                    <td className="font-mono-data py-2 text-center font-bold">{item.quantity}</td>
                    <td className="font-mono-data py-2 text-right">
                      {formatCurrency(item.unitPrice * item.quantity)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="mt-4 flex flex-col justify-between gap-3 border-t-2 border-slate-900 pt-3 sm:flex-row sm:items-end">
              <div className="text-xs text-slate-700">
                <p>
                  Төлбөр: <strong>{getOrderStatusLabel(ord.status, contentForm)}</strong>
                </p>
                <p className="font-mono-data text-[11px] text-slate-600">
                  Утга: {ord.bankTransferRef} ({ord.senderBankName})
                </p>
                {(ord.transferNote || ord.adminNotes) && (
                  <p className="mt-1 text-[11px]">
                    Тэмдэглэл: {ord.adminNotes ?? ord.transferNote}
                  </p>
                )}
              </div>
              <div className="text-right text-xs">
                <p>
                  Хүргэлт:{' '}
                  {ord.shippingFee === 0 ? 'Үнэгүй' : formatCurrency(ord.shippingFee)}
                </p>
                <p className="font-mono-data text-base font-bold">
                  Нийт: {formatCurrency(ord.total)}
                </p>
              </div>
            </div>
          </div>
        );
      };

      const isBatch = printableOrders.length > 1;

      return (
        <>
          {/* On-screen preview modal */}
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Хүргэлтийн шошго хэвлэх"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md print:hidden"
          >
            <div className="admin-glass flex max-h-[90vh] w-full max-w-2xl flex-col space-y-4 rounded-xl border border-[rgba(154,146,255,0.28)] p-5 shadow-2xl">
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-white">
                  {isBatch
                    ? `Бөөнөөр шошго хэвлэх · ${printableOrders.length} захиалга`
                    : `Хүргэлтийн шошго · ${printableOrders[0].orderNumber}`}
                </h3>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopy('slip', allSlipText)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${t.btnSecondary}`}
                  >
                    {copiedKey === 'slip' ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>
                      {copiedKey === 'slip'
                        ? 'Хуулагдлаа'
                        : isBatch
                        ? `Бүх шошго хуулах (${printableOrders.length})`
                        : 'Курьерт хуулах'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${t.btnPrimary}`}
                  >
                    <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isBatch ? `Бүгдийг хэвлэх (${printableOrders.length})` : 'Хэвлэх'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrintableOrders([])}
                    aria-label="Цонх хаах"
                    className={`rounded-lg p-1.5 cursor-pointer ${t.btnSecondary}`}
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
              <div className="flex-1 space-y-4 overflow-y-auto pr-1">
                {printableOrders.map((ord) => renderSlipCard(ord, false))}
              </div>
            </div>
          </div>

          {/* Print-only clean sheet (1 packing label per page) */}
          <div className="hidden print:block">
            {printableOrders.map((ord) => renderSlipCard(ord, true))}
          </div>
        </>
      );
    })()}
    </>
  );
};
