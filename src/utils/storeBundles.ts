import type { CartItem, Product, ProductBundle, ProductBundleItem } from '../types/store';
import { getSizeStock, getTotalProductStock, isProductReleased } from './storeLogic';

export const MAX_BUNDLES = 20;
export const MAX_BUNDLE_ITEMS = 8;

export function generateBundleId(name: string, existingIds: Iterable<string> = []): string {
  const used = new Set(Array.from(existingIds, (id) => id.toLowerCase()));
  const ascii = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24);
  const base = ascii.length >= 2 ? `pkg-${ascii}` : `pkg-${Math.random().toString(36).slice(2, 7)}`;
  let candidate = base.slice(0, 40);
  let counter = 2;
  while (used.has(candidate.toLowerCase())) {
    candidate = `${base.slice(0, 36)}-${counter}`;
    counter += 1;
  }
  return candidate;
}

export function sanitizeBundles(raw: unknown): ProductBundle[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: ProductBundle[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const rec = entry as Record<string, unknown>;
    const rawId = typeof rec.id === 'string' ? rec.id.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) : '';
    const name = typeof rec.name === 'string' ? rec.name.trim().slice(0, 100) : '';
    const rawPrice = Number(rec.bundlePrice);
    if (!rawId || rawId.length < 2 || !name || name.length < 2 || seen.has(rawId)) continue;
    if (!Number.isFinite(rawPrice) || rawPrice < 0) continue;

    const rawItems = Array.isArray(rec.items) ? rec.items : [];
    const itemMap = new Map<string, number>();
    for (const item of rawItems) {
      if (!item || typeof item !== 'object') continue;
      const itemRec = item as Record<string, unknown>;
      const productId = typeof itemRec.productId === 'string' ? itemRec.productId.trim().slice(0, 128) : '';
      const qty = Math.min(10, Math.max(1, Math.floor(Number(itemRec.quantity) || 0)));
      if (!productId || !/^[a-zA-Z0-9_-]+$/.test(productId) || qty < 1) continue;
      itemMap.set(productId, Math.min(10, (itemMap.get(productId) ?? 0) + qty));
      if (itemMap.size >= MAX_BUNDLE_ITEMS) break;
    }
    const items: ProductBundleItem[] = Array.from(itemMap.entries()).map(([productId, quantity]) => ({
      productId,
      quantity,
    }));
    if (items.length === 0) continue;

    seen.add(rawId);
    const description =
      typeof rec.description === 'string' && rec.description.trim()
        ? rec.description.trim().slice(0, 300)
        : undefined;
    const imageUrl =
      typeof rec.imageUrl === 'string' && rec.imageUrl.trim()
        ? rec.imageUrl.trim().slice(0, 450000)
        : undefined;
    out.push({
      id: rawId,
      name,
      ...(description ? { description } : {}),
      bundlePrice: Math.min(50000000, Math.max(0, Math.round(rawPrice))),
      items,
      ...(imageUrl ? { imageUrl } : {}),
      ...(typeof rec.featured === 'boolean' ? { featured: rec.featured } : {}),
      active: Boolean(rec.active),
    });
    if (out.length >= MAX_BUNDLES) break;
  }
  return out;
}

export interface BundleEvaluation {
  bundle: ProductBundle;
  resolvedItems: Array<{ product: Product; quantity: number }>;
  regularPrice: number;
  savingsAmount: number;
  savingsPct: number;
  available: boolean;
  unavailableReason?: string;
}

export function evaluateBundle(
  bundle: ProductBundle,
  products: Product[],
  nowMs: number = Date.now()
): BundleEvaluation {
  const byId = new Map(products.map((p) => [p.id, p]));
  const resolvedItems: Array<{ product: Product; quantity: number }> = [];
  let regularPrice = 0;
  let available = bundle.active && bundle.items.length > 0;
  let unavailableReason: string | undefined;

  for (const item of bundle.items) {
    const product = byId.get(item.productId);
    if (!product) {
      available = false;
      unavailableReason = 'Багцад орсон зарим бараа устгагдсан байна';
      continue;
    }
    resolvedItems.push({ product, quantity: item.quantity });
    regularPrice += Math.max(0, product.price) * item.quantity;

    if (!product.active || !isProductReleased(product, nowMs)) {
      available = false;
      unavailableReason = unavailableReason ?? `«${product.name}» одоогоор худалдаанд алга`;
      continue;
    }
    if (!product.unlimitedStock) {
      const hasEnoughInSingleOrTotal =
        getTotalProductStock(product) >= item.quantity &&
        (product.sizes.length > 0 ? product.sizes : ['OS']).some(
          (s) => getSizeStock(product, s) >= item.quantity
        );
      if (!hasEnoughInSingleOrTotal) {
        available = false;
        unavailableReason = unavailableReason ?? `«${product.name}» үлдэгдэл хүрэлцэхгүй байна`;
      }
    }
  }

  regularPrice = Math.round(regularPrice);
  const savingsAmount = Math.max(0, regularPrice - Math.round(bundle.bundlePrice));
  const savingsPct =
    regularPrice > 0 && savingsAmount > 0
      ? Math.round((savingsAmount / regularPrice) * 100)
      : 0;

  return {
    bundle,
    resolvedItems,
    regularPrice,
    savingsAmount,
    savingsPct,
    available,
    ...(unavailableReason ? { unavailableReason } : {}),
  };
}

