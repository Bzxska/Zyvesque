export type ProductCategory = string;

export type ProductSortOption =
  | 'featured'
  | 'price_desc'
  | 'price_asc'
  | 'newest'
  | 'oldest';

export interface StoreCategory {
  id: string;
  label: string;
}

export interface StoreCollection {
  id: string;
  name: string;
  kicker?: string;
  subtitle?: string;
  active: boolean;
}
export type GarmentType = 'hoodie' | 'tee' | 'jacket' | 'cargo' | 'cap' | 'beanie';
export type MotifType = 'spike' | 'chain' | 'fluid' | 'reticle' | 'orb' | 'crest';
export type OrderStatus = 'pending_verification' | 'verified' | 'shipped' | 'cancelled';

export interface TextOffset {
  x: number;
  y: number;
}

export type TextFontFamily = 'sans' | 'display' | 'script' | 'mono';

export interface TextStyleOverride {
  font?: TextFontFamily;
  fontSize?: number;
}

export interface CustomTextBlock {
  id: string;
  view: 'store' | 'collection' | 'sizing';
  text: string;
  x: number;
  y: number;
  font?: TextFontFamily;
  fontSize?: number;
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  category: ProductCategory;
  price: number;
  description: string;
  fabricSpec: string;
  motifType: MotifType;
  garmentType: GarmentType;
  sizes: string[];
  stock: number;
  sizeStock?: Record<string, number>;
  unlimitedStock?: boolean;
  featured?: boolean;
  displayOrder?: number;
  dropTag?: string;
  collectionId?: string;
  releaseAt?: string;
  restockAt?: string;
  imageUrl?: string;
  galleryUrls?: string[];
  customSizeChart?: ProductCustomSizeChart;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CartItem {
  productId: string;
  sku: string;
  name: string;
  category: ProductCategory;
  garmentType: GarmentType;
  motifType: MotifType;
  imageUrl?: string;
  size: string;
  unitPrice: number;
  quantity: number;
  originalUnitPrice?: number;
  bundleId?: string;
  bundleName?: string;
  bundleInstanceId?: string;
}

export interface ProductBundleItem {
  productId: string;
  quantity: number;
}

export interface ProductBundle {
  id: string;
  name: string;
  description?: string;
  bundlePrice: number;
  items: ProductBundleItem[];
  imageUrl?: string;
  featured?: boolean;
  active: boolean;
}

export interface OrderItem {
  productId: string;
  sku: string;
  name: string;
  category: ProductCategory;
  size: string;
  unitPrice: number;
  quantity: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  city: string;
  postalCode: string;
  items: OrderItem[];
  itemsCount: number;
  subtotal: number;
  discountAmount?: number;
  promoCode?: string;
  shippingFee: number;
  total: number;
  paymentMethod: 'bank_transfer';
  bankTransferRef: string;
  senderBankName: string;
  senderAccountName: string;
  transferNote?: string;
  status: OrderStatus;
  stockDeducted?: boolean;
  paymentExpiresAt?: string;
  adminNotes?: string;
  verifiedBy?: string;
  createdAtMs: number;
  updatedAtMs: number;
  isDemo?: boolean;
}

export interface PublicOrderStatus {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  itemsCount: number;
  itemsSummary: string[];
  total: number;
  paymentExpiresAt?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface TopSizeRow {
  size: string;
  heightRange: string;
  weightRange: string;
  chestCm: number;
  shoulderCm: number;
  lengthCm: number;
  sleeveCm: number;
}

export interface BottomSizeRow {
  size: string;
  heightRange: string;
  weightRange: string;
  waistCm: number;
  lengthCm: number;
  thighCm: number;
}

export interface ProductCustomSizeChart {
  mode: 'tops' | 'bottoms' | 'accessories';
  tops?: TopSizeRow[];
  bottoms?: BottomSizeRow[];
  accessorySizeLabel?: string;
  accessoryRange?: string;
  accessoryNote?: string;
}

export interface StoreSizeCharts {
  tops: TopSizeRow[];
  tees: TopSizeRow[];
  bottoms: BottomSizeRow[];
  accessorySizeLabel: string;
  accessoryRange: string;
  accessoryNote: string;
}

export interface SiteContent {
  navCollection: string;
  navSizing: string;
  navLookbook: string;
  navTracker: string;
  navAdmin: string;
  navCartLabel: string;
  footerTagline: string;
  instagramHandle: string;
  instagramUrl: string;

