import {
  DEFAULT_SITE_CONTENT,
  DEFAULT_STORE_CATEGORIES,
  DEFAULT_STORE_SIZE_CHARTS,
} from '../data/seedCatalog';
import type {
  BottomSizeRow,
  CartItem,
  CheckoutFieldErrors,
  CheckoutFormInput,
  CustomTextBlock,
  Order,
  OrderStatus,
  Product,
  ProductCategory,
  ProductCostMap,
  ProductCustomSizeChart,
  ProductProfitStat,
  ProfitMetrics,
  PromoCode,
  SalesMetrics,
  SiteContent,
  StoreCategory,
  StoreConfig,
  StoreSizeCharts,
  TextFontFamily,
  TextOffset,
  TextStyleOverride,
  TopProductStat,
  TopSizeRow,
  UnitProfitStats,
} from '../types/store';

export type { BottomSizeRow, ProductCustomSizeChart, TopSizeRow };

export interface StoreBackupSnapshot {
  version: 1;
  savedAt: string;
  projectId?: string;
  databaseId?: string;
  storeConfig: StoreConfig;
  products: Product[];
  productCosts?: Record<string, number>;
}

const STORE_CONFIG_CACHE_PREFIX = 'zyvesque_store_config_v1:';
const LAST_BACKUP_SNAPSHOT_KEY = 'zyvesque_last_store_backup_v1';

export function loadCachedStoreConfig(
  projectId: string,
  databaseId: string
): StoreConfig | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(
      `${STORE_CONFIG_CACHE_PREFIX}${projectId}:${databaseId}`
    );
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoreConfig;
    if (!parsed || typeof parsed !== 'object' || typeof parsed.bankName !== 'string') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveCachedStoreConfig(
  projectId: string,
  databaseId: string,
  config: StoreConfig
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      `${STORE_CONFIG_CACHE_PREFIX}${projectId}:${databaseId}`,
      JSON.stringify(config)
    );
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function loadLastStoreBackup(): StoreBackupSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LAST_BACKUP_SNAPSHOT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoreBackupSnapshot;
    if (!parsed || typeof parsed !== 'object' || !parsed.storeConfig) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveLastStoreBackup(snapshot: StoreBackupSnapshot): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LAST_BACKUP_SNAPSHOT_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function mergeSiteContent(partial?: Partial<SiteContent> | null): SiteContent {
  if (!partial) return DEFAULT_SITE_CONTENT;
  const merged: SiteContent = { ...DEFAULT_SITE_CONTENT };
  for (const key of Object.keys(DEFAULT_SITE_CONTENT) as Array<keyof SiteContent>) {
    const val = partial[key];
    if (typeof val === 'string') {
      merged[key] = val.trim().length === 0 ? '' : val;
    }
  }
  return merged;
}

export function hasVisibleText(value?: string | null): boolean {
  return typeof value === 'string' && value.trim().length > 0;
}

export type DeletedTextSnapshot =
  | {
      kind: 'field';
      key: keyof SiteContent;
      label: string;
      text: string;
      offset?: TextOffset;
      style?: TextStyleOverride;
    }
  | {
      kind: 'custom';
      block: CustomTextBlock;
    };

export function createDeletedFieldSnapshot(params: {
  key: keyof SiteContent;
  label: string;
  text: string;
  offset?: TextOffset;
  style?: TextStyleOverride;
}): DeletedTextSnapshot | null {
  if (!hasVisibleText(params.text)) return null;
  return {
    kind: 'field',
    key: params.key,
    label: params.label,
    text: params.text,
    ...(params.offset ? { offset: { ...params.offset } } : {}),
    ...(params.style ? { style: { ...params.style } } : {}),
  };
}

export function createDeletedCustomTextSnapshot(
  block: CustomTextBlock
): DeletedTextSnapshot | null {
  if (!hasVisibleText(block.text)) return null;
  return {
    kind: 'custom',
    block: { ...block },
  };
}

export const BLUEPRINT_LIMITS = {
  customerNameMax: 100,
  customerEmailMax: 150,
  customerPhoneMax: 40,
  shippingAddressMax: 300,
  cityMax: 80,
  postalCodeMax: 24,
  bankTransferRefMax: 80,
  senderBankNameMax: 100,
  senderAccountNameMax: 100,
  transferNoteMax: 300,
  adminNotesMax: 300,
  maxLineItems: 15,
} as const;

export const CATEGORY_LABELS: Record<ProductCategory, string> = {
  Outerwear: 'Гадуур хувцас',
  Hoodies: 'Хүүди',
  Tees: 'Футболк',
  Bottoms: 'Өмд',
  Accessories: 'Аксессуар',
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending_verification: 'Шалгагдаж байна',
  verified: 'Баталгаажсан',
  shipped: 'Илгээгдсэн',
  cancelled: 'Цуцлагдсан',
};

export function resolveStoreCategories(
  config?: Pick<StoreConfig, 'categories' | 'siteContent'> | null
): StoreCategory[] {
  if (config && Array.isArray(config.categories)) {
    const seen = new Set<string>();
    const out: StoreCategory[] = [];
    for (const item of config.categories) {
      const id = String(item?.id ?? '').trim().slice(0, 40);
      const label = String(item?.label ?? '').trim().slice(0, 60);
      if (!id || !label || seen.has(id)) continue;
      seen.add(id);
      out.push({ id, label });
      if (out.length >= 20) break;
    }
    return out;
  }

  const content = mergeSiteContent(config?.siteContent);
  return DEFAULT_STORE_CATEGORIES.map((cat) => ({
    id: cat.id,
    label: getCategoryLabel(cat.id, content),
  }));
}

export function generateCategoryId(label: string, existingIds: Iterable<string>): string {
  const used = new Set(Array.from(existingIds, (id) => id.toLowerCase()));
  const ascii = label
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28);
  const base = ascii.length >= 2 ? ascii : 'Cat';
  let candidate = base;
  let counter = 2;
  while (used.has(candidate.toLowerCase())) {
    candidate = `${base}-${counter}`;
    counter += 1;
  }
  return candidate.slice(0, 40);
}

export function getCategoryLabel(
  category: ProductCategory,
  content?: SiteContent,
  categories?: StoreCategory[]
): string {
  const custom = categories?.find((c) => c.id === category);
  if (custom && custom.label.trim()) return custom.label;

  if (content) {
    switch (category) {
      case 'Outerwear':
        return content.categoryOuterwearLabel;
      case 'Hoodies':
        return content.categoryHoodiesLabel;
      case 'Tees':
        return content.categoryTeesLabel;
      case 'Bottoms':
        return content.categoryBottomsLabel;
      case 'Accessories':
        return content.categoryAccessoriesLabel;
    }
  }
  return CATEGORY_LABELS[category] ?? category;
}

export function getOrderStatusLabel(status: OrderStatus, content?: SiteContent): string {
  if (!content) return ORDER_STATUS_LABELS[status];
  switch (status) {
    case 'pending_verification':
      return content.statusPendingLabel;
    case 'verified':
      return content.statusVerifiedLabel;
    case 'shipped':
      return content.statusShippedLabel;
    case 'cancelled':
      return content.statusCancelledLabel;
  }
}

export function calculateSubtotal(items: CartItem[]): number {
  const sum = items.reduce((acc, item) => {
    const qty = Math.max(0, Math.floor(item.quantity));
    const price = Math.max(0, item.unitPrice);
    return acc + qty * price;
  }, 0);
  return Math.round(sum * 100) / 100;
}

export function calculateShipping(
  subtotal: number,
  config: Pick<StoreConfig, 'freeShippingThreshold' | 'flatShippingFee'>
): number {
  if (subtotal <= 0) return 0;
  if (subtotal >= config.freeShippingThreshold) return 0;
  return Math.max(0, Math.round(config.flatShippingFee * 100) / 100);
}

export interface PromoValidationOptions {
  nowMs?: number;
  usageCounts?: Record<string, number>;
}

export function isPromoExpired(
  promo: Pick<PromoCode, 'expiresAt'>,
  nowMs: number = Date.now()
): boolean {
  const raw = String(promo.expiresAt ?? '').trim();
  if (!raw) return false;
  const parsed = Date.parse(raw);
  if (!Number.isFinite(parsed)) return false;
  return parsed <= nowMs;
}

export function isPromoUsageExhausted(
  promo: Pick<PromoCode, 'code' | 'maxUses'>,
  usageCounts?: Record<string, number>
): boolean {
  const maxUses = typeof promo.maxUses === 'number' ? Math.floor(promo.maxUses) : 0;
  if (maxUses <= 0) return false;
  const key = promo.code.trim().toUpperCase();
  const used = Math.max(0, Math.floor(Number(usageCounts?.[key] ?? 0) || 0));
  return used >= maxUses;
}

export function computePromoUsageFromOrders(orders: Order[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const order of orders) {
    if (order.status === 'cancelled') continue;
    const code = String(order.promoCode ?? '').trim().toUpperCase();
    if (!code) continue;
    counts[code] = (counts[code] ?? 0) + 1;
  }
  return counts;
}

export function validatePromoCode(
  codeInput: string,
  subtotal: number,
  promoCodes?: PromoCode[],
  options?: PromoValidationOptions
): {
  valid: boolean;
  promo?: PromoCode;
  discountAmount: number;
  error?: string;
} {
  const normalized = codeInput.trim().toUpperCase();
  if (!normalized) {
    return { valid: false, discountAmount: 0, error: 'Промо код оруулна уу.' };
  }
  const found = (promoCodes ?? []).find((p) => p.code.trim().toUpperCase() === normalized);
  if (!found || !found.active) {
    return { valid: false, discountAmount: 0, error: 'Идэвхтэй промо код олдсонгүй.' };
  }
  const nowMs = options?.nowMs ?? Date.now();
  if (isPromoExpired(found, nowMs)) {
    return { valid: false, discountAmount: 0, error: 'Энэ промо кодын хугацаа дууссан байна.' };
  }
  if (isPromoUsageExhausted(found, options?.usageCounts)) {
    return {
      valid: false,
      discountAmount: 0,
      error: 'Энэ промо кодын ашиглах хязгаар дууссан байна.',
    };
  }
  const minSub = Math.max(0, Number(found.minSubtotal ?? 0));
  if (subtotal < minSub) {
    return {
      valid: false,
      discountAmount: 0,
      error: `Энэ код ${formatCurrency(minSub)}-с дээш худалдан авалтад үйлчилнэ.`,
    };
  }
  let discountAmount = 0;
  if (found.type === 'percent') {
    const pct = Math.min(100, Math.max(0, Number(found.value) || 0));
    discountAmount = Math.round((subtotal * pct) / 100);
  } else {
    discountAmount = Math.min(subtotal, Math.max(0, Math.round(Number(found.value) || 0)));
  }
  return {
    valid: true,
    promo: found,
    discountAmount,
  };
}

export function calculateOrderTotals(
  items: CartItem[],
  config: Pick<StoreConfig, 'freeShippingThreshold' | 'flatShippingFee'>
): { itemsCount: number; subtotal: number; shippingFee: number; total: number } {
  const itemsCount = items.reduce((acc, item) => acc + Math.max(0, Math.floor(item.quantity)), 0);
  const subtotal = calculateSubtotal(items);
  const shippingFee = calculateShipping(subtotal, config);
  const total = Math.round((subtotal + shippingFee) * 100) / 100;
  return { itemsCount, subtotal, shippingFee, total };
}