/**
 * Allocates a fixed bundle price across member items so sum(unitPrice * quantity) === bundlePrice exactly.
 */
export function allocateBundleLinePrices(
  lines: Array<{ regularPrice: number; quantity: number }>,
  bundlePrice: number
): number[] {
  const safeTarget = Math.max(0, Math.round(bundlePrice));
  if (lines.length === 0) return [];
  const totalRegular = lines.reduce(
    (sum, line) => sum + Math.max(0, line.regularPrice) * Math.max(1, Math.floor(line.quantity)),
    0
  );

  const lineTotals: number[] = [];
  let allocated = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const qty = Math.max(1, Math.floor(line.quantity));
    if (i === lines.length - 1) {
      lineTotals.push(Math.max(0, safeTarget - allocated));
    } else {
      const weight =
        totalRegular > 0
          ? (Math.max(0, line.regularPrice) * qty) / totalRegular
          : 1 / lines.length;
      const portion = Math.min(safeTarget - allocated, Math.round(safeTarget * weight));
      lineTotals.push(Math.max(0, portion));
      allocated += Math.max(0, portion);
    }
  }

  return lineTotals.map((lineTotal, i) => {
    const qty = Math.max(1, Math.floor(lines[i].quantity));
    return Math.round((lineTotal / qty) * 100) / 100;
  });
}

export function buildBundleCartItems(
  bundle: ProductBundle,
  selections: Array<{ product: Product; size: string; quantity: number }>,
  instanceId?: string
): CartItem[] {
  const cleanInstanceId =
    instanceId?.trim() ||
    `bnd_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const unitPrices = allocateBundleLinePrices(
    selections.map((s) => ({ regularPrice: s.product.price, quantity: s.quantity })),
    bundle.bundlePrice
  );
  return selections.map((sel, idx) => ({
    productId: sel.product.id,
    sku: sel.product.sku,
    name: sel.product.name,
    category: sel.product.category,
    garmentType: sel.product.garmentType,
    motifType: sel.product.motifType,
    imageUrl: sel.product.imageUrl,
    size: sel.size,
    unitPrice: unitPrices[idx],
    quantity: Math.max(1, Math.floor(sel.quantity)),
    originalUnitPrice: sel.product.price,
    bundleId: bundle.id,
    bundleName: bundle.name,
    bundleInstanceId: cleanInstanceId,
  }));
}

export type CartDisplayEntry =
  | { kind: 'single'; item: CartItem }
  | {
      kind: 'bundle';
      instanceId: string;
      bundleId: string;
      bundleName: string;
      items: CartItem[];
      bundleTotal: number;
      regularTotal: number;
      savingsAmount: number;
    };

export function groupCartForDisplay(cart: CartItem[]): CartDisplayEntry[] {
  const entries: CartDisplayEntry[] = [];
  const bundleIndexMap = new Map<string, number>();

  for (const item of cart) {
    if (item.bundleInstanceId && item.bundleId) {
      const existingIdx = bundleIndexMap.get(item.bundleInstanceId);
      const lineTotal = item.unitPrice * item.quantity;
      const lineRegular = (item.originalUnitPrice ?? item.unitPrice) * item.quantity;
      if (existingIdx !== undefined) {
        const entry = entries[existingIdx];
        if (entry.kind === 'bundle') {
          entry.items.push(item);
          entry.bundleTotal = Math.round((entry.bundleTotal + lineTotal) * 100) / 100;
          entry.regularTotal = Math.round((entry.regularTotal + lineRegular) * 100) / 100;
          entry.savingsAmount = Math.max(0, Math.round(entry.regularTotal - entry.bundleTotal));
        }
      } else {
        bundleIndexMap.set(item.bundleInstanceId, entries.length);
        const regularTotal = Math.round(lineRegular * 100) / 100;
        const bundleTotal = Math.round(lineTotal * 100) / 100;
        entries.push({
          kind: 'bundle',
          instanceId: item.bundleInstanceId,
          bundleId: item.bundleId,
          bundleName: item.bundleName ?? 'Багц санал',
          items: [item],
          bundleTotal,
          regularTotal,
          savingsAmount: Math.max(0, Math.round(regularTotal - bundleTotal)),
        });
      }
    } else {
      entries.push({ kind: 'single', item });
    }
  }
  return entries;
}
