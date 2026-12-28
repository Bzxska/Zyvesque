import { signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, BOOTSTRAPPED_ADMIN_EMAILS, db, googleProvider } from '../firebase';
import {
  DEFAULT_SITE_CONTENT,
  DEFAULT_STORE_CONFIG,
} from '../data/seedCatalog';
import type {
  AdminUserRecord,
  CartItem,
  CheckoutFormInput,
  Order,
  OrderStatus,
  Product,
  PromoCode,
  PublicOrderStatus,
  SiteContent,
  StoreCategory,
  StoreConfig,
} from '../types/store';
import {
  BLUEPRINT_LIMITS,
  buildDefaultTransferRef,
  buildOrderItemsSummary,
  buildOrderLookupId,
  buildPhoneLookupHash,
  calculateOrderSummary,
  computeTotalStockFromSizes,
  generateOrderNumber,
  resolveProductCardDisplay,
  resolveStoreSizeCharts,
  sanitizeCustomSizeChart,
  sanitizeCustomTexts,
  sanitizeTextOffsets,
  sanitizeTextStyles,
  sortCatalogProducts,
  truncateForBlueprint,
} from '../utils/storeLogic';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export function getUserCandidateEmails(user: User | null): string[] {
  if (!user) return [];
  const emails = new Set<string>();
  if (user.email?.trim()) {
    emails.add(user.email.trim().toLowerCase());
  }
  for (const provider of user.providerData ?? []) {
    if (provider?.email?.trim()) {
      emails.add(provider.email.trim().toLowerCase());
    }
  }
  return Array.from(emails);
}

export function isVerifiedAuthUser(user: User | null): boolean {
  if (!user) return false;
  if (user.emailVerified) return true;
  return (user.providerData ?? []).some((p) => p?.providerId === 'google.com');
}

export async function checkIsAdmin(user: User | null): Promise<boolean> {
  if (!user || !isVerifiedAuthUser(user)) return false;
  const candidateEmails = getUserCandidateEmails(user);
  if (
    candidateEmails.some((candidate) =>
      BOOTSTRAPPED_ADMIN_EMAILS.some((email) => email.toLowerCase() === candidate)
    )
  ) {
    return true;
  }
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch (error) {
    console.warn(
      'Admin role check fallback to false:',
      error instanceof Error ? error.message : String(error)
    );
    return false;
  }
}

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