export function calculateOrderSummary(
  items: CartItem[],
  config: Pick<StoreConfig, 'freeShippingThreshold' | 'flatShippingFee' | 'promoCodes'>,
  promoCodeInput?: string,
  options?: PromoValidationOptions
): {
  itemsCount: number;
  subtotal: number;
  discountAmount: number;
  appliedPromoCode?: string;
  promoError?: string;
  shippingFee: number;
  total: number;
} {
  const itemsCount = items.reduce((acc, item) => acc + Math.max(0, Math.floor(item.quantity)), 0);
  const subtotal = calculateSubtotal(items);

  let discountAmount = 0;
  let appliedPromoCode: string | undefined;
  let promoError: string | undefined;

  if (promoCodeInput && promoCodeInput.trim().length > 0) {
    const check = validatePromoCode(promoCodeInput, subtotal, config.promoCodes, options);
    if (check.valid && check.promo) {
      discountAmount = check.discountAmount;
      appliedPromoCode = check.promo.code;
    } else {
      promoError = check.error;
    }
  }

  const discountedSubtotal = Math.max(0, Math.round((subtotal - discountAmount) * 100) / 100);
  const shippingFee = calculateShipping(discountedSubtotal, config);
  const total = Math.round((discountedSubtotal + shippingFee) * 100) / 100;
  return {
    itemsCount,
    subtotal,
    discountAmount,
    appliedPromoCode,
    promoError,
    shippingFee,
    total,
  };
}

export function truncateForBlueprint(value: string, maxLen: number): string {
  const trimmed = value.trim();
  if (trimmed.length <= maxLen) return trimmed;
  return trimmed.slice(0, maxLen);
}

export function buildDefaultTransferRef(customerName: string, customerPhone: string): string {
  const combined = `${customerName.trim()} ${customerPhone.trim()}`.trim();
  const safe = combined.length >= 3 ? combined : 'BANK-TRANSFER';
  return truncateForBlueprint(safe, BLUEPRINT_LIMITS.bankTransferRefMax);
}

export function validateCheckoutForm(
  input: CheckoutFormInput,
  options?: { requireTransferIdentity?: boolean }
): {
  valid: boolean;
  errors: CheckoutFieldErrors;
} {
  const errors: CheckoutFieldErrors = {};

  const name = input.customerName.trim();
  if (name.length < 2) errors.customerName = 'Хүлээн авагчийн бүтэн нэр оруулна уу (багадаа 2 тэмдэгт).';
  else if (name.length > BLUEPRINT_LIMITS.customerNameMax) errors.customerName = 'Нэр 100 тэмдэгтээс хэтэрч болохгүй.';

  const email = input.customerEmail.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.customerEmail = 'Хүчинтэй имэйл хаяг оруулна уу.';
  else if (email.length > BLUEPRINT_LIMITS.customerEmailMax) errors.customerEmail = 'Имэйл 150 тэмдэгтээс хэтэрч болохгүй.';

  const phone = input.customerPhone.trim();
  if (!/^\d{8}$/.test(phone)) {
    errors.customerPhone = 'Утасны дугаар яг 8 оронтой байх ёстой (жишээ нь: 99112233).';
  }

  const addr = input.shippingAddress.trim();
  if (addr.length < 5) errors.shippingAddress = 'Хүргэлтийн дэлгэрэнгүй хаяг оруулна уу.';
  else if (addr.length > BLUEPRINT_LIMITS.shippingAddressMax) errors.shippingAddress = 'Хаяг 300 тэмдэгтээс хэтэрч болохгүй.';

  const city = input.city.trim();
  if (city.length < 2) errors.city = 'Хот эсвэл аймаг оруулна уу.';
  else if (city.length > BLUEPRINT_LIMITS.cityMax) errors.city = 'Хотын нэр 80 тэмдэгтээс хэтэрч болохгүй.';

  const postal = input.postalCode.trim();
  if (postal.length > BLUEPRINT_LIMITS.postalCodeMax) {
    errors.postalCode = 'Шуудангийн код 24 тэмдэгтээс хэтэрч болохгүй.';
  }

  const ref = input.bankTransferRef.trim();
  if (ref.length > BLUEPRINT_LIMITS.bankTransferRefMax) {
    errors.bankTransferRef = 'Гүйлгээний утга 80 тэмдэгтээс хэтэрч болохгүй.';
  } else if (options?.requireTransferIdentity && ref.length > 0) {
    const hasNameChars = /[A-Za-zА-Яа-яӨөҮүЁё]{2,}/.test(ref);
    const digitCount = ref.replace(/\D/g, '').length;
    if (!hasNameChars || digitCount < 6) {
      errors.bankTransferRef =
        'Гүйлгээний утга дээр өөрийн НЭР болон УТАСНЫ ДУГААР-ыг хамтад нь бичнэ үү (жишээ нь: Бат-Эрдэнэ 99112233).';
    }
  }

  const bank = input.senderBankName.trim();
  if (bank.length < 2) errors.senderBankName = 'Шилжүүлсэн банкны нэрийг оруулна уу.';
  else if (bank.length > BLUEPRINT_LIMITS.senderBankNameMax) errors.senderBankName = 'Банкны нэр 100 тэмдэгтээс хэтэрч болохгүй.';

  const acct = input.senderAccountName.trim();
  if (acct.length < 2) errors.senderAccountName = 'Шилжүүлэгчийн дансны эзэмшигчийн нэр оруулна уу.';
  else if (acct.length > BLUEPRINT_LIMITS.senderAccountNameMax) errors.senderAccountName = 'Дансны нэр 100 тэмдэгтээс хэтэрч болохгүй.';

  if (input.transferNote.trim().length > BLUEPRINT_LIMITS.transferNoteMax) {
    errors.transferNote = 'Тэмдэглэл 300 тэмдэгтээс хэтэрч болохгүй.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function generateOrderNumber(timestampMs: number, suffix: string): string {
  const d = new Date(timestampMs);
  const yy = String(d.getUTCFullYear()).slice(-2);
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const cleanSuffix = suffix.replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 4) || '0001';
  return `ZYV-${yy}${mm}${dd}-${cleanSuffix}`;
}

export function computeSalesMetrics(orders: Order[], categories?: StoreCategory[]): SalesMetrics {
  const baseCats: ProductCategory[] =
    categories && categories.length > 0
      ? categories.map((c) => c.id)
      : ['Outerwear', 'Hoodies', 'Tees', 'Bottoms', 'Accessories'];
  const catOrder: ProductCategory[] = [...baseCats];
  const catMap = new Map<ProductCategory, { revenue: number; units: number }>();
  for (const cat of baseCats) {
    catMap.set(cat, { revenue: 0, units: 0 });
  }

  let grossRevenue = 0;
  let verifiedRevenue = 0;
  let pendingRevenue = 0;
  let pendingCount = 0;
  let verifiedCount = 0;
  let shippedCount = 0;
  let cancelledCount = 0;

  for (const order of orders) {
    if (order.status === 'cancelled') {
      cancelledCount += 1;
      continue;
    }

    grossRevenue += order.total;

    if (order.status === 'pending_verification') {
      pendingCount += 1;
      pendingRevenue += order.total;
    } else if (order.status === 'verified') {
      verifiedCount += 1;
      verifiedRevenue += order.total;
    } else if (order.status === 'shipped') {
      shippedCount += 1;
      verifiedRevenue += order.total;
    }

    for (const item of order.items) {
      let entry = catMap.get(item.category);
      if (!entry) {
        entry = { revenue: 0, units: 0 };
        catMap.set(item.category, entry);
        catOrder.push(item.category);
      }
      entry.revenue += item.unitPrice * item.quantity;
      entry.units += item.quantity;
    }
  }

  const activeOrders = orders.length - cancelledCount;
  const averageOrderValue = activeOrders > 0 ? Math.round((grossRevenue / activeOrders) * 100) / 100 : 0;

  return {
    totalOrders: orders.length,
    grossRevenue: Math.round(grossRevenue * 100) / 100,
    verifiedRevenue: Math.round(verifiedRevenue * 100) / 100,
    pendingRevenue: Math.round(pendingRevenue * 100) / 100,
    pendingCount,
    verifiedCount,
    shippedCount,
    cancelledCount,
    averageOrderValue,
    categoryBreakdown: catOrder.map((category) => {
      const entry = catMap.get(category) ?? { revenue: 0, units: 0 };
      return {
        category,
        revenue: Math.round(entry.revenue * 100) / 100,
        units: entry.units,
      };
    }),
  };
}

export function normalizePhoneDigits(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('976') && digits.length >= 11) {
    return digits.slice(3);
  }
  return digits;
}

export function matchesOrderPhone(customerPhone: string, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  if (customerPhone.toLowerCase().includes(q)) return true;

  const rawQueryDigits = q.replace(/\D/g, '');
  if (rawQueryDigits.length === 0) return false;

  const localQueryDigits = normalizePhoneDigits(q);
  const rawOrderDigits = customerPhone.replace(/\D/g, '');
  const localOrderDigits = normalizePhoneDigits(customerPhone);
  return (
    rawOrderDigits.includes(rawQueryDigits) ||
    (localQueryDigits.length > 0 && localOrderDigits.includes(localQueryDigits))
  );
}

export function matchesOrderLookup(
  order: Pick<Order, 'orderNumber' | 'customerName' | 'customerEmail' | 'customerPhone' | 'bankTransferRef' | 'senderBankName'>,
  query: string
): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;

  if (
    matchesOrderPhone(order.customerPhone, q) ||
    order.orderNumber.toLowerCase().includes(q) ||
    order.customerName.toLowerCase().includes(q) ||
    order.customerEmail.toLowerCase().includes(q) ||
    order.bankTransferRef.toLowerCase().includes(q) ||
    order.senderBankName.toLowerCase().includes(q)
  ) {
    return true;
  }

  return false;
}

export function filterOrders(
  orders: Order[],
  criteria: { status: 'all' | OrderStatus; query: string }
): Order[] {
  return orders.filter((order) => {
    if (criteria.status !== 'all' && order.status !== criteria.status) {
      return false;
    }
    return matchesOrderLookup(order, criteria.query);
  });
}

export function isProductScheduled(
  product: Pick<Product, 'releaseAt'>,
  nowMs: number = Date.now()
): boolean {
  const raw = String(product.releaseAt ?? '').trim();
  if (!raw) return false;
  const parsed = Date.parse(raw);
  if (!Number.isFinite(parsed)) return false;
  return parsed > nowMs;
}

export function isProductReleased(
  product: Pick<Product, 'releaseAt'>,
  nowMs: number = Date.now()
): boolean {
  return !isProductScheduled(product, nowMs);
}

export function getNextProductReleaseMs(
  products: Array<Pick<Product, 'active' | 'releaseAt'>>,
  nowMs: number = Date.now()
): number | null {
  let earliest: number | null = null;
  for (const product of products) {
    if (!product.active || !product.releaseAt) continue;
    const ms = Date.parse(product.releaseAt);
    if (!Number.isFinite(ms) || ms <= nowMs) continue;
    if (earliest === null || ms < earliest) {
      earliest = ms;
    }
  }
  return earliest;
}

export function filterProducts(
  products: Product[],
  criteria: {
    category: 'All' | ProductCategory;
    query: string;
    includeInactive?: boolean;
    includeScheduled?: boolean;
    nowMs?: number;
  }
): Product[] {
  const q = criteria.query.trim().toLowerCase();
  const nowMs = criteria.nowMs ?? Date.now();
  return products.filter((product) => {
    if (!criteria.includeInactive && !product.active) return false;
    if (!criteria.includeScheduled && !isProductReleased(product, nowMs)) return false;
    if (criteria.category !== 'All' && product.category !== criteria.category) return false;
    if (!q) return true;
    return (
      product.name.toLowerCase().includes(q) ||
      product.sku.toLowerCase().includes(q) ||
      product.category.toLowerCase().includes(q) ||
      product.fabricSpec.toLowerCase().includes(q)
    );
  });
}

export function formatCurrency(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `${new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(safe)}₮`;
}