  heroSeasonTag: string;
  heroTitlePrefix: string;
  heroTitleHighlight: string;
  heroTitleScript: string;
  heroSubtitle: string;
  heroPrimaryCta: string;
  heroSecondaryCta: string;
  heroTrust1: string;
  heroTrust2: string;
  heroTrust3: string;
  heroRightLabel: string;
  heroShowcaseFooter: string;
  heroRightTag: string;
  heroRightNote: string;
  spec1Label: string;
  spec1Value: string;
  spec2Label: string;
  spec2Value: string;
  spec3Label: string;
  spec3Value: string;
  spec4Label: string;
  spec4Value: string;

  featuredKicker: string;
  featuredTitle: string;
  featuredScript: string;
  featuredViewAllLabel: string;
  featuredRemainingPrefix: string;
  featuredRemainingSuffix: string;

  collectionKicker: string;
  collectionTitle: string;
  collectionScript: string;
  collectionSubtitle: string;
  collectionBackHomeLabel: string;
  collectionCountPrefix: string;
  collectionResultPrefix: string;
  collectionSearchPlaceholder: string;
  collectionAllCategoryLabel: string;
  collectionEmptyTitle: string;
  collectionEmptyHint: string;
  collectionClearFilterBtn: string;
  categoryOuterwearLabel: string;
  categoryHoodiesLabel: string;
  categoryTeesLabel: string;
  categoryBottomsLabel: string;
  categoryAccessoriesLabel: string;
  productDetailBtn: string;
  productAddBtn: string;
  productOutOfStockLabel: string;
  productStockLeftSuffix: string;

  lookbookKicker: string;
  lookbookTitle: string;
  lookbookScript: string;
  lookbookIntro: string;
  lookbookRuralNotice: string;
  lookbookStep1Title: string;
  lookbookStep1Body: string;
  lookbookStep2Title: string;
  lookbookStep2Body: string;
  lookbookStep3Title: string;
  lookbookStep3Body: string;
  guideStep1Badge: string;
  guideStep1CardTitle: string;
  guideStep1CardNote: string;
  guideStep2Badge: string;
  guideStep2BankLabel: string;
  guideStep2AccountLabel: string;
  guideStep2HolderLabel: string;
  guideStep2MemoTitle: string;
  guideStep2MemoExample: string;
  guideStep2MemoHint: string;
  guideStep2FooterLeft: string;
  guideStep2FooterRight: string;
  guideStep3Badge: string;
  guideStep3Check1: string;
  guideStep3Check2: string;
  guideStep3CardNote: string;

  sizingKicker: string;
  sizingTitle: string;
  sizingScript: string;
  sizingSubtitle: string;
  sizingBackHomeLabel: string;
  sizingBadge: string;
  sizingCalcTitle: string;
  sizingCalcSubtitle: string;
  sizingHeightLabel: string;
  sizingWeightLabel: string;
  sizingGarmentPickTitle: string;
  sizingResultKicker: string;
  sizingResultLabel: string;
  sizingAddSizeCtaSuffix: string;
  sizingInspectBtn: string;
  sizingChartKicker: string;
  sizingChartTitle: string;
  sizingTabTops: string;
  sizingTabTees: string;
  sizingTabBottoms: string;
  sizingTabAccessories: string;

  productModalFabricLabel: string;
  productModalStockLabel: string;
  productModalSizeLabel: string;
  productModalCalcLinkLabel: string;
  productModalDeliveryNote: string;

