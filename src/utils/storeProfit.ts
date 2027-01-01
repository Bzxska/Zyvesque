import type {
  Order,
  OrderStatus,
  Product,
  ProductCategory,
  ProductCostMap,
  ProductProfitStat,
  ProfitMetrics,
  UnitProfitStats,
} from '../types/store';
import { getTotalProductStock } from './storeLogic';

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