export function computeTopProducts(orders: Order[], limit = 5): TopProductStat[] {
  const map = new Map<string, TopProductStat>();
  for (const order of orders) {
    if (order.status === 'cancelled') continue;
    for (const item of order.items) {
      const existing = map.get(item.sku);
      const lineRev = item.unitPrice * item.quantity;
      if (existing) {
        existing.units += item.quantity;
        existing.revenue = Math.round((existing.revenue + lineRev) * 100) / 100;
      } else {
        map.set(item.sku, {
          sku: item.sku,
          name: item.name,
          units: item.quantity,
          revenue: Math.round(lineRev * 100) / 100,
        });
      }
    }
  }
  return Array.from(map.values())
    .sort((a, b) => b.revenue - a.revenue || b.units - a.units)
    .slice(0, limit);
}

function escapeCsvCell(value: string | number | undefined): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function ordersToCsv(orders: Order[], content?: SiteContent): string {
  const headers = [
    'Захиалгын дугаар',
    'Огноо (UTC)',
    'Төлөв',
    'Хэрэглэгчийн нэр',
    'Имэйл хаяг',
    'Утасны дугаар',
    'Гүйлгээний утга',
    'Илгээгч банк',
    'Илгээгчийн данс',
    'Ширхэг',
    'Дүн',
    'Хөнгөлөлт',
    'Хүргэлтийн төлбөр',
    'Нийт дүн',
    'Промо код',
    'Баталгаажуулсан',
    'Админ тэмдэглэл',
  ];
  const rows = orders.map((order) => [
    order.orderNumber,
    new Date(order.createdAtMs).toISOString(),
    getOrderStatusLabel(order.status, content),
    order.customerName,
    order.customerEmail,
    order.customerPhone,
    order.bankTransferRef,
    order.senderBankName,
    order.senderAccountName,
    order.itemsCount,
    Math.round(order.subtotal),
    Math.round(order.discountAmount ?? 0),
    Math.round(order.shippingFee),
    Math.round(order.total),
    order.promoCode ?? '',
    order.verifiedBy ?? '',
    order.adminNotes ?? '',
  ]);
  return [headers, ...rows]
    .map((row) => row.map((cell) => escapeCsvCell(cell)).join(','))
    .join('\n');
}

export function isOwnerEmail(email: string | null | undefined, ownerEmail: string): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === ownerEmail.trim().toLowerCase();
}

// =========================================================================
// Per-Size Stock, Low-Stock Alerts & Catalog Ordering
// =========================================================================

export function getSizeStock(
  product: Pick<Product, 'stock' | 'sizes' | 'sizeStock'>,
  size: string
): number {
  const map = product.sizeStock;
  if (map && typeof map === 'object' && Object.keys(map).length > 0) {
    if (typeof map[size] === 'number') {
      return Math.max(0, Math.floor(map[size]));
    }
    const upper = size.trim().toUpperCase();
    for (const [k, v] of Object.entries(map)) {
      if (k.trim().toUpperCase() === upper && typeof v === 'number') {
        return Math.max(0, Math.floor(v));
      }
    }
    return 0;
  }
  return Math.max(0, Math.floor(product.stock));
}

export function computeTotalStockFromSizes(
  sizeStock: Record<string, number>,
  sizes?: string[]
): number {
  const keys = sizes && sizes.length > 0 ? sizes : Object.keys(sizeStock);
  return keys.reduce((acc, s) => {
    const val = sizeStock[s] ?? 0;
    return acc + Math.max(0, Math.floor(Number(val) || 0));
  }, 0);
}

export function syncSizeStockDraft(
  sizes: string[],
  prevSizeStock?: Record<string, number>,
  fallbackTotalStock = 0
): Record<string, number> {
  const next: Record<string, number> = {};
  const cleanSizes = sizes.length > 0 ? sizes : ['M'];
  const hadPrev = prevSizeStock && Object.keys(prevSizeStock).length > 0;

  if (hadPrev) {
    for (const s of cleanSizes) {
      next[s] = Math.max(0, Math.floor(Number(prevSizeStock[s] ?? 0) || 0));
    }
    return next;
  }

  const total = Math.max(0, Math.floor(fallbackTotalStock));
  const base = Math.floor(total / cleanSizes.length);
  let rem = total % cleanSizes.length;
  for (const s of cleanSizes) {
    next[s] = base + (rem > 0 ? 1 : 0);
    if (rem > 0) rem -= 1;
  }
  return next;
}

export function getTotalProductStock(
  product: Pick<Product, 'stock' | 'sizes' | 'sizeStock'>
): number {
  if (product.sizeStock && Object.keys(product.sizeStock).length > 0) {
    return computeTotalStockFromSizes(product.sizeStock, product.sizes);
  }
  return Math.max(0, Math.floor(product.stock));
}

export function isProductOutOfStock(
  product: Pick<Product, 'stock' | 'sizes' | 'sizeStock' | 'unlimitedStock'>
): boolean {
  if (product.unlimitedStock) return false;
  const sizes = product.sizes.length > 0 ? product.sizes : ['OS'];
  return getTotalProductStock(product) <= 0 || sizes.every((s) => getSizeStock(product, s) <= 0);
}

export function getFirstAvailableSize(
  product: Pick<Product, 'stock' | 'sizes' | 'sizeStock' | 'unlimitedStock'>,
  preferredSize?: string
): string {
  const sizes = product.sizes.length > 0 ? product.sizes : ['M'];
  if (product.unlimitedStock) {
    return preferredSize && sizes.includes(preferredSize) ? preferredSize : sizes[0] ?? 'M';
  }
  if (preferredSize && sizes.includes(preferredSize) && getSizeStock(product, preferredSize) > 0) {
    return preferredSize;
  }
  const available = sizes.find((s) => getSizeStock(product, s) > 0);
  return available ?? sizes[0] ?? 'M';
}

export function getLowStockSizes(
  product: Pick<Product, 'stock' | 'sizes' | 'sizeStock' | 'unlimitedStock'>,
  threshold = 3
): Array<{ size: string; stock: number }> {
  if (product.unlimitedStock) return [];
  if (!product.sizeStock || Object.keys(product.sizeStock).length === 0) return [];
  return product.sizes
    .map((s) => ({ size: s, stock: getSizeStock(product, s) }))
    .filter((entry) => entry.stock <= threshold);
}

export function hasLowStockWarning(
  product: Pick<Product, 'stock' | 'sizes' | 'sizeStock' | 'unlimitedStock'>,
  threshold = 3
): boolean {
  if (product.unlimitedStock) return false;
  if (getTotalProductStock(product) <= threshold) return true;
  if (product.sizeStock && Object.keys(product.sizeStock).length > 0) {
    return product.sizes.some((s) => getSizeStock(product, s) <= threshold);
  }
  return false;
}

export function sortCatalogProducts(products: Product[]): Product[] {
  return [...products].sort((a, b) => {
    const orderA = typeof a.displayOrder === 'number' ? a.displayOrder : Number.MAX_SAFE_INTEGER;
    const orderB = typeof b.displayOrder === 'number' ? b.displayOrder : Number.MAX_SAFE_INTEGER;
    if (orderA !== orderB) return orderA - orderB;
    return 0;
  });
}