  cartTitle: string;
  cartEmptyTitle: string;
  cartEmptyBody: string;
  cartEmptyCta: string;
  cartCheckoutTitle: string;
  cartBankCardTitle: string;
  checkoutMemoTitle: string;
  checkoutMemoBody: string;
  cartShippingSectionTitle: string;
  cartTransferSectionTitle: string;
  cartMemoConfirmText: string;
  cartSubtotalLabel: string;
  cartShippingLabel: string;
  cartFreeShippingLabel: string;
  cartTotalLabel: string;
  cartProceedBtn: string;
  cartReceiptTitle: string;
  cartReceiptBadge: string;
  cartReceiptTrackBtn: string;
  cartReceiptContinueBtn: string;
  noRefundPolicyTitle: string;
  noRefundPolicyText: string;
  returnPolicyEligibilityTitle: string;
  returnPolicyEligibilityBody: string;
  returnPolicyNonReturnableTitle: string;
  returnPolicyNonReturnableBody: string;
  returnPolicyContactTitle: string;
  returnPolicyContactBody: string;

  trackerTitle: string;
  trackerGuestSubtitle: string;
  trackerSearchPlaceholder: string;
  trackerLoginBtn: string;
  trackerEmptyTitle: string;
  trackerEmptyBody: string;

  statusPendingLabel: string;
  statusVerifiedLabel: string;
  statusShippedLabel: string;
  statusCancelledLabel: string;

  dropBannerEnabled: string;
  dropBannerBadge: string;
  dropBannerTitle: string;
  dropBannerTargetIso: string;
  dropBannerCtaLabel: string;
  dropBannerExpiredText: string;
}

export interface ProductCardDisplay {
  showCategory: boolean;
  showFabricSpec: boolean;
  showPrice: boolean;
  showStock: boolean;
  showAddButton: boolean;
}

export interface StoreConfig {
  bankName: string;
  accountHolder: string;
  accountNumber: string;
  transferInstructions: string;
  currency: string;
  freeShippingThreshold: number;
  flatShippingFee: number;
  orderExpiryMinutes?: number;
  frontPageProductLimit?: number;
  productCardDisplay?: Partial<ProductCardDisplay>;
  categories?: StoreCategory[];
  collections?: StoreCollection[];
  bundles?: ProductBundle[];
  sizeCharts?: StoreSizeCharts;
  siteContent?: Partial<SiteContent>;
  textOffsets?: Record<string, TextOffset>;
  textStyles?: Record<string, TextStyleOverride>;
  customTexts?: CustomTextBlock[];
}

export interface CheckoutFormInput {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  city: string;
  postalCode: string;
  bankTransferRef: string;
  senderBankName: string;
  senderAccountName: string;
  transferNote: string;
}

export type CheckoutFieldErrors = Partial<Record<keyof CheckoutFormInput, string>>;

export interface SalesMetrics {
  totalOrders: number;
  grossRevenue: number;
  verifiedRevenue: number;
  pendingRevenue: number;
  pendingCount: number;
  verifiedCount: number;
  shippedCount: number;
  cancelledCount: number;
  averageOrderValue: number;
  categoryBreakdown: Array<{
    category: ProductCategory;
    revenue: number;
    units: number;
  }>;
}

export interface TopProductStat {
  sku: string;
  name: string;
  units: number;
  revenue: number;
}

export interface AdminUserRecord {
  uid: string;
  email: string;
  role: 'admin' | 'owner';
  addedAtMs: number;
}

export type ProductCostMap = Record<string, number>;

export interface UnitProfitStats {
  sellingPrice: number;
  costPrice: number | null;
  unitProfit: number | null;
  marginPct: number | null;
}

export interface ProductProfitStat {
  productId: string;
  sku: string;
  name: string;
  category: ProductCategory;
  sellingPrice: number;
  costPrice: number | null;
  unitProfit: number | null;
  marginPct: number | null;
  unitsSold: number;
  netRevenue: number;
  totalCost: number;
  realizedProfit: number;
  realizedMarginPct: number | null;
  hasMissingCostSale: boolean;
  stock: number;
  potentialProfit: number | null;
}

export interface ProfitMetrics {
  totalOrders: number;
  netRevenue: number;
  trackedRevenue: number;
  untrackedRevenue: number;
  totalDiscounts: number;
  totalCost: number;
  grossProfit: number;
  marginPct: number;
  missingCostUnits: number;
  missingCostProductCount: number;
  inventorySellingValue: number;
  inventoryCostValue: number;
  inventoryPotentialProfit: number;
  inventoryTrackedProducts: number;
  byProduct: ProductProfitStat[];
}