function parseSizeStockMap(raw: unknown): Record<string, number> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const entries = Object.entries(raw as Record<string, unknown>);
  if (entries.length === 0) return undefined;
  const out: Record<string, number> = {};
  for (const [k, v] of entries.slice(0, 10)) {
    const cleanKey = String(k).trim().slice(0, 16);
    if (!cleanKey) continue;
    out[cleanKey] = Math.min(100000, Math.max(0, Math.floor(Number(v) || 0)));
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export function subscribeProducts(
  onData: (products: Product[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'products';
  const q = query(collection(db, path));
  return onSnapshot(
    q,
    (snapshot) => {
      if (snapshot.empty) {
        onData([]);
        return;
      }
      const list: Product[] = snapshot.docs.map((d) => {
        const data = d.data();
        const sizes = Array.isArray(data.sizes) ? data.sizes.map(String) : ['M', 'L'];
        const sizeStock = parseSizeStockMap(data.sizeStock);
        const totalStock = sizeStock
          ? computeTotalStockFromSizes(sizeStock, sizes)
          : Number(data.stock ?? 0);
        return {
          id: d.id,
          name: String(data.name ?? ''),
          sku: String(data.sku ?? ''),
          category: data.category as Product['category'],
          price: Number(data.price ?? 0),
          description: String(data.description ?? ''),
          fabricSpec: String(data.fabricSpec ?? ''),
          motifType: (data.motifType as Product['motifType']) ?? 'spike',
          garmentType: data.garmentType as Product['garmentType'],
          sizes,
          stock: totalStock,
          sizeStock,
          unlimitedStock: Boolean(data.unlimitedStock),
          featured: Boolean(data.featured ?? false),
          displayOrder: typeof data.displayOrder === 'number' ? data.displayOrder : undefined,
          dropTag: data.dropTag
            ? String(data.dropTag) === 'Цуврал 04'
              ? 'Анхны Цуглуулга'
              : String(data.dropTag)
            : undefined,
          releaseAt:
            typeof data.releaseAt === 'string' && data.releaseAt.trim()
              ? data.releaseAt.trim().slice(0, 40)
              : undefined,
          restockAt:
            typeof data.restockAt === 'string' && data.restockAt.trim()
              ? data.restockAt.trim().slice(0, 40)
              : undefined,
          imageUrl: typeof data.imageUrl === 'string' && data.imageUrl.trim() ? data.imageUrl : undefined,
          galleryUrls: Array.isArray(data.galleryUrls)
            ? data.galleryUrls.map(String).filter((u) => u.trim().length > 0).slice(0, 4)
            : undefined,
          customSizeChart: sanitizeCustomSizeChart(data.customSizeChart),
          active: Boolean(data.active ?? true),
          createdAt: data.createdAt ? toMillis(data.createdAt) : undefined,
          updatedAt: data.updatedAt ? toMillis(data.updatedAt) : undefined,
        };
      });
      onData(sortCatalogProducts(list));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

function parseSiteContentMap(raw: unknown): Partial<SiteContent> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const rec = raw as Record<string, unknown>;
  const out: Partial<SiteContent> = {};
  for (const key of Object.keys(DEFAULT_SITE_CONTENT) as Array<keyof SiteContent>) {
    const v = rec[key];
    if (typeof v === 'string') {
      out[key] = v;
    }
  }
  return out;
}

function parseCategoriesArray(raw: unknown): StoreCategory[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const seen = new Set<string>();
  const out: StoreCategory[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const id = typeof rec.id === 'string' ? rec.id.trim().slice(0, 40) : '';
    const label = typeof rec.label === 'string' ? rec.label.trim().slice(0, 60) : '';
    if (!id || !label || seen.has(id)) continue;
    seen.add(id);
    out.push({ id, label });
    if (out.length >= 20) break;
  }
  return out;
}

function parsePromoCodesArray(raw: unknown): PromoCode[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const seen = new Set<string>();
  const out: PromoCode[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const code =
      typeof rec.code === 'string'
        ? rec.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32)
        : '';
    if (code.length < 2 || seen.has(code)) continue;
    seen.add(code);
    const type = rec.type === 'fixed' ? 'fixed' : 'percent';
    const rawVal = Math.max(0, Math.min(50000000, Math.round(Number(rec.value) || 0)));
    const value = type === 'percent' ? Math.min(100, rawVal) : rawVal;
    const minSubtotal =
      typeof rec.minSubtotal === 'number' && rec.minSubtotal > 0
        ? Math.min(50000000, Math.round(rec.minSubtotal))
        : undefined;
    const expiresAt =
      typeof rec.expiresAt === 'string' && rec.expiresAt.trim() && Number.isFinite(Date.parse(rec.expiresAt.trim()))
        ? rec.expiresAt.trim().slice(0, 40)
        : undefined;
    const maxUses =
      typeof rec.maxUses === 'number' && rec.maxUses >= 1
        ? Math.min(100000, Math.floor(rec.maxUses))
        : undefined;
    out.push({
      code,
      type,
      value,
      ...(minSubtotal !== undefined ? { minSubtotal } : {}),
      ...(expiresAt !== undefined ? { expiresAt } : {}),
      ...(maxUses !== undefined ? { maxUses } : {}),
      active: Boolean(rec.active ?? true),
    });
    if (out.length >= 20) break;
  }
  return out;
}

export function subscribeStoreConfig(
  onData: (config: StoreConfig, existsInDb: boolean) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'storeConfig/main';
  return onSnapshot(
    doc(db, 'storeConfig', 'main'),
    (snap) => {
      if (!snap.exists()) {
        onData(DEFAULT_STORE_CONFIG, false);
        return;
      }
      const data = snap.data();
      onData(
        {
          bankName: String(data.bankName ?? DEFAULT_STORE_CONFIG.bankName),
          accountHolder: String(data.accountHolder ?? DEFAULT_STORE_CONFIG.accountHolder),
          accountNumber: String(data.accountNumber ?? DEFAULT_STORE_CONFIG.accountNumber),
          transferInstructions: String(
            data.transferInstructions ?? DEFAULT_STORE_CONFIG.transferInstructions
          ),
          currency: String(data.currency ?? DEFAULT_STORE_CONFIG.currency),
          freeShippingThreshold: Number(
            data.freeShippingThreshold ?? DEFAULT_STORE_CONFIG.freeShippingThreshold
          ),
          flatShippingFee: Number(data.flatShippingFee ?? DEFAULT_STORE_CONFIG.flatShippingFee),
          orderExpiryMinutes:
            typeof data.orderExpiryMinutes === 'number' && Number.isFinite(data.orderExpiryMinutes)
              ? Math.min(1440, Math.max(0, Math.floor(data.orderExpiryMinutes)))
              : DEFAULT_STORE_CONFIG.orderExpiryMinutes ?? 30,
          frontPageProductLimit:
            typeof data.frontPageProductLimit === 'number' &&
            Number.isFinite(data.frontPageProductLimit)
              ? Math.min(200, Math.max(0, Math.floor(data.frontPageProductLimit)))
              : 0,
          productCardDisplay: resolveProductCardDisplay({
            productCardDisplay: data.productCardDisplay as StoreConfig['productCardDisplay'],
          }),
          categories: parseCategoriesArray(data.categories),
          promoCodes: parsePromoCodesArray(data.promoCodes) ?? [],
          sizeCharts: resolveStoreSizeCharts({
            sizeCharts: data.sizeCharts as StoreConfig['sizeCharts'],
          }),
          siteContent: parseSiteContentMap(data.siteContent),
          textOffsets: sanitizeTextOffsets(data.textOffsets),
          textStyles: sanitizeTextStyles(data.textStyles),
          customTexts: sanitizeCustomTexts(data.customTexts),
        },
        true
      );
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

function mapOrderDoc(id: string, data: Record<string, unknown>): Order {
  const rawItems = Array.isArray(data.items) ? data.items : [];
  return {
    id,
    orderNumber: String(data.orderNumber ?? ''),
    userId: String(data.userId ?? ''),
    customerName: String(data.customerName ?? ''),
    customerEmail: String(data.customerEmail ?? ''),
    customerPhone: String(data.customerPhone ?? ''),
    shippingAddress: String(data.shippingAddress ?? ''),
    city: String(data.city ?? ''),
    postalCode: String(data.postalCode ?? ''),
    items: rawItems.map((item) => {
      const rec = item as Record<string, unknown>;
      return {
        productId: String(rec.productId ?? ''),
        sku: String(rec.sku ?? ''),
        name: String(rec.name ?? ''),
        category: (rec.category as Product['category']) ?? 'Hoodies',
        size: String(rec.size ?? 'L'),
        unitPrice: Number(rec.unitPrice ?? 0),
        quantity: Number(rec.quantity ?? 1),
      };
    }),
    itemsCount: Number(data.itemsCount ?? 0),
    subtotal: Number(data.subtotal ?? 0),
    discountAmount: typeof data.discountAmount === 'number' ? data.discountAmount : undefined,
    promoCode: typeof data.promoCode === 'string' && data.promoCode ? data.promoCode : undefined,
    shippingFee: Number(data.shippingFee ?? 0),
    total: Number(data.total ?? 0),
    paymentMethod: 'bank_transfer',
    bankTransferRef: String(data.bankTransferRef ?? ''),
    senderBankName: String(data.senderBankName ?? ''),
    senderAccountName: String(data.senderAccountName ?? ''),
    transferNote: data.transferNote ? String(data.transferNote) : undefined,
    status: (data.status as OrderStatus) ?? 'pending_verification',
    stockDeducted: Boolean(data.stockDeducted ?? false),
    paymentExpiresAt:
      typeof data.paymentExpiresAt === 'string' && data.paymentExpiresAt.trim()
        ? data.paymentExpiresAt.trim().slice(0, 40)
        : undefined,
    adminNotes: data.adminNotes ? String(data.adminNotes) : undefined,
    verifiedBy: data.verifiedBy ? String(data.verifiedBy) : undefined,
    createdAtMs: toMillis(data.createdAt),
    updatedAtMs: toMillis(data.updatedAt),
  };
}

export function subscribeAllOrdersAdmin(
  onData: (orders: Order[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'orders';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const orders = snapshot.docs.map((d) => mapOrderDoc(d.id, d.data()));
      onData(orders);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeUserOrders(
  uid: string,
  onData: (orders: Order[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'orders';
  const q = query(collection(db, path), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const orders = snapshot.docs
        .map((d) => mapOrderDoc(d.id, d.data()))
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(orders);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

interface ServerCheckoutValidationResponse {
  ok: boolean;
  error?: string;
  code?: string;
  serverNowMs?: number;
  items?: Array<{
    productId: string;
    sku: string;
    name: string;
    category: string;
    size: string;
    unitPrice: number;
    quantity: number;
  }>;
  itemsCount?: number;
  subtotal?: number;
  discountAmount?: number;
  appliedPromoCode?: string;
  promoError?: string;
  shippingFee?: number;
  total?: number;
  orderExpiryMinutes?: number;
  paymentExpiresAt?: string;
}

async function requestServerCheckoutValidation(
  cart: CartItem[],
  promoCode?: string
): Promise<ServerCheckoutValidationResponse | null> {
  try {
    const resp = await fetch('/api/checkout/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: cart.map((item) => ({
          productId: item.productId,
          size: item.size,
          quantity: item.quantity,
        })),
        promoCode: promoCode?.trim() || undefined,
      }),
    });
    const contentType = resp.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return null;
    }
    const data = (await resp.json()) as ServerCheckoutValidationResponse;
    if (!resp.ok) {
      // Throw real business validation errors (400/409: out of stock, inactive, unreleased).
      if (resp.status >= 400 && resp.status < 500 && data?.error) {
        throw new Error(data.error);
      }
      return null;
    }
    return data.ok ? data : null;
  } catch (err) {
    // Re-throw explicit validation rejections; only fall back on network/404 static host errors.
    if (err instanceof Error && !err.message.toLowerCase().includes('fetch')) {
      throw err;
    }
    return null;
  }
}

export async function createBankTransferOrder(params: {
  user: User | null;
  cart: CartItem[];
  form: CheckoutFormInput;
  config: StoreConfig;
}): Promise<Order> {
  const { user, cart, form, config } = params;
  const actorUid = user && user.emailVerified ? user.uid : 'guest';
  const boundedCart = cart.slice(0, BLUEPRINT_LIMITS.maxLineItems);

  // Step 1: Authoritative server-side price, stock, release, and promo validation
  const serverQuote = await requestServerCheckoutValidation(boundedCart, form.promoCode);
  const now = serverQuote?.serverNowMs ?? Date.now();
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  const orderNumber = generateOrderNumber(now, suffix);
  const orderId = `ord_${now}_${suffix.toLowerCase()}`;
  const path = `orders/${orderId}`;

  let itemsPayload: Array<{
    productId: string;
    sku: string;
    name: string;
    category: string;
    size: string;
    unitPrice: number;
    quantity: number;
  }>;
  let totals: {
    itemsCount: number;
    subtotal: number;
    discountAmount: number;
    appliedPromoCode?: string;
    shippingFee: number;
    total: number;
  };
  let paymentExpiresAt: string | undefined;

  if (serverQuote && Array.isArray(serverQuote.items) && serverQuote.items.length > 0) {
    itemsPayload = serverQuote.items.map((item) => ({
      productId: item.productId,
      sku: truncateForBlueprint(item.sku, 40),
      name: truncateForBlueprint(item.name, 120),
      category: item.category,
      size: truncateForBlueprint(item.size, 16),
      unitPrice: item.unitPrice,
      quantity: item.quantity,
    }));
    totals = {
      itemsCount: Number(serverQuote.itemsCount ?? itemsPayload.reduce((s, i) => s + i.quantity, 0)),
      subtotal: Number(serverQuote.subtotal ?? 0),
      discountAmount: Number(serverQuote.discountAmount ?? 0),
      appliedPromoCode: serverQuote.appliedPromoCode,
      shippingFee: Number(serverQuote.shippingFee ?? 0),
      total: Number(serverQuote.total ?? 0),
    };
    paymentExpiresAt = serverQuote.paymentExpiresAt;
  } else {
    let promoUsageCounts: Record<string, number> | undefined;
    const rawPromoCode = form.promoCode?.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (rawPromoCode) {
      const usedCount = await getPromoUsageCount(rawPromoCode);
      promoUsageCounts = { [rawPromoCode]: usedCount };
    }
    const localTotals = calculateOrderSummary(boundedCart, config, form.promoCode, {
      nowMs: now,
      usageCounts: promoUsageCounts,
    });
    itemsPayload = boundedCart.map((item) => ({
      productId: item.productId,
      sku: item.sku,
      name: truncateForBlueprint(item.name, 120),
      category: item.category,
      size: truncateForBlueprint(item.size, 16),
      unitPrice: item.unitPrice,
      quantity: item.quantity,
    }));
    totals = {
      itemsCount: localTotals.itemsCount,
      subtotal: localTotals.subtotal,
      discountAmount: localTotals.discountAmount,
      appliedPromoCode: localTotals.appliedPromoCode,
      shippingFee: localTotals.shippingFee,
      total: localTotals.total,
    };
    const expiryMinutes =
      typeof config.orderExpiryMinutes === 'number' && Number.isFinite(config.orderExpiryMinutes)
        ? Math.min(1440, Math.max(0, Math.floor(config.orderExpiryMinutes)))
        : 30;
    if (expiryMinutes > 0) {
      paymentExpiresAt = new Date(now + expiryMinutes * 60_000).toISOString();
    }
  }

  const trimmedNote = truncateForBlueprint(form.transferNote, BLUEPRINT_LIMITS.transferNoteMax);

  const firestorePayload: Record<string, unknown> = {
    orderNumber,
    userId: actorUid,
    customerName: truncateForBlueprint(form.customerName, BLUEPRINT_LIMITS.customerNameMax),
    customerEmail: truncateForBlueprint(form.customerEmail, BLUEPRINT_LIMITS.customerEmailMax),
    customerPhone: truncateForBlueprint(form.customerPhone, BLUEPRINT_LIMITS.customerPhoneMax),
    shippingAddress: truncateForBlueprint(form.shippingAddress, BLUEPRINT_LIMITS.shippingAddressMax),
    city: truncateForBlueprint(form.city, BLUEPRINT_LIMITS.cityMax),
    postalCode: truncateForBlueprint(form.postalCode.trim() || '00000', BLUEPRINT_LIMITS.postalCodeMax),
    items: itemsPayload,
    itemsCount: totals.itemsCount,
    subtotal: totals.subtotal,
    shippingFee: totals.shippingFee,
    total: totals.total,
    paymentMethod: 'bank_transfer',
    bankTransferRef: truncateForBlueprint(
      form.bankTransferRef.trim() || buildDefaultTransferRef(form.customerName, form.customerPhone),
      BLUEPRINT_LIMITS.bankTransferRefMax
    ),
    senderBankName: truncateForBlueprint(form.senderBankName, BLUEPRINT_LIMITS.senderBankNameMax),
    senderAccountName: truncateForBlueprint(form.senderAccountName, BLUEPRINT_LIMITS.senderAccountNameMax),
    status: 'pending_verification',
    stockDeducted: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (paymentExpiresAt) {
    firestorePayload.paymentExpiresAt = truncateForBlueprint(paymentExpiresAt, 40);
  }

  if (totals.appliedPromoCode && totals.discountAmount > 0) {
    firestorePayload.promoCode = truncateForBlueprint(totals.appliedPromoCode, 32);
    firestorePayload.discountAmount = totals.discountAmount;
  }

  if (trimmedNote.length > 0) {
    firestorePayload.transferNote = trimmedNote;
  }

  // Step 2: Atomic Firestore transaction — verify live per-size stock, reserve inventory, and create order
  const orderRef = doc(db, 'orders', orderId);
  const grouped = new Map<string, Array<{ size: string; qty: number; name: string }>>();
  for (const item of itemsPayload) {
    const list = grouped.get(item.productId) ?? [];
    list.push({ size: item.size, qty: item.quantity, name: item.name });
    grouped.set(item.productId, list);
  }
  const uniqueProductIds = Array.from(grouped.keys());

  try {
    await runTransaction(db, async (transaction) => {
      const productSnaps = await Promise.all(
        uniqueProductIds.map((pid) => transaction.get(doc(db, 'products', pid)))
      );

      const pendingProductUpdates: Array<{
        ref: ReturnType<typeof doc>;
        data: Record<string, unknown>;
      }> = [];

      for (let i = 0; i < uniqueProductIds.length; i++) {
        const pid = uniqueProductIds[i];
        const pSnap = productSnaps[i];
        const lines = grouped.get(pid) ?? [];
        const fallbackName = lines[0]?.name ?? 'Бараа';

        if (!pSnap.exists()) {
          throw new Error(`«${fallbackName}» каталогоос олдсонгүй.`);
        }
        const pData = pSnap.data();
        const productName = String(pData.name ?? fallbackName);
        if (!pData.active) {
          throw new Error(`«${productName}» одоогоор идэвхгүй байна.`);
        }
        const releaseAtStr = typeof pData.releaseAt === 'string' ? pData.releaseAt.trim() : '';
        if (releaseAtStr && Number.isFinite(Date.parse(releaseAtStr)) && Date.parse(releaseAtStr) > now) {
          throw new Error(`«${productName}» хараахан нээгдээгүй байна.`);
        }

        if (Boolean(pData.unlimitedStock)) {
          continue;
        }

        const rawSizeStock = parseSizeStockMap(pData.sizeStock);
        const totalRequestedForProduct = lines.reduce((sum, l) => sum + l.qty, 0);

        if (rawSizeStock && Object.keys(rawSizeStock).length > 0) {
          const nextSizeStock: Record<string, number> = { ...rawSizeStock };
          for (const { size, qty } of lines) {
            const matchedKey =
              Object.keys(nextSizeStock).find(
                (k) => k.trim().toUpperCase() === size.trim().toUpperCase()
              ) ?? size;
            const currentAvail = nextSizeStock[matchedKey] ?? 0;
            if (currentAvail < qty) {
              throw new Error(
                currentAvail <= 0
                  ? `«${productName}» (${size}) хэмжээний үлдэгдэл дууссан байна.`
                  : `«${productName}» (${size}) хэмжээнээс ердөө ${currentAvail} ширхэг үлдсэн байна.`
              );
            }
            nextSizeStock[matchedKey] = currentAvail - qty;
          }
          const nextTotal = Math.max(
            0,
            Object.values(nextSizeStock).reduce((sum, n) => sum + Math.max(0, n), 0)
          );
          pendingProductUpdates.push({
            ref: pSnap.ref,
            data: {
              sizeStock: nextSizeStock,
              stock: nextTotal,
              updatedAt: serverTimestamp(),
            },
          });
        } else {
          const currentStock = Math.max(0, Math.floor(Number(pData.stock ?? 0)));
          if (currentStock < totalRequestedForProduct) {
            throw new Error(
              currentStock <= 0
                ? `«${productName}» барааны үлдэгдэл дууссан байна.`
                : `«${productName}» бараанаас ердөө ${currentStock} ширхэг үлдсэн байна.`
            );
          }
          pendingProductUpdates.push({
            ref: pSnap.ref,
            data: {
              stock: currentStock - totalRequestedForProduct,
              updatedAt: serverTimestamp(),
            },
          });
        }
      }

      for (const upd of pendingProductUpdates) {
        transaction.update(upd.ref, upd.data);
      }
      transaction.set(orderRef, firestorePayload);
    });
  } catch (error) {
    // Surface user-facing stock/release errors cleanly without wrapping in JSON telemetry
    if (
      error instanceof Error &&
      (error.message.includes('үлдэгдэл') ||
        error.message.includes('үлдсэн') ||
        error.message.includes('идэвхгүй') ||
        error.message.includes('нээгдээгүй') ||
        error.message.includes('олдсонгүй'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  await syncOrderStatusLookup({
    orderNumber,
    customerPhone: String(firestorePayload.customerPhone),
    status: 'pending_verification',
    items: itemsPayload,
    itemsCount: totals.itemsCount,
    total: totals.total,
    paymentExpiresAt,
    mode: 'create',
  });

  if (totals.appliedPromoCode && totals.discountAmount > 0) {
    await incrementPromoUsageOnCheckout(totals.appliedPromoCode);
  }

  return {
    id: orderId,
    orderNumber,
    userId: actorUid,
    customerName: String(firestorePayload.customerName),
    customerEmail: String(firestorePayload.customerEmail),
    customerPhone: String(firestorePayload.customerPhone),
    shippingAddress: String(firestorePayload.shippingAddress),
    city: String(firestorePayload.city),
    postalCode: String(firestorePayload.postalCode),
    items: itemsPayload,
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
    bankTransferRef: String(firestorePayload.bankTransferRef),
    senderBankName: String(firestorePayload.senderBankName),
    senderAccountName: String(firestorePayload.senderAccountName),
    transferNote: trimmedNote || undefined,
    status: 'pending_verification',
    stockDeducted: true,
    ...(paymentExpiresAt ? { paymentExpiresAt } : {}),
    createdAtMs: now,
    updatedAtMs: now,
  };
}

export async function updateOrderStatusAdmin(params: {
  orderId: string;
  status: OrderStatus;
  adminEmail: string;
  adminNotes?: string;
}): Promise<{ stockAction: 'deducted' | 'restored' | 'none' }> {
  const path = `orders/${params.orderId}`;
  const orderRef = doc(db, 'orders', params.orderId);

  let txResult: {
    stockAction: 'deducted' | 'restored' | 'none';
    lookupMeta: {
      orderNumber: string;
      customerPhone: string;
      items: Array<{ name: string; size: string; quantity: number }>;
      itemsCount: number;
      total: number;
    };
  };

  try {
    txResult = await runTransaction(db, async (transaction) => {
      const orderSnap = await transaction.get(orderRef);
      if (!orderSnap.exists()) {
        throw new Error('Захиалга олдсонгүй.');
      }

      const orderData = orderSnap.data();
      const wasDeducted = Boolean(orderData.stockDeducted ?? false);
      // Pending, verified, and shipped orders hold stock; only cancelled orders release it.
      const nextShouldBeDeducted = params.status !== 'cancelled';

      const sign = !wasDeducted && nextShouldBeDeducted ? -1 : wasDeducted && !nextShouldBeDeducted ? 1 : 0;
      const stockAction: 'deducted' | 'restored' | 'none' =
        sign === -1 ? 'deducted' : sign === 1 ? 'restored' : 'none';

      const productUpdates: Array<{
        ref: ReturnType<typeof doc>;
        data: Record<string, unknown>;
      }> = [];

      if (sign !== 0 && Array.isArray(orderData.items)) {
        const grouped = new Map<string, Array<{ size: string; qty: number }>>();
        for (const rawItem of orderData.items) {
          if (!rawItem || typeof rawItem !== 'object') continue;
          const rec = rawItem as Record<string, unknown>;
          const pid = String(rec.productId ?? '').trim();
          const size = String(rec.size ?? '').trim();
          const qty = Math.max(0, Math.floor(Number(rec.quantity) || 0));
          if (!pid || qty <= 0) continue;
          const list = grouped.get(pid) ?? [];
          list.push({ size, qty });
          grouped.set(pid, list);
        }

        const uniqueProductIds = Array.from(grouped.keys());
        const productSnaps = await Promise.all(
          uniqueProductIds.map((pid) => transaction.get(doc(db, 'products', pid)))
        );

        for (let i = 0; i < uniqueProductIds.length; i++) {
          const pid = uniqueProductIds[i];
          const pSnap = productSnaps[i];
          if (!pSnap.exists()) continue;

          const pData = pSnap.data();
          if (Boolean(pData.unlimitedStock)) continue;
          const adjustments = grouped.get(pid) ?? [];
          const rawSizeStock = parseSizeStockMap(pData.sizeStock);

          if (rawSizeStock && Object.keys(rawSizeStock).length > 0) {
            const nextSizeStock: Record<string, number> = { ...rawSizeStock };
            for (const { size, qty } of adjustments) {
              const matchedKey =
                Object.keys(nextSizeStock).find(
                  (k) => k.trim().toUpperCase() === size.toUpperCase()
                ) ?? (size || 'OS');
              const currQty = nextSizeStock[matchedKey] ?? 0;
              nextSizeStock[matchedKey] = Math.min(
                100000,
                Math.max(0, currQty + sign * qty)
              );
            }
            const nextTotal = Math.min(
              100000,
              Object.values(nextSizeStock).reduce((sum, n) => sum + Math.max(0, n), 0)
            );
            productUpdates.push({
              ref: pSnap.ref,
              data: {
                sizeStock: nextSizeStock,
                stock: nextTotal,
                updatedAt: serverTimestamp(),
              },
            });
          } else {
            const totalQty = adjustments.reduce((sum, a) => sum + a.qty, 0);
            const currentStock = Math.max(0, Math.floor(Number(pData.stock ?? 0)));
            const nextTotal = Math.min(100000, Math.max(0, currentStock + sign * totalQty));
            productUpdates.push({
              ref: pSnap.ref,
              data: {
                stock: nextTotal,
                updatedAt: serverTimestamp(),
              },
            });
          }
        }
      }

      for (const upd of productUpdates) {
        transaction.update(upd.ref, upd.data);
      }

      const orderUpdateData: Record<string, unknown> = {
        status: params.status,
        stockDeducted: nextShouldBeDeducted,
        verifiedBy: truncateForBlueprint(params.adminEmail, 150),
        updatedAt: serverTimestamp(),
      };
      if (params.adminNotes !== undefined) {
        orderUpdateData.adminNotes = truncateForBlueprint(
          params.adminNotes,
          BLUEPRINT_LIMITS.adminNotesMax
        );
      }
      transaction.update(orderRef, orderUpdateData);

      const rawItems = Array.isArray(orderData.items) ? orderData.items : [];
      const mappedItems = rawItems.map((item) => {
        const rec = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
        return {
          name: String(rec.name ?? 'Бараа'),
          size: String(rec.size ?? 'OS'),
          quantity: Math.max(1, Math.floor(Number(rec.quantity) || 1)),
        };
      });

      return {
        stockAction,
        lookupMeta: {
          orderNumber: String(orderData.orderNumber ?? ''),
          customerPhone: String(orderData.customerPhone ?? ''),
          items: mappedItems,
          itemsCount: Number(orderData.itemsCount ?? mappedItems.length ?? 1),
          total: Number(orderData.total ?? 0),
          paymentExpiresAt:
            typeof orderData.paymentExpiresAt === 'string' && orderData.paymentExpiresAt.trim()
              ? orderData.paymentExpiresAt.trim().slice(0, 40)
              : undefined,
        },
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  await syncOrderStatusLookup({
    ...txResult.lookupMeta,
    status: params.status,
    mode: 'upsert',
  });

  return { stockAction: txResult.stockAction };
}

export async function expireOverdueOrdersAdmin(
  orders: Order[],
  nowMs: number = Date.now()
): Promise<number> {
  const overdue = orders.filter((order) => {
    if (order.status !== 'pending_verification' || order.isDemo) return false;
    if (!order.paymentExpiresAt) return false;
    const expMs = Date.parse(order.paymentExpiresAt);
    return Number.isFinite(expMs) && expMs <= nowMs;
  });

  let expiredCount = 0;

  for (const order of overdue) {
    const orderRef = doc(db, 'orders', order.id);
    try {
      const txResult = await runTransaction(db, async (transaction) => {
        const orderSnap = await transaction.get(orderRef);
        if (!orderSnap.exists()) return null;
        const orderData = orderSnap.data();
        if (orderData.status !== 'pending_verification') return null;

        const expRaw = typeof orderData.paymentExpiresAt === 'string' ? orderData.paymentExpiresAt.trim() : '';
        const expMs = expRaw ? Date.parse(expRaw) : NaN;
        if (!Number.isFinite(expMs) || expMs > nowMs) return null;

        const wasDeducted = Boolean(orderData.stockDeducted ?? false);
        const productUpdates: Array<{
          ref: ReturnType<typeof doc>;
          data: Record<string, unknown>;
        }> = [];

        if (wasDeducted && Array.isArray(orderData.items)) {
          const grouped = new Map<string, Array<{ size: string; qty: number }>>();
          for (const rawItem of orderData.items) {
            if (!rawItem || typeof rawItem !== 'object') continue;
            const rec = rawItem as Record<string, unknown>;
            const pid = String(rec.productId ?? '').trim();
            const size = String(rec.size ?? '').trim();
            const qty = Math.max(0, Math.floor(Number(rec.quantity) || 0));
            if (!pid || qty <= 0) continue;
            const list = grouped.get(pid) ?? [];
            list.push({ size, qty });
            grouped.set(pid, list);
          }

          const uniqueProductIds = Array.from(grouped.keys());
          const productSnaps = await Promise.all(
            uniqueProductIds.map((pid) => transaction.get(doc(db, 'products', pid)))
          );

          for (let i = 0; i < uniqueProductIds.length; i++) {
            const pid = uniqueProductIds[i];
            const pSnap = productSnaps[i];
            if (!pSnap.exists()) continue;
            const pData = pSnap.data();
            if (Boolean(pData.unlimitedStock)) continue;
            const adjustments = grouped.get(pid) ?? [];
            const rawSizeStock = parseSizeStockMap(pData.sizeStock);

            if (rawSizeStock && Object.keys(rawSizeStock).length > 0) {
              const nextSizeStock: Record<string, number> = { ...rawSizeStock };
              for (const { size, qty } of adjustments) {
                const matchedKey =
                  Object.keys(nextSizeStock).find(
                    (k) => k.trim().toUpperCase() === size.toUpperCase()
                  ) ?? (size || 'OS');
                nextSizeStock[matchedKey] = Math.min(100000, (nextSizeStock[matchedKey] ?? 0) + qty);
              }
              const nextTotal = Math.min(
                100000,
                Object.values(nextSizeStock).reduce((sum, n) => sum + Math.max(0, n), 0)
              );
              productUpdates.push({
                ref: pSnap.ref,
                data: {
                  sizeStock: nextSizeStock,
                  stock: nextTotal,
                  updatedAt: serverTimestamp(),
                },
              });
            } else {
              const totalQty = adjustments.reduce((sum, a) => sum + a.qty, 0);
              const currentStock = Math.max(0, Math.floor(Number(pData.stock ?? 0)));
              productUpdates.push({
                ref: pSnap.ref,
                data: {
                  stock: Math.min(100000, currentStock + totalQty),
                  updatedAt: serverTimestamp(),
                },
              });
            }
          }
        }

        for (const upd of productUpdates) {
          transaction.update(upd.ref, upd.data);
        }

        transaction.update(orderRef, {
          status: 'cancelled',
          stockDeducted: false,
          verifiedBy: 'auto-expiry',
          adminNotes: 'Төлбөрийн хугацаа дууссан тул автоматаар цуцалж, нөөцийг буцаалаа.',
          updatedAt: serverTimestamp(),
        });

        const rawItems = Array.isArray(orderData.items) ? orderData.items : [];
        return {
          orderNumber: String(orderData.orderNumber ?? ''),
          customerPhone: String(orderData.customerPhone ?? ''),
          items: rawItems.map((item) => {
            const rec = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
            return {
              name: String(rec.name ?? 'Бараа'),
              size: String(rec.size ?? 'OS'),
              quantity: Math.max(1, Math.floor(Number(rec.quantity) || 1)),
            };
          }),
          itemsCount: Number(orderData.itemsCount ?? rawItems.length ?? 1),
          total: Number(orderData.total ?? 0),
          paymentExpiresAt: expRaw || undefined,
        };
      });

      if (txResult) {
        await syncOrderStatusLookup({
          ...txResult,
          status: 'cancelled',
          mode: 'upsert',
        });
        expiredCount += 1;
      }
    } catch (err) {
      console.warn(
        `Auto-expiry skipped for ${order.orderNumber}:`,
        err instanceof Error ? err.message : String(err)
      );
    }
  }

  return expiredCount;
}

async function syncOrderStatusLookup(params: {
  orderNumber: string;
  customerPhone: string;
  status: OrderStatus;
  items: Array<{ name: string; size: string; quantity: number }>;
  itemsCount: number;
  total: number;
  paymentExpiresAt?: string;
  mode: 'create' | 'upsert';
}): Promise<void> {
  const cleanOrderNumber = truncateForBlueprint(
    params.orderNumber.trim().toUpperCase().replace(/[^A-Z0-9-]/g, ''),
    32
  );
  if (cleanOrderNumber.length < 4) return;

  const [lookupId, phoneHash] = await Promise.all([
    buildOrderLookupId(cleanOrderNumber, params.customerPhone),
    buildPhoneLookupHash(params.customerPhone),
  ]);

  const itemsSummary = buildOrderItemsSummary(params.items);
  const itemsCount = Math.min(100, Math.max(1, Math.floor(Number(params.itemsCount) || 1)));
  const total = Math.min(505000000, Math.max(0, Number(params.total) || 0));
  const cleanExpiresAt = params.paymentExpiresAt?.trim()
    ? truncateForBlueprint(params.paymentExpiresAt.trim(), 40)
    : undefined;

  const upsertPublicDoc = async (ref: ReturnType<typeof doc>, label: string) => {
    try {
      if (params.mode === 'upsert') {
        const existing = await getDoc(ref);
        if (existing.exists()) {
          const updateData: Record<string, unknown> = {
            status: params.status,
            itemsCount,
            itemsSummary,
            total,
            updatedAt: serverTimestamp(),
          };
          if (cleanExpiresAt) {
            updateData.paymentExpiresAt = cleanExpiresAt;
          }
          await updateDoc(ref, updateData);
          return;
        }
      }

      const createData: Record<string, unknown> = {
        orderNumber: cleanOrderNumber,
        status: params.status,
        itemsCount,
        itemsSummary,
        total,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (cleanExpiresAt) {
        createData.paymentExpiresAt = cleanExpiresAt;
      }
      await setDoc(ref, createData);
    } catch (error) {
      console.warn(
        `${label} sync skipped:`,
        error instanceof Error ? error.message : String(error)
      );
    }
  };

  const writes: Promise<void>[] = [];
  if (phoneHash) {
    writes.push(
      upsertPublicDoc(
        doc(db, 'phoneOrderStatus', phoneHash, 'orders', cleanOrderNumber),
        'phoneOrderStatus'
      )
    );
  }
  if (lookupId) {
    writes.push(upsertPublicDoc(doc(db, 'orderStatus', lookupId), 'orderStatus'));
  }
  await Promise.all(writes);
}

export type OrderStatusLookupResult =
  | { state: 'found'; record: PublicOrderStatus }
  | { state: 'not_found' }
  | { state: 'invalid_input' }
  | { state: 'rules_pending' };

export type PhoneOrdersLookupResult =
  | { state: 'found'; records: PublicOrderStatus[] }
  | { state: 'not_found' }
  | { state: 'invalid_input' }
  | { state: 'rules_pending' };

function mapPublicOrderStatusDoc(id: string, data: Record<string, unknown>): PublicOrderStatus {
  const rawSummary = Array.isArray(data.itemsSummary)
    ? data.itemsSummary.map(String).filter((line) => line.trim().length > 0)
    : [];
  const status = (data.status as OrderStatus) ?? 'pending_verification';
  return {
    id,
    orderNumber: String(data.orderNumber ?? ''),
    status,
    itemsCount: Number(data.itemsCount ?? rawSummary.length ?? 1),
    itemsSummary: rawSummary,
    total: Number(data.total ?? 0),
    paymentExpiresAt:
      typeof data.paymentExpiresAt === 'string' && data.paymentExpiresAt.trim()
        ? data.paymentExpiresAt.trim().slice(0, 40)
        : undefined,
    createdAtMs: toMillis(data.createdAt),
    updatedAtMs: toMillis(data.updatedAt),
  };
}

export async function lookupOrdersByPhonePublic(
  customerPhone: string
): Promise<PhoneOrdersLookupResult> {
  const phoneHash = await buildPhoneLookupHash(customerPhone);
  if (!phoneHash) {
    return { state: 'invalid_input' };
  }

  try {
    const q = query(collection(db, 'phoneOrderStatus', phoneHash, 'orders'), limit(20));
    const snapshot = await getDocs(q);
    if (snapshot.empty) {
      return { state: 'not_found' };
    }
    const records = snapshot.docs
      .map((d) => mapPublicOrderStatusDoc(d.id, d.data()))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
    return { state: 'found', records };
  } catch (error) {
    const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
    if (msg.includes('permission') || msg.includes('missing or insufficient')) {
      return { state: 'rules_pending' };
    }
    throw error;
  }
}

export async function lookupOrderStatusPublic(
  orderNumber: string,
  customerPhone: string
): Promise<OrderStatusLookupResult> {
  const lookupId = await buildOrderLookupId(orderNumber, customerPhone);
  if (!lookupId) {
    return { state: 'invalid_input' };
  }

  try {
    const snap = await getDoc(doc(db, 'orderStatus', lookupId));
    if (!snap.exists()) {
      return { state: 'not_found' };
    }
    return {
      state: 'found',
      record: mapPublicOrderStatusDoc(snap.id, snap.data()),
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
    if (msg.includes('permission') || msg.includes('missing or insufficient')) {
      return { state: 'rules_pending' };
    }
    throw error;
  }
}

function normalizePromoDocId(code: string): string {
  return code
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 32);
}

export async function getPromoUsageCount(code: string): Promise<number> {
  const cleanCode = normalizePromoDocId(code);
  if (cleanCode.length < 2) return 0;
  try {
    const snap = await getDoc(doc(db, 'promoUsage', cleanCode));
    if (!snap.exists()) return 0;
    const raw = snap.data()?.usedCount;
    return Math.max(0, Math.floor(Number(raw) || 0));
  } catch {
    return 0;
  }
}

export async function incrementPromoUsageOnCheckout(code: string): Promise<void> {
  const cleanCode = normalizePromoDocId(code);
  if (cleanCode.length < 2) return;
  const ref = doc(db, 'promoUsage', cleanCode);
  try {
    await runTransaction(db, async (transaction) => {
      const snap = await transaction.get(ref);
      if (!snap.exists()) {
        transaction.set(ref, {
          usedCount: 1,
          updatedAt: serverTimestamp(),
        });
      } else {
        const curr = Math.max(0, Math.floor(Number(snap.data()?.usedCount) || 0));
        transaction.update(ref, {
          usedCount: Math.min(100000, curr + 1),
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    // Non-fatal: checkout succeeds even if promoUsage rules are still propagating.
    console.warn(
      'promoUsage increment skipped:',
      error instanceof Error ? error.message : String(error)
    );
  }
}

export function subscribePromoUsageAdmin(
  onData: (usage: Record<string, number>) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'promoUsage';
  return onSnapshot(
    collection(db, path),
    (snapshot) => {
      const map: Record<string, number> = {};
      for (const d of snapshot.docs) {
        const count = Math.max(0, Math.floor(Number(d.data()?.usedCount) || 0));
        map[d.id.toUpperCase()] = count;
      }
      onData(map);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function resetPromoUsageAdmin(code: string): Promise<void> {
  const cleanCode = normalizePromoDocId(code);
  if (cleanCode.length < 2) return;
  const path = `promoUsage/${cleanCode}`;
  try {
    await setDoc(doc(db, 'promoUsage', cleanCode), {
      usedCount: 0,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeProductCostsAdmin(
  onData: (costs: Record<string, number>) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'productCosts';
  return onSnapshot(
    collection(db, path),
    (snapshot) => {
      const map: Record<string, number> = {};
      for (const d of snapshot.docs) {
        const raw = Number(d.data()?.costPrice);
        if (Number.isFinite(raw) && raw >= 0) {
          map[d.id] = Math.min(50000000, raw);
        }
      }
      onData(map);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function setProductCostAdmin(productId: string, costPrice: number): Promise<void> {
  const cleanId = productId.replace(/[^a-zA-Z0-9_-]/g, '-').toLowerCase();
  const path = `productCosts/${cleanId}`;
  const cleanCost = Math.min(50000000, Math.max(0, Math.round(Number(costPrice) || 0)));
  try {
    await setDoc(doc(db, 'productCosts', cleanId), {
      costPrice: cleanCost,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteProductCostAdmin(productId: string): Promise<void> {
  const cleanId = productId.replace(/[^a-zA-Z0-9_-]/g, '-').toLowerCase();
  const path = `productCosts/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'productCosts', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function buildNormalizedSizeStock(product: Product, cleanSizes: string[]): Record<string, number> | undefined {
  if (!product.sizeStock || Object.keys(product.sizeStock).length === 0) return undefined;
  const out: Record<string, number> = {};
  for (const s of cleanSizes.slice(0, 10)) {
    const raw = product.sizeStock[s] ?? 0;
    out[s] = Math.min(100000, Math.max(0, Math.floor(Number(raw) || 0)));
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function buildBaseProductFields(product: Product): Record<string, unknown> {
  const cleanSku =
    truncateForBlueprint(product.sku.toUpperCase().replace(/[^A-Z0-9_-]/g, '-'), 40) || 'ZYV-ITEM';
  const cleanName = truncateForBlueprint(product.name, 120);
  const cleanDesc = truncateForBlueprint(product.description, 600);
  const cleanFabric = truncateForBlueprint(product.fabricSpec, 120);
  const parsedSizes = product.sizes
    .map((s) => truncateForBlueprint(s, 16))
    .filter((s) => s.length > 0)
    .slice(0, 10);
  const cleanSizes = parsedSizes.length > 0 ? parsedSizes : ['M', 'L'];
  const cleanSizeStock = buildNormalizedSizeStock(product, cleanSizes);
  const totalStock = cleanSizeStock
    ? computeTotalStockFromSizes(cleanSizeStock, cleanSizes)
    : Math.min(100000, Math.max(0, Math.floor(Number(product.stock) || 0)));

  const base: Record<string, unknown> = {
    name: cleanName.length >= 2 ? cleanName : 'Zyvesque Загвар',
    sku: cleanSku.length >= 2 ? cleanSku : 'ZYV-01',
    category: truncateForBlueprint(product.category, 40) || 'Hoodies',
    price: Math.min(50000000, Math.max(0, Number(product.price) || 0)),
    description: cleanDesc.length >= 5 ? cleanDesc : 'Улирлын Zyvesque тусгай загвар.',
    fabricSpec: cleanFabric.length >= 2 ? cleanFabric : '450 GSM Хөвөн',
    motifType: product.motifType,
    garmentType: product.garmentType,
    sizes: cleanSizes,
    stock: totalStock,
    unlimitedStock: Boolean(product.unlimitedStock),
    featured: Boolean(product.featured),
    active: Boolean(product.active),
  };

  if (cleanSizeStock) {
    base.sizeStock = cleanSizeStock;
  }
  if (typeof product.displayOrder === 'number' && Number.isFinite(product.displayOrder)) {
    base.displayOrder = Math.min(10000, Math.max(0, Math.floor(product.displayOrder)));
  }
  return base;
}

function buildCreateProductPayload(product: Product): Record<string, unknown> {
  const payload = buildBaseProductFields(product);
  if (product.dropTag?.trim()) {
    payload.dropTag = truncateForBlueprint(product.dropTag, 40);
  }
  if (product.releaseAt?.trim() && Number.isFinite(Date.parse(product.releaseAt.trim()))) {
    payload.releaseAt = truncateForBlueprint(product.releaseAt.trim(), 40);
  }
  if (product.restockAt?.trim() && Number.isFinite(Date.parse(product.restockAt.trim()))) {
    payload.restockAt = truncateForBlueprint(product.restockAt.trim(), 40);
  }
  if (product.imageUrl?.trim()) {
    payload.imageUrl = truncateForBlueprint(product.imageUrl, 450000);
  }
  const cleanGallery = (product.galleryUrls ?? [])
    .map((u) => truncateForBlueprint(u, 450000))
    .filter((u) => u.length > 0)
    .slice(0, 4);
  if (cleanGallery.length > 0) {
    payload.galleryUrls = cleanGallery;
  }
  const cleanChart = sanitizeCustomSizeChart(product.customSizeChart);
  if (cleanChart) {
    payload.customSizeChart = cleanChart;
  }
  payload.createdAt = serverTimestamp();
  payload.updatedAt = serverTimestamp();
  return payload;
}

function buildUpdateProductPayload(
  product: Product,
  needsCreatedAt: boolean
): Record<string, unknown> {
  const payload = buildBaseProductFields(product);
  if (!payload.sizeStock) {
    payload.sizeStock = deleteField();
  }
  if (payload.displayOrder === undefined) {
    payload.displayOrder = deleteField();
  }
  if (product.dropTag?.trim()) {
    payload.dropTag = truncateForBlueprint(product.dropTag, 40);
  } else {
    payload.dropTag = deleteField();
  }
  if (product.releaseAt?.trim() && Number.isFinite(Date.parse(product.releaseAt.trim()))) {
    payload.releaseAt = truncateForBlueprint(product.releaseAt.trim(), 40);
  } else {
    payload.releaseAt = deleteField();
  }
  if (product.restockAt?.trim() && Number.isFinite(Date.parse(product.restockAt.trim()))) {
    payload.restockAt = truncateForBlueprint(product.restockAt.trim(), 40);
  } else {
    payload.restockAt = deleteField();
  }
  if (product.imageUrl?.trim()) {
    payload.imageUrl = truncateForBlueprint(product.imageUrl, 450000);
  } else {
    payload.imageUrl = deleteField();
  }
  const cleanGallery = (product.galleryUrls ?? [])
    .map((u) => truncateForBlueprint(u, 450000))
    .filter((u) => u.length > 0)
    .slice(0, 4);
  if (cleanGallery.length > 0) {
    payload.galleryUrls = cleanGallery;
  } else {
    payload.galleryUrls = deleteField();
  }
  const cleanChart = sanitizeCustomSizeChart(product.customSizeChart);
  if (cleanChart) {
    payload.customSizeChart = cleanChart;
  } else {
    payload.customSizeChart = deleteField();
  }
  if (needsCreatedAt) {
    payload.createdAt = serverTimestamp();
  }
  payload.updatedAt = serverTimestamp();
  return payload;
}

export async function upsertProductAdmin(product: Product, isNew: boolean): Promise<void> {
  const cleanId = product.id.replace(/[^a-zA-Z0-9_-]/g, '-').toLowerCase();
  const path = `products/${cleanId}`;
  const ref = doc(db, 'products', cleanId);

  try {
    if (isNew) {
      await setDoc(ref, buildCreateProductPayload(product));
      return;
    }

    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      const needsCreatedAt = !existingSnap.data()?.createdAt;
      await updateDoc(ref, buildUpdateProductPayload(product, needsCreatedAt));
      return;
    }

    await setDoc(ref, buildCreateProductPayload({ ...product, id: cleanId }));
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function importStoreBackupAdmin(backup: {
  storeConfig?: StoreConfig;
  products?: Product[];
  productCosts?: Record<string, number>;
}): Promise<{ productsImported: number; configImported: boolean }> {
  let configImported = false;
  let productsImported = 0;

  if (backup.storeConfig) {
    await updateStoreConfigAdmin(backup.storeConfig);
    configImported = true;
  }

  if (Array.isArray(backup.products)) {
    for (const product of backup.products) {
      if (!product || typeof product !== 'object' || !product.id || !product.name) continue;
      await upsertProductAdmin(product, false);
      productsImported += 1;
    }
  }

  if (backup.productCosts && typeof backup.productCosts === 'object') {
    for (const [productId, rawCost] of Object.entries(backup.productCosts)) {
      const cost = Number(rawCost);
      if (productId && Number.isFinite(cost) && cost >= 0) {
        await setProductCostAdmin(productId, cost);
      }
    }
  }

  return { productsImported, configImported };
}

export async function updateStoreConfigAdmin(config: StoreConfig): Promise<void> {
  const path = 'storeConfig/main';
  const payload: Record<string, unknown> = {
    bankName: truncateForBlueprint(config.bankName, 100),
    accountHolder: truncateForBlueprint(config.accountHolder, 120),
    accountNumber: truncateForBlueprint(config.accountNumber, 64),
    transferInstructions: truncateForBlueprint(config.transferInstructions, 400),
    currency: truncateForBlueprint(config.currency, 8),
    freeShippingThreshold: Math.max(0, Number(config.freeShippingThreshold)),
    flatShippingFee: Math.max(0, Number(config.flatShippingFee)),
    orderExpiryMinutes:
      typeof config.orderExpiryMinutes === 'number' && Number.isFinite(config.orderExpiryMinutes)
        ? Math.min(1440, Math.max(0, Math.floor(config.orderExpiryMinutes)))
        : 30,
    frontPageProductLimit:
      typeof config.frontPageProductLimit === 'number' &&
      Number.isFinite(config.frontPageProductLimit)
        ? Math.min(200, Math.max(0, Math.floor(config.frontPageProductLimit)))
        : 0,
    productCardDisplay: resolveProductCardDisplay(config),
    updatedAt: serverTimestamp(),
  };

  if (Array.isArray(config.categories)) {
    const seen = new Set<string>();
    const cleanCategories: StoreCategory[] = [];
    for (const item of config.categories) {
      const id = truncateForBlueprint(item.id, 40);
      const label = truncateForBlueprint(item.label, 60);
      if (!id || !label || seen.has(id)) continue;
      seen.add(id);
      cleanCategories.push({ id, label });
      if (cleanCategories.length >= 20) break;
    }
    payload.categories = cleanCategories;
  }

  if (Array.isArray(config.promoCodes)) {
    const seenCodes = new Set<string>();
    const cleanPromos: PromoCode[] = [];
    for (const item of config.promoCodes) {
      const code = item.code
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9_-]/g, '')
        .slice(0, 32);
      if (code.length < 2 || seenCodes.has(code)) continue;
      seenCodes.add(code);
      const type = item.type === 'fixed' ? 'fixed' : 'percent';
      const rawVal = Math.max(0, Math.min(50000000, Math.round(Number(item.value) || 0)));
      const value = type === 'percent' ? Math.min(100, rawVal) : rawVal;
      const minSub =
        typeof item.minSubtotal === 'number' && item.minSubtotal > 0
          ? Math.min(50000000, Math.round(item.minSubtotal))
          : undefined;
      const expiresAt =
        typeof item.expiresAt === 'string' && item.expiresAt.trim() && Number.isFinite(Date.parse(item.expiresAt.trim()))
          ? item.expiresAt.trim().slice(0, 40)
          : undefined;
      const maxUses =
        typeof item.maxUses === 'number' && item.maxUses >= 1
          ? Math.min(100000, Math.floor(item.maxUses))
          : undefined;
      cleanPromos.push({
        code,
        type,
        value,
        ...(minSub !== undefined ? { minSubtotal: minSub } : {}),
        ...(expiresAt !== undefined ? { expiresAt } : {}),
        ...(maxUses !== undefined ? { maxUses } : {}),
        active: Boolean(item.active),
      });
      if (cleanPromos.length >= 20) break;
    }
    payload.promoCodes = cleanPromos;
  }

  if (config.sizeCharts) {
    payload.sizeCharts = resolveStoreSizeCharts({ sizeCharts: config.sizeCharts });
  }

  if (config.siteContent) {
    const cleanContent: Record<string, string> = {};
    for (const key of Object.keys(DEFAULT_SITE_CONTENT) as Array<keyof SiteContent>) {
      const raw = config.siteContent[key];
      if (typeof raw === 'string') {
        cleanContent[key] = raw.trim().length === 0 ? '' : truncateForBlueprint(raw, 400);
      }
    }
    payload.siteContent = cleanContent;
  }

  const cleanOffsets = sanitizeTextOffsets(config.textOffsets);
  if (cleanOffsets) {
    payload.textOffsets = cleanOffsets;
  }

  const cleanStyles = sanitizeTextStyles(config.textStyles);
  if (cleanStyles) {
    payload.textStyles = cleanStyles;
  }

  const cleanCustomTexts = sanitizeCustomTexts(config.customTexts);
  if (cleanCustomTexts) {
    payload.customTexts = cleanCustomTexts;
  }

  try {
    await setDoc(doc(db, 'storeConfig', 'main'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteOrderAdmin(orderId: string): Promise<void> {
  const path = `orders/${orderId}`;
  let orderNumber = '';
  let customerPhone = '';
  try {
    const snap = await getDoc(doc(db, 'orders', orderId));
    if (snap.exists()) {
      const data = snap.data();
      orderNumber = String(data.orderNumber ?? '');
      customerPhone = String(data.customerPhone ?? '');
    }
  } catch {
    // Proceed with primary order deletion even if lookup pre-read fails.
  }

  try {
    await deleteDoc(doc(db, 'orders', orderId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }

  if (orderNumber && customerPhone) {
    const cleanOrderNumber = truncateForBlueprint(
      orderNumber.trim().toUpperCase().replace(/[^A-Z0-9-]/g, ''),
      32
    );
    try {
      const [lookupId, phoneHash] = await Promise.all([
        buildOrderLookupId(orderNumber, customerPhone),
        buildPhoneLookupHash(customerPhone),
      ]);
      const deletes: Promise<void>[] = [];
      if (lookupId) {
        deletes.push(deleteDoc(doc(db, 'orderStatus', lookupId)));
      }
      if (phoneHash && cleanOrderNumber.length >= 4) {
        deletes.push(
          deleteDoc(doc(db, 'phoneOrderStatus', phoneHash, 'orders', cleanOrderNumber))
        );
      }
      await Promise.allSettled(deletes);
    } catch {
      // Non-fatal cleanup
    }
  }
}

export async function deleteProductAdmin(productId: string): Promise<void> {
  const path = `products/${productId}`;
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }

  try {
    await deleteDoc(doc(db, 'productCosts', productId));
  } catch {
    // Non-fatal cleanup if no private cost doc exists
  }
}

export function subscribeAdminsAdmin(
  onData: (admins: AdminUserRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'admins';
  return onSnapshot(
    collection(db, path),
    (snapshot) => {
      const list: AdminUserRecord[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          uid: d.id,
          email: String(data.email ?? ''),
          role: data.role === 'owner' ? 'owner' : 'admin',
          addedAtMs: toMillis(data.addedAt),
        };
      });
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function addAdminUserAdmin(
  uid: string,
  email: string,
  role: 'admin' | 'owner' = 'admin'
): Promise<void> {
  const cleanUid = uid.trim();
  const path = `admins/${cleanUid}`;
  try {
    await setDoc(doc(db, 'admins', cleanUid), {
      email: truncateForBlueprint(email, 150),
      role,
      addedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeAdminUserAdmin(uid: string): Promise<void> {
  const path = `admins/${uid}`;
  try {
    await deleteDoc(doc(db, 'admins', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