function getProductCreatedMs(product: Product): number | null {
  const raw = product.createdAt;
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (
    raw &&
    typeof raw === 'object' &&
    'toMillis' in raw &&
    typeof (raw as { toMillis: () => number }).toMillis === 'function'
  ) {
    const ms = (raw as { toMillis: () => number }).toMillis();
    if (Number.isFinite(ms)) return ms;
  }
  if (
    raw &&
    typeof raw === 'object' &&
    'seconds' in raw &&
    typeof (raw as { seconds: number }).seconds === 'number'
  ) {
    return (raw as { seconds: number }).seconds * 1000;
  }
  if (typeof raw === 'string' && raw.trim()) {
    const parsed = Date.parse(raw);
    if (Number.isFinite(parsed)) return parsed;
  }
  if (typeof product.releaseAt === 'string' && product.releaseAt.trim()) {
    const parsed = Date.parse(product.releaseAt);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

export function sortProductsByOption(
  products: Product[],
  sortBy: 'featured' | 'price_desc' | 'price_asc' | 'newest' | 'oldest'
): Product[] {
  if (sortBy === 'featured') return sortCatalogProducts(products);

  return [...products].sort((a, b) => {
    const orderA = typeof a.displayOrder === 'number' ? a.displayOrder : Number.MAX_SAFE_INTEGER;
    const orderB = typeof b.displayOrder === 'number' ? b.displayOrder : Number.MAX_SAFE_INTEGER;

    if (sortBy === 'price_desc') {
      if (b.price !== a.price) return b.price - a.price;
      return orderA - orderB;
    }

    if (sortBy === 'price_asc') {
      if (a.price !== b.price) return a.price - b.price;
      return orderA - orderB;
    }

    const timeA = getProductCreatedMs(a);
    const timeB = getProductCreatedMs(b);

    if (timeA !== null && timeB !== null && timeA !== timeB) {
      return sortBy === 'newest' ? timeB - timeA : timeA - timeB;
    }

    if (orderA !== orderB) {
      return sortBy === 'newest' ? orderB - orderA : orderA - orderB;
    }

    return 0;
  });
}

export const DEFAULT_PRODUCT_CARD_DISPLAY = {
  showCategory: true,
  showFabricSpec: true,
  showPrice: true,
  showStock: true,
  showAddButton: true,
};

export function resolveProductCardDisplay(
  config?: { productCardDisplay?: Partial<typeof DEFAULT_PRODUCT_CARD_DISPLAY> } | null
) {
  const raw = config?.productCardDisplay;
  return {
    showCategory: raw?.showCategory !== false,
    showFabricSpec: raw?.showFabricSpec !== false,
    showPrice: raw?.showPrice !== false,
    showStock: raw?.showStock !== false,
    showAddButton: raw?.showAddButton !== false,
  };
}

export function formatRestockCountdown(parts: DropCountdownParts): string {
  const pad = (n: number) => String(Math.max(0, Math.floor(n))).padStart(2, '0');
  if (parts.days > 0) {
    return `${parts.days}ө ${pad(parts.hours)}:${pad(parts.minutes)}:${pad(parts.seconds)}`;
  }
  return `${pad(parts.hours)}:${pad(parts.minutes)}:${pad(parts.seconds)}`;
}

export function getFeaturedProducts(
  products: Product[],
  count = 3,
  nowMs: number = Date.now()
): Product[] {
  const activeSorted = sortCatalogProducts(products).filter(
    (p) => p.active && isProductReleased(p, nowMs)
  );
  const pinned = activeSorted.filter((p) => Boolean(p.featured));
  const others = activeSorted.filter((p) => !p.featured);
  const combined = [...pinned, ...others];
  if (count <= 0) return combined;
  return combined.slice(0, count);
}

// =========================================================================
// Date Range Filtering & Period Comparison Analytics
// =========================================================================

export type DateRangePreset = 'today' | '7d' | '30d' | 'month' | 'all';

const DAY_MS = 24 * 60 * 60 * 1000;

export function getDateRangeBounds(
  preset: DateRangePreset,
  nowMs = Date.now()
): { startMs: number; endMs: number; prevStartMs: number; prevEndMs: number } | null {
  if (preset === 'all') return null;
  const now = new Date(nowMs);
  if (preset === 'today') {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    return {
      startMs: start,
      endMs: nowMs,
      prevStartMs: start - DAY_MS,
      prevEndMs: start - 1,
    };
  }
  if (preset === 'month') {
    const start = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const prevStart = new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime();
    return {
      startMs: start,
      endMs: nowMs,
      prevStartMs: prevStart,
      prevEndMs: start - 1,
    };
  }
  const days = preset === '7d' ? 7 : 30;
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const start = startOfToday - (days - 1) * DAY_MS;
  const span = days * DAY_MS;
  return {
    startMs: start,
    endMs: nowMs,
    prevStartMs: start - span,
    prevEndMs: start - 1,
  };
}

export function filterOrdersByDateRange(
  orders: Order[],
  preset: DateRangePreset,
  nowMs = Date.now()
): Order[] {
  const bounds = getDateRangeBounds(preset, nowMs);
  if (!bounds) return orders;
  return orders.filter(
    (o) => o.createdAtMs >= bounds.startMs && o.createdAtMs <= bounds.endMs
  );
}

function calcDeltaPct(current: number, previous: number): number | null {
  if (previous === 0) {
    return current > 0 ? 100 : null;
  }
  return Math.round(((current - previous) / previous) * 100);
}

export interface PeriodComparisonResult {
  currentOrders: Order[];
  current: SalesMetrics;
  previous: SalesMetrics | null;
  deltas: {
    grossRevenuePct: number | null;
    verifiedRevenuePct: number | null;
    pendingRevenuePct: number | null;
    totalOrdersPct: number | null;
    averageOrderValuePct: number | null;
  };
}

export function computePeriodComparison(
  orders: Order[],
  preset: DateRangePreset,
  categories?: StoreCategory[],
  nowMs = Date.now()
): PeriodComparisonResult {
  const bounds = getDateRangeBounds(preset, nowMs);
  if (!bounds) {
    return {
      currentOrders: orders,
      current: computeSalesMetrics(orders, categories),
      previous: null,
      deltas: {
        grossRevenuePct: null,
        verifiedRevenuePct: null,
        pendingRevenuePct: null,
        totalOrdersPct: null,
        averageOrderValuePct: null,
      },
    };
  }

  const currentOrders = orders.filter(
    (o) => o.createdAtMs >= bounds.startMs && o.createdAtMs <= bounds.endMs
  );
  const previousOrders = orders.filter(
    (o) => o.createdAtMs >= bounds.prevStartMs && o.createdAtMs <= bounds.prevEndMs
  );

  const current = computeSalesMetrics(currentOrders, categories);
  const previous = computeSalesMetrics(previousOrders, categories);

  return {
    currentOrders,
    current,
    previous,
    deltas: {
      grossRevenuePct: calcDeltaPct(current.grossRevenue, previous.grossRevenue),
      verifiedRevenuePct: calcDeltaPct(current.verifiedRevenue, previous.verifiedRevenue),
      pendingRevenuePct: calcDeltaPct(current.pendingRevenue, previous.pendingRevenue),
      totalOrdersPct: calcDeltaPct(current.totalOrders, previous.totalOrders),
      averageOrderValuePct: calcDeltaPct(current.averageOrderValue, previous.averageOrderValue),
    },
  };
}

export interface RevenueTrendPoint {
  label: string;
  revenue: number;
  verifiedRevenue: number;
  ordersCount: number;
}

export function computeRevenueTrendSeries(
  orders: Order[],
  preset: DateRangePreset,
  nowMs = Date.now()
): RevenueTrendPoint[] {
  const bucketMap = new Map<string, RevenueTrendPoint>();

  if (preset === 'today') {
    const startOfToday = new Date(
      new Date(nowMs).getFullYear(),
      new Date(nowMs).getMonth(),
      new Date(nowMs).getDate()
    ).getTime();
    for (let h = 0; h < 24; h += 4) {
      const label = `${String(h).padStart(2, '0')}ц`;
      bucketMap.set(label, { label, revenue: 0, verifiedRevenue: 0, ordersCount: 0 });
    }
    for (const o of orders) {
      if (o.status === 'cancelled' || o.createdAtMs < startOfToday || o.createdAtMs > nowMs) continue;
      const hour = new Date(o.createdAtMs).getHours();
      const bucketHour = Math.floor(hour / 4) * 4;
      const label = `${String(bucketHour).padStart(2, '0')}ц`;
      const point = bucketMap.get(label);
      if (point) {
        point.revenue += o.total;
        if (o.status === 'verified' || o.status === 'shipped') point.verifiedRevenue += o.total;
        point.ordersCount += 1;
      }
    }
    return Array.from(bucketMap.values());
  }

  const daysCount =
    preset === '7d' ? 7 : preset === 'month' ? Math.max(1, new Date(nowMs).getDate()) : preset === '30d' ? 10 : 7;

  if (preset === '30d') {
    const startOfToday = new Date(
      new Date(nowMs).getFullYear(),
      new Date(nowMs).getMonth(),
      new Date(nowMs).getDate()
    ).getTime();
    const spanStart = startOfToday - 29 * DAY_MS;
    for (let i = 0; i < 10; i++) {
      const d = new Date(spanStart + i * 3 * DAY_MS);
      const label = `${d.getMonth() + 1}/${d.getDate()}`;
      bucketMap.set(String(i), { label, revenue: 0, verifiedRevenue: 0, ordersCount: 0 });
    }
    for (const o of orders) {
      if (o.status === 'cancelled' || o.createdAtMs < spanStart || o.createdAtMs > nowMs) continue;
      const idx = Math.min(9, Math.max(0, Math.floor((o.createdAtMs - spanStart) / (3 * DAY_MS))));
      const point = bucketMap.get(String(idx));
      if (point) {
        point.revenue += o.total;
        if (o.status === 'verified' || o.status === 'shipped') point.verifiedRevenue += o.total;
        point.ordersCount += 1;
      }
    }
    return Array.from(bucketMap.values());
  }

  const startOfToday = new Date(
    new Date(nowMs).getFullYear(),
    new Date(nowMs).getMonth(),
    new Date(nowMs).getDate()
  ).getTime();

  for (let i = daysCount - 1; i >= 0; i--) {
    const d = new Date(startOfToday - i * DAY_MS);
    const key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
    const label = `${d.getMonth() + 1}/${d.getDate()}`;
    bucketMap.set(key, { label, revenue: 0, verifiedRevenue: 0, ordersCount: 0 });
  }

  for (const o of orders) {
    if (o.status === 'cancelled') continue;
    const d = new Date(o.createdAtMs);
    const key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
    const point = bucketMap.get(key);
    if (point) {
      point.revenue += o.total;
      if (o.status === 'verified' || o.status === 'shipped') point.verifiedRevenue += o.total;
      point.ordersCount += 1;
    }
  }
  return Array.from(bucketMap.values());
}

// =========================================================================
// Sizing Charts & Recommendation
// =========================================================================

export type FitPreference = 'fitted' | 'oversized' | 'baggy';

export interface SizeRecommendation {
  topSize: 'S' | 'M' | 'L' | 'XL';
  bottomSize: '28' | '30' | '32' | '34';
  fitSummary: string;
  betweenNote?: string;
  outOfRange?: boolean;
}

export const TOP_SIZE_CHART: TopSizeRow[] = DEFAULT_STORE_SIZE_CHARTS.tops;
export const TEE_SIZE_CHART: TopSizeRow[] = DEFAULT_STORE_SIZE_CHARTS.tees;
export const BOTTOM_SIZE_CHART: BottomSizeRow[] = DEFAULT_STORE_SIZE_CHARTS.bottoms;

export function parseRangeBounds(rangeStr: string): { min: number; max: number } | null {
  const matches = String(rangeStr ?? '').match(/\d+(?:\.\d+)?/g);
  if (!matches || matches.length === 0) return null;
  const nums = matches.map(Number).filter((n) => Number.isFinite(n));
  if (nums.length === 0) return null;
  if (nums.length === 1) return { min: nums[0], max: nums[0] };
  return {
    min: Math.min(nums[0], nums[1]),
    max: Math.max(nums[0], nums[1]),
  };
}

interface ParsedChartRow {
  size: string;
  hMin: number;
  hMax: number;
  wMin: number;
  wMax: number;
}

function parseChartRows(
  rows: Array<{ size: string; heightRange: string; weightRange: string }>
): ParsedChartRow[] {
  return rows
    .map((row) => {
      const h = parseRangeBounds(row.heightRange);
      const w = parseRangeBounds(row.weightRange);
      if (!h || !w) return null;
      return {
        size: row.size,
        hMin: h.min,
        hMax: h.max,
        wMin: w.min,
        wMax: w.max,
      };
    })
    .filter((r): r is ParsedChartRow => r !== null);
}

function evaluateChartMatch(
  rows: Array<{ size: string; heightRange: string; weightRange: string }>,
  heightCm: number,
  weightKg: number,
  heightWeightRatio = 0.42
): {
  outOfRange: boolean;
  matchedSize: string;
  heightIdx: number;
  weightIdx: number;
} {
  const parsed = parseChartRows(rows);
  if (parsed.length === 0) {
    return {
      outOfRange: false,
      matchedSize: rows[0]?.size ?? 'M',
      heightIdx: 0,
      weightIdx: 0,
    };
  }

  const overallMinH = Math.min(...parsed.map((r) => r.hMin));
  const overallMaxH = Math.max(...parsed.map((r) => r.hMax));
  const overallMinW = Math.min(...parsed.map((r) => r.wMin));
  const overallMaxW = Math.max(...parsed.map((r) => r.wMax));

  // Check if height or weight falls outside the overall configured range
  if (
    heightCm < overallMinH ||
    heightCm > overallMaxH ||
    weightKg < overallMinW ||
    weightKg > overallMaxW
  ) {
    return {
      outOfRange: true,
      matchedSize: 'Захиалгаар',
      heightIdx: -1,
      weightIdx: -1,
    };
  }

  // Find row index whose height range covers heightCm (with 1cm boundary tolerance for contiguous ranges)
  let hIdx = parsed.findIndex((r) => heightCm >= r.hMin && heightCm <= r.hMax);
  if (hIdx === -1) {
    hIdx = parsed.findIndex((r) => heightCm >= r.hMin - 1 && heightCm <= r.hMax + 1);
  }
  let wIdx = parsed.findIndex((r) => weightKg >= r.wMin && weightKg <= r.wMax);
  if (wIdx === -1) {
    wIdx = parsed.findIndex((r) => weightKg >= r.wMin - 1 && weightKg <= r.wMax + 1);
  }

  // If the admin configured non-contiguous ranges with a gap and the input falls in the gap
  if (hIdx === -1 || wIdx === -1) {
    return {
      outOfRange: true,
      matchedSize: 'Захиалгаар',
      heightIdx: hIdx,
      weightIdx: wIdx,
    };
  }

  const combinedIdx = Math.max(
    0,
    Math.min(
      parsed.length - 1,
      Math.round(hIdx * heightWeightRatio + wIdx * (1 - heightWeightRatio))
    )
  );

  return {
    outOfRange: false,
    matchedSize: parsed[combinedIdx].size,
    heightIdx: hIdx,
    weightIdx: wIdx,
  };
}

export function resolveStoreSizeCharts(
  config?: Pick<StoreConfig, 'sizeCharts'> | null
): StoreSizeCharts {
  const custom = config?.sizeCharts;
  if (!custom) return DEFAULT_STORE_SIZE_CHARTS;

  const mergeTopRows = (
    rows: TopSizeRow[] | undefined,
    fallback: TopSizeRow[]
  ): TopSizeRow[] =>
    fallback.map((defRow, idx) => {
      const candidate = Array.isArray(rows)
        ? rows.find((r) => r?.size === defRow.size) ?? rows[idx]
        : undefined;
      if (!candidate) return defRow;
      return {
        size: defRow.size,
        heightRange: String(candidate.heightRange || defRow.heightRange).slice(0, 40),
        weightRange: String(candidate.weightRange || defRow.weightRange).slice(0, 40),
        chestCm: Math.max(10, Math.min(250, Number(candidate.chestCm) || defRow.chestCm)),
        shoulderCm: Math.max(10, Math.min(200, Number(candidate.shoulderCm) || defRow.shoulderCm)),
        lengthCm: Math.max(10, Math.min(250, Number(candidate.lengthCm) || defRow.lengthCm)),
        sleeveCm: Math.max(5, Math.min(200, Number(candidate.sleeveCm) || defRow.sleeveCm)),
      };
    });

  const mergeBottomRows = (
    rows: BottomSizeRow[] | undefined,
    fallback: BottomSizeRow[]
  ): BottomSizeRow[] =>
    fallback.map((defRow, idx) => {
      const candidate = Array.isArray(rows)
        ? rows.find((r) => r?.size === defRow.size) ?? rows[idx]
        : undefined;
      if (!candidate) return defRow;
      return {
        size: defRow.size,
        heightRange: String(candidate.heightRange || defRow.heightRange).slice(0, 40),
        weightRange: String(candidate.weightRange || defRow.weightRange).slice(0, 40),
        waistCm: Math.max(20, Math.min(200, Number(candidate.waistCm) || defRow.waistCm)),
        lengthCm: Math.max(20, Math.min(200, Number(candidate.lengthCm) || defRow.lengthCm)),
        thighCm: Math.max(10, Math.min(120, Number(candidate.thighCm) || defRow.thighCm)),
      };
    });

  return {
    tops: mergeTopRows(custom.tops, DEFAULT_STORE_SIZE_CHARTS.tops),
    tees: mergeTopRows(custom.tees, DEFAULT_STORE_SIZE_CHARTS.tees),
    bottoms: mergeBottomRows(custom.bottoms, DEFAULT_STORE_SIZE_CHARTS.bottoms),
    accessorySizeLabel:
      typeof custom.accessorySizeLabel === 'string' && custom.accessorySizeLabel.trim()
        ? custom.accessorySizeLabel.trim().slice(0, 60)
        : DEFAULT_STORE_SIZE_CHARTS.accessorySizeLabel,
    accessoryRange:
      typeof custom.accessoryRange === 'string' && custom.accessoryRange.trim()
        ? custom.accessoryRange.trim().slice(0, 60)
        : DEFAULT_STORE_SIZE_CHARTS.accessoryRange,
    accessoryNote:
      typeof custom.accessoryNote === 'string' && custom.accessoryNote.trim()
        ? custom.accessoryNote.trim().slice(0, 300)
        : DEFAULT_STORE_SIZE_CHARTS.accessoryNote,
  };
}

export function recommendSize(
  heightCm: number,
  weightKg: number,
  fitPreference: FitPreference = 'oversized',
  sizeCharts?: StoreSizeCharts
): SizeRecommendation {
  const h = Number(heightCm) || 0;
  const w = Number(weightKg) || 0;
  const charts = sizeCharts ?? DEFAULT_STORE_SIZE_CHARTS;

  const topEval = evaluateChartMatch(charts.tops, h, w, 0.42);
  const bottomEval = evaluateChartMatch(charts.bottoms, h, w, 0.25);

  const topSizes: Array<'S' | 'M' | 'L' | 'XL'> = ['S', 'M', 'L', 'XL'];
  const bottomSizes: Array<'28' | '30' | '32' | '34'> = ['28', '30', '32', '34'];

  if (topEval.outOfRange && bottomEval.outOfRange) {
    return {
      topSize: 'XL',
      bottomSize: '34',
      outOfRange: true,
      fitSummary: `Таны биеийн хэмжээнд (${h} см, ${w} кг) тохирох бэлэн размер манайд байхгүй байна. Та манай хуудас руу холбогдож өөрийн хэмжээгээр тусгай захиалга (Custom Order) өгөх боломжтой.`,
    };
  }

  const baseTopIdx = Math.max(0, topSizes.indexOf(topEval.matchedSize as 'S' | 'M' | 'L' | 'XL'));
  const topAdjust = fitPreference === 'fitted' ? -1 : fitPreference === 'baggy' ? 1 : 0;
  const finalTopIdx = Math.max(0, Math.min(3, baseTopIdx + topAdjust));

  const baseBottomIdx = Math.max(
    0,
    bottomSizes.indexOf(bottomEval.matchedSize as '28' | '30' | '32' | '34')
  );
  const bottomAdjust = fitPreference === 'baggy' ? 1 : 0;
  const finalBottomIdx = Math.max(0, Math.min(3, baseBottomIdx + bottomAdjust));

  const topSize = topSizes[finalTopIdx];
  const bottomSize = bottomSizes[finalBottomIdx];

  const fitLabels: Record<FitPreference, string> = {
    fitted: 'Биед илүү цэвэр таарсан суулттай харагдана.',
    oversized: 'Zyvesque-ийн үндсэн мөр унасан бокси суултаар яг зохицно.',
    baggy: 'Илүү чөлөөтэй, өргөн стритвэр силуэтээр сууна.',
  };

  let betweenNote: string | undefined;
  if (
    topEval.heightIdx >= 0 &&
    topEval.weightIdx >= 0 &&
    Math.abs(topEval.heightIdx - topEval.weightIdx) >= 2
  ) {
    betweenNote =
      topEval.heightIdx > topEval.weightIdx
        ? 'Таны өндөр жингээсээ арай өндөр ангилалд байгаа тул ханцуй, уртыг бодолцвол нэг размер ахиулж үзээрэй.'
        : 'Цээж болон мөрний хэсэгт илүү чөлөөтэй байлгах үүднээс жинд суурилсан хэмжээг санал болголоо.';
  }

  return {
    topSize,
    bottomSize,
    fitSummary: `${h} см өндөр, ${w} кг жинд: ${fitLabels[fitPreference]}`,
    betweenNote,
    outOfRange: false,
  };
}

export function inferProductChartMode(
  product: Pick<Product, 'category' | 'sizes'> & Partial<Pick<Product, 'garmentType'>>
): 'tops' | 'bottoms' | 'accessories' {
  const available = product.sizes ?? [];
  if (
    product.category === 'Accessories' ||
    product.garmentType === 'cap' ||
    product.garmentType === 'beanie' ||
    (available.length === 1 && available[0]?.toUpperCase() === 'OS')
  ) {
    return 'accessories';
  }
  if (product.category === 'Bottoms' || product.garmentType === 'cargo') {
    return 'bottoms';
  }
  return 'tops';
}

export function sanitizeCustomSizeChart(raw: unknown): ProductCustomSizeChart | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const rec = raw as Record<string, unknown>;
  const mode = rec.mode;
  if (mode !== 'tops' && mode !== 'bottoms' && mode !== 'accessories') return undefined;

  if (mode === 'accessories') {
    return {
      mode: 'accessories',
      accessorySizeLabel:
        typeof rec.accessorySizeLabel === 'string' && rec.accessorySizeLabel.trim()
          ? rec.accessorySizeLabel.trim().slice(0, 60)
          : DEFAULT_STORE_SIZE_CHARTS.accessorySizeLabel,
      accessoryRange:
        typeof rec.accessoryRange === 'string' && rec.accessoryRange.trim()
          ? rec.accessoryRange.trim().slice(0, 60)
          : DEFAULT_STORE_SIZE_CHARTS.accessoryRange,
      accessoryNote:
        typeof rec.accessoryNote === 'string' && rec.accessoryNote.trim()
          ? rec.accessoryNote.trim().slice(0, 300)
          : DEFAULT_STORE_SIZE_CHARTS.accessoryNote,
    };
  }

  if (mode === 'bottoms') {
    if (!Array.isArray(rec.bottoms) || rec.bottoms.length === 0) return undefined;
    const rows: BottomSizeRow[] = [];
    for (const item of rec.bottoms.slice(0, 10)) {
      if (!item || typeof item !== 'object') continue;
      const r = item as Record<string, unknown>;
      const size = typeof r.size === 'string' ? r.size.trim().slice(0, 16) : '';
      if (!size) continue;
      rows.push({
        size,
        heightRange: String(r.heightRange ?? '165 – 178 см').slice(0, 40),
        weightRange: String(r.weightRange ?? '58 – 72 кг').slice(0, 40),
        waistCm: Math.max(20, Math.min(200, Number(r.waistCm) || 78)),
        lengthCm: Math.max(20, Math.min(200, Number(r.lengthCm) || 102)),
        thighCm: Math.max(10, Math.min(120, Number(r.thighCm) || 33)),
      });
    }
    return rows.length > 0 ? { mode: 'bottoms', bottoms: rows } : undefined;
  }

  if (!Array.isArray(rec.tops) || rec.tops.length === 0) return undefined;
  const rows: TopSizeRow[] = [];
  for (const item of rec.tops.slice(0, 10)) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Record<string, unknown>;
    const size = typeof r.size === 'string' ? r.size.trim().slice(0, 16) : '';
    if (!size) continue;
    rows.push({
      size,
      heightRange: String(r.heightRange ?? '165 – 178 см').slice(0, 40),
      weightRange: String(r.weightRange ?? '58 – 72 кг').slice(0, 40),
      chestCm: Math.max(10, Math.min(250, Number(r.chestCm) || 120)),
      shoulderCm: Math.max(10, Math.min(200, Number(r.shoulderCm) || 56)),
      lengthCm: Math.max(10, Math.min(250, Number(r.lengthCm) || 70)),
      sleeveCm: Math.max(5, Math.min(200, Number(r.sleeveCm) || 60)),
    });
  }
  return rows.length > 0 ? { mode: 'tops', tops: rows } : undefined;
}

export function buildDefaultCustomSizeChartForProduct(
  product: Pick<Product, 'category' | 'sizes'> & Partial<Pick<Product, 'garmentType'>>,
  categoryCharts?: StoreSizeCharts
): ProductCustomSizeChart {
  const charts = categoryCharts ?? DEFAULT_STORE_SIZE_CHARTS;
  const mode = inferProductChartMode(product);
  if (mode === 'accessories') {
    return {
      mode: 'accessories',
      accessorySizeLabel: charts.accessorySizeLabel,
      accessoryRange: charts.accessoryRange,
      accessoryNote: charts.accessoryNote,
    };
  }

  const productSizes = product.sizes.length > 0 ? product.sizes.slice(0, 10) : mode === 'bottoms' ? ['28', '30', '32', '34'] : ['S', 'M', 'L', 'XL'];

  if (mode === 'bottoms') {
    const templateRows = charts.bottoms;
    const rows: BottomSizeRow[] = productSizes.map((sz, idx) => {
      const existing = templateRows.find((r) => r.size.toUpperCase() === sz.toUpperCase()) ?? templateRows[Math.min(idx, templateRows.length - 1)];
      return {
        size: sz,
        heightRange: existing?.heightRange ?? '168 – 178 см',
        weightRange: existing?.weightRange ?? '60 – 72 кг',
        waistCm: existing?.waistCm ?? 78,
        lengthCm: existing?.lengthCm ?? 102,
        thighCm: existing?.thighCm ?? 33,
      };
    });
    return { mode: 'bottoms', bottoms: rows };
  }

  const templateRows = product.category === 'Tees' ? charts.tees : charts.tops;
  const rows: TopSizeRow[] = productSizes.map((sz, idx) => {
    const existing = templateRows.find((r) => r.size.toUpperCase() === sz.toUpperCase()) ?? templateRows[Math.min(idx, templateRows.length - 1)];
    return {
      size: sz,
      heightRange: existing?.heightRange ?? '168 – 178 см',
      weightRange: existing?.weightRange ?? '60 – 72 кг',
      chestCm: existing?.chestCm ?? 122,
      shoulderCm: existing?.shoulderCm ?? 56,
      lengthCm: existing?.lengthCm ?? 70,
      sleeveCm: existing?.sleeveCm ?? 60,
    };
  });
  return { mode: 'tops', tops: rows };
}

export interface ResolvedProductSizeChart {
  isCustom: boolean;
  mode: 'tops' | 'bottoms' | 'accessories';
  chartTab: 'tops' | 'tees' | 'bottoms' | 'accessories';
  topRows: TopSizeRow[];
  bottomRows: BottomSizeRow[];
  accessorySizeLabel: string;
  accessoryRange: string;
  accessoryNote: string;
}

export function resolveProductSizeChart(
  product: Pick<Product, 'category' | 'sizes'> & Partial<Pick<Product, 'garmentType' | 'customSizeChart'>>,
  categoryCharts?: StoreSizeCharts
): ResolvedProductSizeChart {
  const charts = categoryCharts ?? DEFAULT_STORE_SIZE_CHARTS;
  const cleanCustom = sanitizeCustomSizeChart(product.customSizeChart);
  if (cleanCustom) {
    if (cleanCustom.mode === 'accessories') {
      return {
        isCustom: true,
        mode: 'accessories',
        chartTab: 'accessories',
        topRows: [],
        bottomRows: [],
        accessorySizeLabel: cleanCustom.accessorySizeLabel || charts.accessorySizeLabel,
        accessoryRange: cleanCustom.accessoryRange || charts.accessoryRange,
        accessoryNote: cleanCustom.accessoryNote || charts.accessoryNote,
      };
    }
    if (cleanCustom.mode === 'bottoms' && cleanCustom.bottoms && cleanCustom.bottoms.length > 0) {
      return {
        isCustom: true,
        mode: 'bottoms',
        chartTab: 'bottoms',
        topRows: [],
        bottomRows: cleanCustom.bottoms,
        accessorySizeLabel: charts.accessorySizeLabel,
        accessoryRange: charts.accessoryRange,
        accessoryNote: charts.accessoryNote,
      };
    }
    if (cleanCustom.mode === 'tops' && cleanCustom.tops && cleanCustom.tops.length > 0) {
      return {
        isCustom: true,
        mode: 'tops',
        chartTab: product.category === 'Tees' ? 'tees' : 'tops',
        topRows: cleanCustom.tops,
        bottomRows: [],
        accessorySizeLabel: charts.accessorySizeLabel,
        accessoryRange: charts.accessoryRange,
        accessoryNote: charts.accessoryNote,
      };
    }
  }

  const mode = inferProductChartMode(product);
  if (mode === 'accessories') {
    return {
      isCustom: false,
      mode: 'accessories',
      chartTab: 'accessories',
      topRows: [],
      bottomRows: [],
      accessorySizeLabel: charts.accessorySizeLabel,
      accessoryRange: charts.accessoryRange,
      accessoryNote: charts.accessoryNote,
    };
  }
  if (mode === 'bottoms') {
    return {
      isCustom: false,
      mode: 'bottoms',
      chartTab: 'bottoms',
      topRows: [],
      bottomRows: charts.bottoms,
      accessorySizeLabel: charts.accessorySizeLabel,
      accessoryRange: charts.accessoryRange,
      accessoryNote: charts.accessoryNote,
    };
  }
  const isTee = product.category === 'Tees' || product.garmentType === 'tee';
  return {
    isCustom: false,
    mode: 'tops',
    chartTab: isTee ? 'tees' : 'tops',
    topRows: isTee ? charts.tees : charts.tops,
    bottomRows: [],
    accessorySizeLabel: charts.accessorySizeLabel,
    accessoryRange: charts.accessoryRange,
    accessoryNote: charts.accessoryNote,
  };
}

export interface ProductSizeMatch {
  recommendedSize: string;
  chartTab: 'tops' | 'tees' | 'bottoms' | 'accessories';
  isCustomChart: boolean;
  fitSummary: string;
  betweenNote?: string;
  outOfRange?: boolean;
  matchedTopRow?: TopSizeRow;
  matchedBottomRow?: BottomSizeRow;
}

export function recommendSizeForProduct(
  product: Pick<Product, 'name' | 'category' | 'sizes'> &
    Partial<Pick<Product, 'garmentType' | 'customSizeChart'>>,
  heightCm: number,
  weightKg: number,
  sizeCharts?: StoreSizeCharts
): ProductSizeMatch {
  const h = Number(heightCm) || 0;
  const w = Number(weightKg) || 0;
  const available = product.sizes.length > 0 ? product.sizes : ['M'];
  const charts = sizeCharts ?? DEFAULT_STORE_SIZE_CHARTS;
  const resolved = resolveProductSizeChart(product, charts);

  if (resolved.mode === 'accessories') {
    return {
      recommendedSize: available[0] ?? resolved.accessorySizeLabel ?? 'OS',
      chartTab: 'accessories',
      isCustomChart: resolved.isCustom,
      fitSummary: `${product.name} — Нэг размер (${resolved.accessoryRange} тойрогт чөлөөтэй тохируулна).`,
      outOfRange: false,
    };
  }

  const activeRows = resolved.mode === 'bottoms' ? resolved.bottomRows : resolved.topRows;

  const evalResult = evaluateChartMatch(
    activeRows,
    h,
    w,
    resolved.mode === 'bottoms' ? 0.25 : 0.42
  );

  if (evalResult.outOfRange) {
    return {
      recommendedSize: 'Захиалгаар',
      chartTab: resolved.chartTab,
      isCustomChart: resolved.isCustom,
      outOfRange: true,
      fitSummary: `Таны биеийн хэмжээнд (${h} см, ${w} кг) тохирох бэлэн размер манайд байхгүй байна. Та манай хуудас руу холбогдож өөрийн хэмжээгээр тусгай захиалга (Custom Order) өгөх боломжтой.`,
    };
  }

  let betweenNote: string | undefined;
  if (Math.abs(evalResult.heightIdx - evalResult.weightIdx) >= 2) {
    betweenNote =
      evalResult.heightIdx > evalResult.weightIdx
        ? 'Таны өндөр жингээсээ арай өндөр ангилалд байгаа тул ханцуй, уртыг бодолцвол нэг размер ахиулж үзээрэй.'
        : 'Цээж болон мөрний хэсэгт илүү чөлөөтэй байлгах үүднээс жинд суурилсан хэмжээг санал болголоо.';
  }

  // Match against available sizes on the product
  const order = activeRows.map((r) => r.size.toUpperCase());
  const targetIdx = order.indexOf(evalResult.matchedSize.toUpperCase());
  let matched = available.find(
    (s) => s.toUpperCase() === evalResult.matchedSize.toUpperCase()
  );

  if (!matched) {
    let bestDist = Infinity;
    for (const s of available) {
      const sIdx = order.indexOf(s.toUpperCase());
      if (sIdx >= 0 && targetIdx >= 0) {
        const dist = Math.abs(sIdx - targetIdx);
        if (dist < bestDist) {
          bestDist = dist;
          matched = s;
        }
      }
    }
    if (!matched) {
      matched = available[0];
    }
  }

  const matchedTopRow =
    resolved.mode === 'tops'
      ? resolved.topRows.find((r) => r.size.toUpperCase() === matched.toUpperCase())
      : undefined;
  const matchedBottomRow =
    resolved.mode === 'bottoms'
      ? resolved.bottomRows.find((r) => r.size.toUpperCase() === matched.toUpperCase())
      : undefined;

  return {
    recommendedSize: matched,
    chartTab: resolved.chartTab,
    isCustomChart: resolved.isCustom,
    matchedTopRow,
    matchedBottomRow,
    fitSummary:
      resolved.mode === 'bottoms'
        ? `${h} см өндөр, ${w} кг жинд «${product.name}» өмдний ${matched} размер яг тохирно.`
        : `${h} см өндөр, ${w} кг жинд «${product.name}» загварын ${matched} размер яг тохирно.`,
    betweenNote,
    outOfRange: false,
  };
}

export const TEXT_OFFSET_LIMIT = 600;

export function sanitizeTextOffsets(raw: unknown): Record<string, TextOffset> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const entries = Object.entries(raw as Record<string, unknown>);
  if (entries.length === 0) return undefined;

  const out: Record<string, TextOffset> = {};
  let count = 0;

  for (const [rawKey, val] of entries) {
    if (count >= 160) break;
    const key = rawKey.trim();
    if (!/^[a-zA-Z0-9_]{1,64}$/.test(key)) continue;
    if (!val || typeof val !== 'object' || Array.isArray(val)) continue;
    const rec = val as Record<string, unknown>;
    const rawX = Number(rec.x);
    const rawY = Number(rec.y);
    if (!Number.isFinite(rawX) || !Number.isFinite(rawY)) continue;

    const x = Math.max(-TEXT_OFFSET_LIMIT, Math.min(TEXT_OFFSET_LIMIT, Math.round(rawX)));
    const y = Math.max(-TEXT_OFFSET_LIMIT, Math.min(TEXT_OFFSET_LIMIT, Math.round(rawY)));
    if (x === 0 && y === 0) continue;

    out[key] = { x, y };
    count += 1;
  }

  return Object.keys(out).length > 0 ? out : undefined;
}

const ALLOWED_FONT_FAMILIES = new Set<TextFontFamily>(['sans', 'display', 'script', 'mono']);
export const FONT_SIZE_MIN = 10;
export const FONT_SIZE_MAX = 96;

export function sanitizeTextStyles(raw: unknown): Record<string, TextStyleOverride> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const entries = Object.entries(raw as Record<string, unknown>);
  if (entries.length === 0) return undefined;

  const out: Record<string, TextStyleOverride> = {};
  let count = 0;

  for (const [rawKey, val] of entries) {
    if (count >= 160) break;
    const key = rawKey.trim();
    if (!/^[a-zA-Z0-9_]{1,64}$/.test(key)) continue;
    if (!val || typeof val !== 'object' || Array.isArray(val)) continue;
    const rec = val as Record<string, unknown>;

    const font =
      typeof rec.font === 'string' && ALLOWED_FONT_FAMILIES.has(rec.font as TextFontFamily)
        ? (rec.font as TextFontFamily)
        : undefined;

    const rawSize = Number(rec.fontSize);
    const fontSize =
      rec.fontSize !== undefined && Number.isFinite(rawSize) && rawSize > 0
        ? Math.max(FONT_SIZE_MIN, Math.min(FONT_SIZE_MAX, Math.round(rawSize)))
        : undefined;

    if (!font && fontSize === undefined) continue;
    out[key] = {
      ...(font ? { font } : {}),
      ...(fontSize !== undefined ? { fontSize } : {}),
    };
    count += 1;
  }

  return Object.keys(out).length > 0 ? out : undefined;
}

export function sanitizeCustomTexts(raw: unknown): CustomTextBlock[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
  const seen = new Set<string>();
  const out: CustomTextBlock[] = [];

  for (const item of raw) {
    if (out.length >= 30) break;
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const rec = item as Record<string, unknown>;

    const id = typeof rec.id === 'string' ? rec.id.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) : '';
    if (!id || seen.has(id)) continue;

    const view =
      rec.view === 'collection' || rec.view === 'sizing' || rec.view === 'store'
        ? rec.view
        : 'store';

    const text = typeof rec.text === 'string' ? rec.text.slice(0, 400) : '';
    const rawX = Number(rec.x);
    const rawY = Number(rec.y);
    const x = Number.isFinite(rawX) ? Math.max(-1200, Math.min(1200, Math.round(rawX))) : 0;
    const y = Number.isFinite(rawY) ? Math.max(-1200, Math.min(6000, Math.round(rawY))) : 120;

    const font =
      typeof rec.font === 'string' && ALLOWED_FONT_FAMILIES.has(rec.font as TextFontFamily)
        ? (rec.font as TextFontFamily)
        : undefined;

    const rawSize = Number(rec.fontSize);
    const fontSize =
      rec.fontSize !== undefined && Number.isFinite(rawSize) && rawSize > 0
        ? Math.max(FONT_SIZE_MIN, Math.min(FONT_SIZE_MAX, Math.round(rawSize)))
        : undefined;

    seen.add(id);
    out.push({
      id,
      view,
      text,
      x,
      y,
      ...(font ? { font } : {}),
      ...(fontSize !== undefined ? { fontSize } : {}),
    });
  }

  return out.length > 0 ? out : undefined;
}

export interface StatusFunnelStats {
  totalOrders: number;
  pendingCount: number;
  verifiedCount: number;
  shippedCount: number;
  cancelledCount: number;
  confirmedCount: number;
  conversionRatePct: number;
  pendingRatePct: number;
  cancellationRatePct: number;
  fulfillmentRatePct: number;
}

export function computeStatusFunnelStats(orders: Order[]): StatusFunnelStats {
  const totalOrders = orders.length;
  let pendingCount = 0;
  let verifiedCount = 0;
  let shippedCount = 0;
  let cancelledCount = 0;

  for (const o of orders) {
    if (o.status === 'pending_verification') pendingCount += 1;
    else if (o.status === 'verified') verifiedCount += 1;
    else if (o.status === 'shipped') shippedCount += 1;
    else if (o.status === 'cancelled') cancelledCount += 1;
  }

  const confirmedCount = verifiedCount + shippedCount;
  const conversionRatePct =
    totalOrders > 0 ? Math.round((confirmedCount / totalOrders) * 100) : 0;
  const pendingRatePct =
    totalOrders > 0 ? Math.round((pendingCount / totalOrders) * 100) : 0;
  const cancellationRatePct =
    totalOrders > 0 ? Math.round((cancelledCount / totalOrders) * 100) : 0;
  const fulfillmentRatePct =
    confirmedCount > 0 ? Math.round((shippedCount / confirmedCount) * 100) : 0;

  return {
    totalOrders,
    pendingCount,
    verifiedCount,
    shippedCount,
    cancelledCount,
    confirmedCount,
    conversionRatePct,
    pendingRatePct,
    cancellationRatePct,
    fulfillmentRatePct,
  };
}

export interface SizeDemandStat {
  size: string;
  soldUnits: number;
  soldRevenue: number;
  currentStock: number;
}

const SIZE_DISPLAY_ORDER = [
  'XS',
  'S',
  'M',
  'L',
  'XL',
  'XXL',
  '28',
  '30',
  '32',
  '34',
  '36',
  'OS',
];

export function computeSizeDemandStats(
  orders: Order[],
  products: Product[]
): SizeDemandStat[] {
  const map = new Map<
    string,
    { size: string; soldUnits: number; soldRevenue: number; currentStock: number }
  >();

  const ensureEntry = (rawSize: string) => {
    const clean = rawSize.trim().toUpperCase() || 'OS';
    let entry = map.get(clean);
    if (!entry) {
      entry = { size: clean, soldUnits: 0, soldRevenue: 0, currentStock: 0 };
      map.set(clean, entry);
    }
    return entry;
  };

  for (const product of products) {
    const sizes = product.sizes.length > 0 ? product.sizes : ['OS'];
    const synced = syncSizeStockDraft(sizes, product.sizeStock, product.stock);
    for (const sz of sizes) {
      const entry = ensureEntry(sz);
      entry.currentStock += Math.max(0, Math.floor(synced[sz] ?? 0));
    }
  }

  for (const order of orders) {
    if (order.status === 'cancelled') continue;
    for (const item of order.items) {
      const entry = ensureEntry(item.size);
      const qty = Math.max(0, Math.floor(item.quantity));
      entry.soldUnits += qty;
      entry.soldRevenue += Math.round(item.unitPrice * qty);
    }
  }

  return Array.from(map.values()).sort((a, b) => {
    const idxA = SIZE_DISPLAY_ORDER.indexOf(a.size);
    const idxB = SIZE_DISPLAY_ORDER.indexOf(b.size);
    if (idxA >= 0 && idxB >= 0) return idxA - idxB;
    if (idxA >= 0) return -1;
    if (idxB >= 0) return 1;
    return a.size.localeCompare(b.size);
  });
}

export interface CustomerOrderHistory {
  totalOrders: number;
  activeOrdersCount: number;
  lifetimeSpend: number;
  verifiedSpend: number;
  isRepeatCustomer: boolean;
  previousOrders: Order[];
}

export function computeCustomerOrderHistory(
  orders: Order[],
  targetOrder: Pick<Order, 'id' | 'customerPhone' | 'customerEmail'>
): CustomerOrderHistory {
  const targetPhone = normalizePhoneDigits(targetOrder.customerPhone);
  const targetEmail = targetOrder.customerEmail.trim().toLowerCase();

  const matching = orders
    .filter((o) => {
      const phoneMatch =
        targetPhone.length >= 6 && normalizePhoneDigits(o.customerPhone) === targetPhone;
      const emailMatch =
        targetEmail.length >= 4 && o.customerEmail.trim().toLowerCase() === targetEmail;
      return phoneMatch || emailMatch;
    })
    .sort((a, b) => b.createdAtMs - a.createdAtMs);

  let activeOrdersCount = 0;
  let lifetimeSpend = 0;
  let verifiedSpend = 0;

  for (const o of matching) {
    if (o.status === 'cancelled') continue;
    activeOrdersCount += 1;
    lifetimeSpend += o.total;
    if (o.status === 'verified' || o.status === 'shipped') {
      verifiedSpend += o.total;
    }
  }

  const previousOrders = matching.filter((o) => o.id !== targetOrder.id);

  return {
    totalOrders: matching.length,
    activeOrdersCount,
    lifetimeSpend: Math.round(lifetimeSpend * 100) / 100,
    verifiedSpend: Math.round(verifiedSpend * 100) / 100,
    isRepeatCustomer: matching.length > 1,
    previousOrders,
  };
}

export interface StructuredDeliveryAddress {
  provinceCity: string;
  districtSoum: string;
  khorooBag: string;
  building: string;
  apartment: string;
  extraNote?: string;
}

export interface DeliveryAddressErrors {
  provinceCity?: string;
  districtSoum?: string;
  khorooBag?: string;
  building?: string;
  apartment?: string;
}

export function buildFormattedShippingAddress(parts: StructuredDeliveryAddress): string {
  const segments = [
    parts.districtSoum.trim(),
    parts.khorooBag.trim(),
    parts.building.trim() ? `Байр: ${parts.building.trim()}` : '',
    parts.apartment.trim() ? `Тоот: ${parts.apartment.trim()}` : '',
  ].filter(Boolean);
  const core = segments.join(', ');
  const extra = parts.extraNote?.trim();
  const full = extra ? `${core} (${extra})` : core;
  return truncateForBlueprint(full, BLUEPRINT_LIMITS.shippingAddressMax);
}

export function validateStructuredDeliveryAddress(parts: StructuredDeliveryAddress): {
  valid: boolean;
  errors: DeliveryAddressErrors;
} {
  const errors: DeliveryAddressErrors = {};
  if (parts.provinceCity.trim().length < 2) {
    errors.provinceCity = 'Хот эсвэл аймгаа сонгоно уу.';
  }
  if (!parts.districtSoum.trim()) {
    errors.districtSoum = 'Дүүрэг эсвэл сумаа сонгоно уу.';
  }
  if (!parts.khorooBag.trim()) {
    errors.khorooBag = 'Хороо эсвэл багаа сонгоно уу.';
  }
  if (!parts.building.trim()) {
    errors.building = 'Байрны нэр эсвэл дугаараа оруулна уу.';
  }
  if (!parts.apartment.trim()) {
    errors.apartment = 'Хаалганы тоотоо оруулна уу.';
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export interface DropCountdownParts {
  valid: boolean;
  expired: boolean;
  totalMs: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

export function isDropBannerActive(
  siteContent?: Pick<SiteContent, 'dropBannerEnabled'> | null
): boolean {
  return String(siteContent?.dropBannerEnabled ?? '').trim().toLowerCase() === 'true';
}

export function computeDropCountdown(
  targetIso: string | undefined | null,
  nowMs: number = Date.now()
): DropCountdownParts {
  const trimmed = String(targetIso ?? '').trim();
  if (!trimmed) {
    return {
      valid: false,
      expired: false,
      totalMs: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
    };
  }
  const targetMs = Date.parse(trimmed);
  if (!Number.isFinite(targetMs)) {
    return {
      valid: false,
      expired: false,
      totalMs: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
    };
  }
  const diff = targetMs - nowMs;
  if (diff <= 0) {
    return {
      valid: true,
      expired: true,
      totalMs: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
    };
  }
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return {
    valid: true,
    expired: false,
    totalMs: diff,
    days,
    hours,
    minutes,
    seconds,
  };
}

export function isoToDatetimeLocalInput(iso: string | undefined | null): string {
  const trimmed = String(iso ?? '').trim();
  if (!trimmed) return '';
  const ms = Date.parse(trimmed);
  if (!Number.isFinite(ms)) return '';
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function datetimeLocalInputToIso(localVal: string | undefined | null): string {
  const trimmed = String(localVal ?? '').trim();
  if (!trimmed) return '';
  const d = new Date(trimmed);
  if (!Number.isFinite(d.getTime())) return '';
  return d.toISOString();
}

export function normalizeOrderLookupNumber(orderNumber: string): string {
  return orderNumber
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '')
    .replace(/[^A-Z0-9-]/g, '');
}

export function normalizeLookupPhoneDigits(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('976')) {
    return digits.slice(3);
  }
  return digits;
}

export function buildOrderItemsSummary(
  items: Array<{ name: string; size: string; quantity: number }>
): string[] {
  const out = items
    .slice(0, BLUEPRINT_LIMITS.maxLineItems)
    .map((item) => {
      const qty = Math.max(1, Math.floor(Number(item.quantity) || 1));
      const cleanName = truncateForBlueprint(item.name || 'Бараа', 90);
      const cleanSize = truncateForBlueprint(item.size || 'OS', 16);
      return truncateForBlueprint(`${qty}x ${cleanName} (${cleanSize})`, 140);
    })
    .filter((line) => line.length > 0);
  return out.length > 0 ? out : ['1x Zyvesque Захиалга'];
}

export async function buildOrderLookupId(
  orderNumber: string,
  customerPhone: string
): Promise<string> {
  const cleanOrder = normalizeOrderLookupNumber(orderNumber);
  const cleanPhone = normalizeLookupPhoneDigits(customerPhone);
  if (cleanOrder.length < 4 || cleanPhone.length < 8) return '';

  const payload = `${cleanOrder}::${cleanPhone}`;
  const subtle = globalThis.crypto?.subtle;
  if (subtle) {
    const encoded = new TextEncoder().encode(payload);
    const hashBuf = await subtle.digest('SHA-256', encoded);
    const hex = Array.from(new Uint8Array(hashBuf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    return `trk_${hex.slice(0, 32)}`;
  }

  // Deterministic fallback hash if Web Crypto is unavailable in an exotic runtime
  let h1 = 0xdeadbeef ^ payload.length;
  let h2 = 0x41c6ce57 ^ payload.length;
  for (let i = 0; i < payload.length; i++) {
    const ch = payload.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  const part1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const part2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `trk_${part1}${part2}`;
}

export async function buildPhoneLookupHash(customerPhone: string): Promise<string> {
  const cleanPhone = normalizeLookupPhoneDigits(customerPhone);
  if (cleanPhone.length < 8) return '';

  const payload = `zyv-phone-v1::${cleanPhone}`;
  const subtle = globalThis.crypto?.subtle;
  if (subtle) {
    const encoded = new TextEncoder().encode(payload);
    const hashBuf = await subtle.digest('SHA-256', encoded);
    const hex = Array.from(new Uint8Array(hashBuf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    return `ph_${hex.slice(0, 40)}`;
  }

  let h1 = 0xdeadbeef ^ payload.length;
  let h2 = 0x41c6ce57 ^ payload.length;
  for (let i = 0; i < payload.length; i++) {
    const ch = payload.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  const part1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const part2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `ph_${part1}${part2}`;
}

export const CART_STORAGE_KEY = 'zyv-cart-v1';

export function loadPersistedCart(): CartItem[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: CartItem[] = [];
    for (const item of parsed.slice(0, BLUEPRINT_LIMITS.maxLineItems)) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      const productId = typeof rec.productId === 'string' ? rec.productId.trim() : '';
      const sku = typeof rec.sku === 'string' ? rec.sku.trim() : '';
      const name = typeof rec.name === 'string' ? rec.name.trim() : '';
      const size = typeof rec.size === 'string' ? rec.size.trim() : '';
      const unitPrice = Number(rec.unitPrice);
      const quantity = Math.floor(Number(rec.quantity));
      if (!productId || !sku || !name || !size || !Number.isFinite(unitPrice) || unitPrice < 0 || !Number.isFinite(quantity) || quantity <= 0) {
        continue;
      }
      out.push({
        productId,
        sku,
        name,
        category: typeof rec.category === 'string' && rec.category.trim() ? rec.category.trim() : 'Hoodies',
        garmentType: (['hoodie', 'tee', 'jacket', 'cargo', 'cap', 'beanie'].includes(String(rec.garmentType))
          ? rec.garmentType
          : 'hoodie') as CartItem['garmentType'],
        motifType: (['spike', 'chain', 'fluid', 'reticle', 'orb', 'crest'].includes(String(rec.motifType))
          ? rec.motifType
          : 'spike') as CartItem['motifType'],
        imageUrl: typeof rec.imageUrl === 'string' && rec.imageUrl.trim() ? rec.imageUrl : undefined,
        size,
        unitPrice,
        quantity: Math.min(99, quantity),
      });
    }
    return out;
  } catch {
    return [];
  }
}

export function savePersistedCart(cart: CartItem[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    if (cart.length === 0) {
      window.localStorage.removeItem(CART_STORAGE_KEY);
      return;
    }
    window.localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify(cart.slice(0, BLUEPRINT_LIMITS.maxLineItems))
    );
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function reconcileCartWithCatalog(
  cart: CartItem[],
  products: Product[],
  nowMs: number = Date.now()
): CartItem[] {
  if (cart.length === 0 || products.length === 0) return cart;
  const byId = new Map(products.map((p) => [p.id, p]));
  const reconciled: CartItem[] = [];
  for (const item of cart) {
    const live = byId.get(item.productId);
    if (!live || !live.active || !isProductReleased(live, nowMs)) {
      continue;
    }
    const maxForSize = getSizeStock(live, item.size);
    if (maxForSize <= 0) {
      continue;
    }
    const clampedQty = Math.max(1, Math.min(item.quantity, maxForSize));
    reconciled.push({
      ...item,
      sku: live.sku,
      name: live.name,
      category: live.category,
      garmentType: live.garmentType,
      motifType: live.motifType,
      imageUrl: live.imageUrl,
      unitPrice: live.price,
      quantity: clampedQty,
    });
  }
  return reconciled;
}

// =========================================================================
// Admin Cost Price & Profit Analytics
// =========================================================================

export function computeUnitProfit(
  sellingPrice: number,
  costPrice?: number | null
): UnitProfitStats {
  const safePrice = Number.isFinite(sellingPrice) ? Math.max(0, sellingPrice) : 0;
  if (
    costPrice === undefined ||
    costPrice === null ||
    typeof costPrice !== 'number' ||
    !Number.isFinite(costPrice) ||
    costPrice < 0
  ) {
    return {
      sellingPrice: safePrice,
      costPrice: null,
      unitProfit: null,
      marginPct: null,
    };
  }
  const unitProfit = Math.round((safePrice - costPrice) * 100) / 100;
  const marginPct = safePrice > 0 ? Math.round((unitProfit / safePrice) * 1000) / 10 : 0;
  return {
    sellingPrice: safePrice,
    costPrice,
    unitProfit,
    marginPct,
  };
}

export function computeProfitMetrics(
  orders: Order[],
  products: Product[],
  productCosts: ProductCostMap,
  options?: { verifiedOnly?: boolean }
): ProfitMetrics {
  const verifiedOnly = Boolean(options?.verifiedOnly);
  const productById = new Map<string, Product>();
  const productBySku = new Map<string, Product>();
  for (const p of products) {
    productById.set(p.id, p);
    productBySku.set(p.sku.trim().toUpperCase(), p);
  }

  const resolveCost = (productId: string, sku: string): number | null => {
    const direct = productCosts[productId];
    if (typeof direct === 'number' && Number.isFinite(direct) && direct >= 0) {
      return direct;
    }
    const cleanSku = sku.trim().toUpperCase();
    const matched = productBySku.get(cleanSku);
    if (matched) {
      const byMatched = productCosts[matched.id];
      if (typeof byMatched === 'number' && Number.isFinite(byMatched) && byMatched >= 0) {
        return byMatched;
      }
    }
    const lowerId = productId.toLowerCase();
    const byLower = productCosts[lowerId];
    if (typeof byLower === 'number' && Number.isFinite(byLower) && byLower >= 0) {
      return byLower;
    }
    return null;
  };

  interface AccumRow {
    productId: string;
    sku: string;
    name: string;
    category: ProductCategory;
    sellingPrice: number;
    costPrice: number | null;
    unitsSold: number;
    netRevenue: number;
    trackedRevenue: number;
    totalCost: number;
    hasMissingCostSale: boolean;
    stock: number;
  }

  const rowMap = new Map<string, AccumRow>();
  let inventorySellingValue = 0;
  let inventoryCostValue = 0;
  let inventoryPotentialProfit = 0;
  let inventoryTrackedProducts = 0;

  for (const p of products) {
    const stock = getTotalProductStock(p);
    const cost = resolveCost(p.id, p.sku);
    inventorySellingValue += stock * Math.max(0, p.price);
    if (cost !== null) {
      inventoryTrackedProducts += 1;
      inventoryCostValue += stock * cost;
      inventoryPotentialProfit += stock * (p.price - cost);
    }
    rowMap.set(p.id, {
      productId: p.id,
      sku: p.sku,
      name: p.name,
      category: p.category,
      sellingPrice: p.price,
      costPrice: cost,
      unitsSold: 0,
      netRevenue: 0,
      trackedRevenue: 0,
      totalCost: 0,
      hasMissingCostSale: false,
      stock,
    });
  }

  let totalOrders = 0;
  let netRevenue = 0;
  let trackedRevenue = 0;
  let untrackedRevenue = 0;
  let totalDiscounts = 0;
  let totalCost = 0;
  let missingCostUnits = 0;

  for (const order of orders) {
    if (order.status === 'cancelled') continue;
    if (verifiedOnly && order.status !== 'verified' && order.status !== 'shipped') continue;

    totalOrders += 1;
    const orderItemsSubtotal = order.items.reduce(
      (sum, item) => sum + Math.max(0, item.unitPrice) * Math.max(0, item.quantity),
      0
    );
    const rawDiscount = Math.max(0, Number(order.discountAmount ?? 0) || 0);
    const appliedDiscount = Math.min(orderItemsSubtotal, rawDiscount);
    totalDiscounts += appliedDiscount;
    const discountFactor =
      orderItemsSubtotal > 0 ? (orderItemsSubtotal - appliedDiscount) / orderItemsSubtotal : 1;

    for (const item of order.items) {
      const qty = Math.max(0, Math.floor(item.quantity));
      if (qty <= 0) continue;
      const lineNetRev = Math.max(0, item.unitPrice) * qty * discountFactor;
      netRevenue += lineNetRev;

      const matchedProduct =
        productById.get(item.productId) ?? productBySku.get(item.sku.trim().toUpperCase());
      const rowKey = matchedProduct ? matchedProduct.id : item.productId || item.sku;
      const cost = resolveCost(item.productId, item.sku);

      let row = rowMap.get(rowKey);
      if (!row) {
        row = {
          productId: rowKey,
          sku: item.sku,
          name: item.name,
          category: item.category,
          sellingPrice: item.unitPrice,
          costPrice: cost,
          unitsSold: 0,
          netRevenue: 0,
          trackedRevenue: 0,
          totalCost: 0,
          hasMissingCostSale: false,
          stock: 0,
        };
        rowMap.set(rowKey, row);
      }

      row.unitsSold += qty;
      row.netRevenue += lineNetRev;

      if (cost !== null) {
        const lineCost = cost * qty;
        row.trackedRevenue += lineNetRev;
        row.totalCost += lineCost;
        trackedRevenue += lineNetRev;
        totalCost += lineCost;
      } else {
        row.hasMissingCostSale = true;
        untrackedRevenue += lineNetRev;
        missingCostUnits += qty;
      }
    }
  }

  const byProduct: ProductProfitStat[] = Array.from(rowMap.values()).map((r) => {
    const unit = computeUnitProfit(r.sellingPrice, r.costPrice);
    const realizedProfit = Math.round((r.trackedRevenue - r.totalCost) * 100) / 100;
    const realizedMarginPct =
      r.trackedRevenue > 0 ? Math.round((realizedProfit / r.trackedRevenue) * 1000) / 10 : null;
    const potentialProfit =
      unit.unitProfit !== null ? Math.round(r.stock * unit.unitProfit * 100) / 100 : null;

    return {
      productId: r.productId,
      sku: r.sku,
      name: r.name,
      category: r.category,
      sellingPrice: r.sellingPrice,
      costPrice: unit.costPrice,
      unitProfit: unit.unitProfit,
      marginPct: unit.marginPct,
      unitsSold: r.unitsSold,
      netRevenue: Math.round(r.netRevenue * 100) / 100,
      totalCost: Math.round(r.totalCost * 100) / 100,
      realizedProfit,
      realizedMarginPct,
      hasMissingCostSale: r.hasMissingCostSale,
      stock: r.stock,
      potentialProfit,
    };
  });

  byProduct.sort(
    (a, b) =>
      b.realizedProfit - a.realizedProfit ||
      b.netRevenue - a.netRevenue ||
      (b.potentialProfit ?? -Infinity) - (a.potentialProfit ?? -Infinity)
  );

  const grossProfit = Math.round((trackedRevenue - totalCost) * 100) / 100;
  const marginPct = trackedRevenue > 0 ? Math.round((grossProfit / trackedRevenue) * 1000) / 10 : 0;
  const missingCostProductCount = products.filter(
    (p) => resolveCost(p.id, p.sku) === null
  ).length;

  return {
    totalOrders,
    netRevenue: Math.round(netRevenue * 100) / 100,
    trackedRevenue: Math.round(trackedRevenue * 100) / 100,
    untrackedRevenue: Math.round(untrackedRevenue * 100) / 100,
    totalDiscounts: Math.round(totalDiscounts * 100) / 100,
    totalCost: Math.round(totalCost * 100) / 100,
    grossProfit,
    marginPct,
    missingCostUnits,
    missingCostProductCount,
    inventorySellingValue: Math.round(inventorySellingValue * 100) / 100,
    inventoryCostValue: Math.round(inventoryCostValue * 100) / 100,
    inventoryPotentialProfit: Math.round(inventoryPotentialProfit * 100) / 100,
    inventoryTrackedProducts,
    byProduct,
  };
}

export function isOrderPaymentExpired(
  order: { status: OrderStatus; paymentExpiresAt?: string },
  nowMs: number = Date.now()
): boolean {
  if (order.status !== 'pending_verification') return false;
  const raw = String(order.paymentExpiresAt ?? '').trim();
  if (!raw) return false;
  const expiresMs = Date.parse(raw);
  if (!Number.isFinite(expiresMs)) return false;
  return expiresMs <= nowMs;
}

export function formatOrderCountdown(
  expiresAtIso?: string,
  nowMs: number = Date.now()
): { expired: boolean; remainingMs: number; label: string } | null {
  const raw = String(expiresAtIso ?? '').trim();
  if (!raw) return null;
  const expiresMs = Date.parse(raw);
  if (!Number.isFinite(expiresMs)) return null;
  const remainingMs = Math.max(0, expiresMs - nowMs);
  if (remainingMs <= 0) {
    return { expired: true, remainingMs: 0, label: '00:00' };
  }
  const totalSec = Math.ceil(remainingMs / 1000);
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const label =
    hours > 0
      ? `${hours}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
      : `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  return { expired: false, remainingMs, label };
}
