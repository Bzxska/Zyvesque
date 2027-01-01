import test from 'node:test';
import assert from 'node:assert/strict';
import {
  allocateBundleLinePrices,
  buildBundleCartItems,
  buildDefaultCustomSizeChartForProduct,
  buildFormattedShippingAddress,
  buildOrderItemsSummary,
  buildOrderLookupId,
  calculateOrderSummary,
  calculateOrderTotals,
  calculateShipping,
  calculateSubtotal,
  computeCustomerOrderHistory,
  computeDropCountdown,
  computePeriodComparison,
  computeProfitMetrics,
  computeRevenueTrendSeries,
  computeSalesMetrics,
  computeSizeDemandStats,
  computeStatusFunnelStats,
  computeTopProducts,
  computeTotalStockFromSizes,
  computeUnitProfit,
  createDeletedCustomTextSnapshot,
  createDeletedFieldSnapshot,
  datetimeLocalInputToIso,
  evaluateBundle,
  filterOrders,
  filterOrdersByDateRange,
  filterProducts,
  formatCurrency,
  generateBundleId,
  generateCategoryId,
  generateCollectionId,
  generateOrderNumber,
  getCategoryLabel,
  getFeaturedProducts,
  getFirstAvailableSize,
  getLowStockSizes,
  getNextProductReleaseMs,
  getOrderStatusLabel,
  getSizeStock,
  getTotalProductStock,
  groupCartForDisplay,
  groupProductsByCollection,
  hasLowStockWarning,
  hasVisibleText,
  isDropBannerActive,
  isOwnerEmail,
  isProductOutOfStock,
  isProductReleased,
  isProductScheduled,
  isoToDatetimeLocalInput,
  matchesOrderLookup,
  matchesOrderPhone,
  mergeSiteContent,
  normalizeLookupPhoneDigits,
  normalizeOrderLookupNumber,
  ordersToCsv,
  recommendSize,
  recommendSizeForProduct,
  reconcileCartWithCatalog,
  resolveProductSizeChart,
  resolveStoreCategories,
  resolveStoreCollections,
  resolveStoreSizeCharts,
  sanitizeBundles,
  sanitizeCollections,
  sanitizeCustomSizeChart,
  sanitizeCustomTexts,
  sanitizeTextOffsets,
  sanitizeTextStyles,
  sortCatalogProducts,
  sortProductsByOption,
  syncSizeStockDraft,
  validateCheckoutForm,
  validateStructuredDeliveryAddress,
} from './storeLogic';
import {
  MONGOLIA_LOCATIONS,
  getSubDistrictsForProvince,
  getUnitsForSubDistrict,
} from '../data/mongoliaLocations';
import { MONGOLIAN_BANKS, OTHER_BANK_OPTION } from '../data/mongoliaBanks';
import { computeDragSnap, createDocBox } from './textAlignment';
import type { CartItem, Order, Product, ProductBundle } from '../types/store';

const sampleCart: CartItem[] = [
  {
    productId: 'p1',
    sku: 'ZYV-JKT-01',
    name: 'Fearless Chrome Spike Shell Jacket',
    category: 'Outerwear',
    garmentType: 'jacket',
    motifType: 'spike',
    size: 'L',
    unitPrice: 285,
    quantity: 1,
  },
  {
    productId: 'p3',
    sku: 'ZYV-TEE-03',
    name: 'Deep Tech Fluid Boxy Tee',
    category: 'Tees',
    garmentType: 'tee',
    motifType: 'fluid',
    size: 'M',
    unitPrice: 88,
    quantity: 2,
  },
];

const config = { freeShippingThreshold: 250, flatShippingFee: 18 };

test('calculateSubtotal computes line item totals accurately', () => {
  assert.equal(calculateSubtotal(sampleCart), 461);
  assert.equal(calculateSubtotal([]), 0);
});

test('calculateShipping applies flat fee below threshold and free above threshold', () => {
  assert.equal(calculateShipping(0, config), 0);
  assert.equal(calculateShipping(88, config), 18);
  assert.equal(calculateShipping(250, config), 0);
  assert.equal(calculateShipping(461, config), 0);
});

test('calculateOrderTotals aggregates itemsCount, subtotal, shipping, and total', () => {
  const belowThreshold = calculateOrderTotals([sampleCart[1]], config);
  assert.deepEqual(belowThreshold, {
    itemsCount: 2,
    subtotal: 176,
    shippingFee: 18,
    total: 194,
  });

  const aboveThreshold = calculateOrderTotals(sampleCart, config);
  assert.deepEqual(aboveThreshold, {
    itemsCount: 3,
    subtotal: 461,
    shippingFee: 0,
    total: 461,
  });
});

test('validateCheckoutForm rejects empty required fields without requiring transfer code or postal code', () => {
  const invalid = validateCheckoutForm({
    customerName: 'A',
    customerEmail: 'bad-email',
    customerPhone: '12',
    shippingAddress: '123',
    city: '',
    postalCode: '',
    bankTransferRef: '',
    senderBankName: '',
    senderAccountName: '',
    transferNote: '',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.customerName);
  assert.ok(invalid.errors.customerEmail);
  assert.ok(invalid.errors.customerPhone);
  assert.ok(invalid.errors.shippingAddress);
  assert.ok(invalid.errors.city);
  assert.equal(invalid.errors.postalCode, undefined);
  assert.equal(invalid.errors.bankTransferRef, undefined);
  assert.ok(invalid.errors.senderBankName);
  assert.ok(invalid.errors.senderAccountName);
});

test('validateCheckoutForm accepts complete bank transfer checkout input without a separate transfer code', () => {
  const valid = validateCheckoutForm({
    customerName: 'Бат-Эрдэнэ',
    customerEmail: 'bat@example.com',
    customerPhone: '99112233',
    shippingAddress: 'Сүхбаатар дүүрэг 1-р хороо',
    city: 'Улаанбаатар',
    postalCode: '',
    bankTransferRef: '',
    senderBankName: 'Хаан Банк',
    senderAccountName: 'Бат-Эрдэнэ',
    transferNote: 'Орой 18 цагаас хойш хүргэнэ үү',
  });
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.errors, {});
});

test('generateOrderNumber creates deterministic ZYV uppercase alphanumeric code', () => {
  const ts = Date.UTC(2026, 10, 13, 12, 0, 0);
  assert.equal(generateOrderNumber(ts, 'a9f2!'), 'ZYV-261113-A9F2');
});

test('computeSalesMetrics and computeTopProducts separate verified, pending, and cancelled orders', () => {
  const orders: Order[] = [
    {
      id: 'o1',
      orderNumber: 'ZYV-261113-0001',
      userId: 'u1',
      customerName: 'Aria Chen',
      customerEmail: 'aria@example.com',
      customerPhone: '+1 212 555 0101',
      shippingAddress: '45 Mercer St',
      city: 'New York',
      postalCode: '10013',
      items: [{ productId: 'p1', sku: 'ZYV-JKT-01', name: 'Jacket', category: 'Outerwear', size: 'L', unitPrice: 285, quantity: 1 }],
      itemsCount: 1,
      subtotal: 285,
      shippingFee: 0,
      total: 285,
      paymentMethod: 'bank_transfer',
      bankTransferRef: 'TRX-1001',
      senderBankName: 'Chase',
      senderAccountName: 'Aria Chen',
      status: 'verified',
      createdAtMs: 1000,
      updatedAtMs: 2000,
    },
    {
      id: 'o2',
      orderNumber: 'ZYV-261113-0002',
      userId: 'u2',
      customerName: 'Devon Ross',
      customerEmail: 'devon@example.com',
      customerPhone: '+1 310 555 0144',
      shippingAddress: '812 Melrose Ave',
      city: 'Los Angeles',
      postalCode: '90046',
      items: [{ productId: 'p3', sku: 'ZYV-TEE-03', name: 'Tee', category: 'Tees', size: 'M', unitPrice: 88, quantity: 2 }],
      itemsCount: 2,
      subtotal: 176,
      shippingFee: 18,
      total: 194,
      paymentMethod: 'bank_transfer',
      bankTransferRef: 'TRX-1002',
      senderBankName: 'Bank of America',
      senderAccountName: 'Devon Ross',
      status: 'pending_verification',
      createdAtMs: 3000,
      updatedAtMs: 3000,
    },
    {
      id: 'o3',
      orderNumber: 'ZYV-261113-0003',
      userId: 'u3',
      customerName: 'Cancelled User',
      customerEmail: 'cancel@example.com',
      customerPhone: '+1 415 555 0199',
      shippingAddress: '100 Pine St',
      city: 'San Francisco',
      postalCode: '94111',
      items: [{ productId: 'p2', sku: 'ZYV-HOD-02', name: 'Hoodie', category: 'Hoodies', size: 'L', unitPrice: 175, quantity: 1 }],
      itemsCount: 1,
      subtotal: 175,
      shippingFee: 18,
      total: 193,
      paymentMethod: 'bank_transfer',
      bankTransferRef: 'TRX-VOID',
      senderBankName: 'Wells Fargo',
      senderAccountName: 'Cancelled User',
      status: 'cancelled',
      createdAtMs: 4000,
      updatedAtMs: 4000,
    },
  ];

  const metrics = computeSalesMetrics(orders);
  assert.equal(metrics.totalOrders, 3);
  assert.equal(metrics.grossRevenue, 479);
  assert.equal(metrics.verifiedRevenue, 285);
  assert.equal(metrics.pendingRevenue, 194);
  assert.equal(metrics.pendingCount, 1);
  assert.equal(metrics.verifiedCount, 1);
  assert.equal(metrics.cancelledCount, 1);
  assert.equal(metrics.averageOrderValue, 239.5);

  const top = computeTopProducts(orders);
  assert.equal(top.length, 2);
  assert.equal(top[0].sku, 'ZYV-JKT-01');
  assert.equal(top[0].revenue, 285);
  assert.equal(top[1].sku, 'ZYV-TEE-03');
  assert.equal(top[1].units, 2);
});

test('filterOrders, filterProducts, ordersToCsv, and isOwnerEmail behave accurately', () => {
  const products: Product[] = [
    {
      id: 'p1',
      name: 'Fearless Chrome Spike Shell Jacket',
      sku: 'ZYV-JKT-01',
      category: 'Outerwear',
      price: 285,
      description: 'Shell jacket',
      fabricSpec: '240 GSM',
      motifType: 'spike',
      garmentType: 'jacket',
      sizes: ['M', 'L'],
      stock: 10,
      active: true,
    },
    {
      id: 'p2',
      name: 'Hidden Archive Sample',
      sku: 'ZYV-HID-99',
      category: 'Hoodies',
      price: 190,
      description: 'Inactive',
      fabricSpec: '500 GSM',
      motifType: 'chain',
      garmentType: 'hoodie',
      sizes: ['L'],
      stock: 0,
      active: false,
    },
  ];

  assert.equal(filterProducts(products, { category: 'All', query: '' }).length, 1);
  assert.equal(filterProducts(products, { category: 'All', query: '', includeInactive: true }).length, 2);
  assert.equal(filterProducts(products, { category: 'Outerwear', query: 'spike' }).length, 1);

  const orders: Order[] = [
    {
      id: 'o1',
      orderNumber: 'ZYV-261113-0001',
      userId: 'u1',
      customerName: 'Aria, Chen',
      customerEmail: 'aria@example.com',
      customerPhone: '+1 212 555 0101',
      shippingAddress: '45 Mercer St',
      city: 'New York',
      postalCode: '10013',
      items: [],
      itemsCount: 1,
      subtotal: 285,
      shippingFee: 0,
      total: 285,
      paymentMethod: 'bank_transfer',
      bankTransferRef: 'TRX-ALPHA',
      senderBankName: 'Chase',
      senderAccountName: 'Aria Chen',
      status: 'pending_verification',
      adminNotes: 'Wire "matched"',
      createdAtMs: 1794657600000,
      updatedAtMs: 1794657600000,
    },
  ];

  assert.equal(filterOrders(orders, { status: 'pending_verification', query: 'trx-alpha' }).length, 1);
  assert.equal(filterOrders(orders, { status: 'verified', query: '' }).length, 0);

  const mnOrder = {
    orderNumber: 'ZYV-261114-8821',
    customerName: 'Бат-Эрдэнэ',
    customerEmail: 'bat@example.com',
    customerPhone: '+976 9911 2233',
    bankTransferRef: 'Бат-Эрдэнэ 99112233',
    senderBankName: 'Хаан Банк',
  };
  assert.equal(matchesOrderLookup(mnOrder, '99112233'), true);
  assert.equal(matchesOrderLookup(mnOrder, '9911-2233'), true);
  assert.equal(matchesOrderLookup(mnOrder, '+976 9911'), true);
  assert.equal(matchesOrderLookup(mnOrder, 'ZYV-261114-8821'), true);
  assert.equal(matchesOrderLookup(mnOrder, '88990011'), false);

  assert.equal(matchesOrderPhone(mnOrder.customerPhone, '99112233'), true);
  assert.equal(matchesOrderPhone(mnOrder.customerPhone, '9911-2233'), true);
  assert.equal(matchesOrderPhone(mnOrder.customerPhone, '+976 9911'), true);
  assert.equal(matchesOrderPhone(mnOrder.customerPhone, 'ZYV-261114-8821'), false);
  assert.equal(matchesOrderPhone(mnOrder.customerPhone, '88990011'), false);

  const csv = ordersToCsv(orders);
  assert.ok(csv.includes('Захиалгын дугаар,Огноо (UTC),Төлөв'));
  assert.ok(csv.includes('"Aria, Chen"'));
  assert.ok(csv.includes('"Wire ""matched"""'));
  assert.ok(csv.includes('ZYV-261113-0001'));

  assert.equal(isOwnerEmail('Baasankhuu.MA@gmail.com', 'baasankhuu.ma@gmail.com'), true);
  assert.equal(isOwnerEmail('guest@example.com', 'baasankhuu.ma@gmail.com'), false);
  assert.equal(isOwnerEmail(null, 'baasankhuu.ma@gmail.com'), false);
});

test('recommendSize maps height, weight, and fitPreference to accurate top and bottom sizes', () => {
  const s = recommendSize(164, 54, 'oversized');
  assert.equal(s.topSize, 'S');
  assert.equal(s.bottomSize, '28');

  const m = recommendSize(173, 66, 'oversized');
  assert.equal(m.topSize, 'M');
  assert.equal(m.bottomSize, '30');

  const baggy = recommendSize(173, 66, 'baggy');
  assert.equal(baggy.topSize, 'L');
  assert.equal(baggy.bottomSize, '32');

  const xl = recommendSize(188, 92, 'oversized');
  assert.equal(xl.topSize, 'XL');
  assert.equal(xl.bottomSize, '34');

  const hoodieMatch = recommendSizeForProduct(
    { name: 'Hoodie', category: 'Hoodies', sizes: ['S', 'M', 'L', 'XL'] },
    173,
    66
  );
  assert.equal(hoodieMatch.recommendedSize, 'M');
  assert.equal(hoodieMatch.chartTab, 'tops');

  const cargoMatch = recommendSizeForProduct(
    { name: 'Cargo', category: 'Bottoms', sizes: ['28', '30', '32', '34'] },
    180,
    78
  );
  assert.equal(cargoMatch.recommendedSize, '32');
  assert.equal(cargoMatch.chartTab, 'bottoms');

  const capMatch = recommendSizeForProduct(
    { name: 'Cap', category: 'Accessories', sizes: ['OS'] },
    190,
    95
  );
  assert.equal(capMatch.recommendedSize, 'OS');
  assert.equal(capMatch.chartTab, 'accessories');

  const limitedMatch = recommendSizeForProduct(
    { name: 'Limited Jacket', category: 'Outerwear', sizes: ['M', 'L'] },
    160,
    50
  );
  assert.equal(limitedMatch.recommendedSize, 'M');

  const exceededTop = recommendSizeForProduct(
    { name: 'Hoodie', category: 'Hoodies', sizes: ['S', 'M', 'L', 'XL'] },
    208,
    125
  );
  assert.equal(exceededTop.outOfRange, true);
  assert.equal(exceededTop.recommendedSize, 'Захиалгаар');
  assert.ok(exceededTop.fitSummary.includes('Custom Order'));

  const belowBottom = recommendSizeForProduct(
    { name: 'Cargo', category: 'Bottoms', sizes: ['28', '30', '32', '34'] },
    150,
    42
  );
  assert.equal(belowBottom.outOfRange, true);
  assert.equal(belowBottom.recommendedSize, 'Захиалгаар');
});

test('mergeSiteContent overrides supplied non-empty strings and falls back to defaults', () => {
  const fullDefault = mergeSiteContent(undefined);
  assert.equal(fullDefault.navCollection, 'Бүх бараа');
  assert.equal(fullDefault.navLookbook, 'Захиалах заавар');
  assert.ok(fullDefault.footerTagline.includes("N47°55'06.680''"));
  assert.ok(fullDefault.footerTagline.toLowerCase().includes('zyvesque'));
  assert.equal(getCategoryLabel('Outerwear', fullDefault), 'Гадуур хувцас');
  assert.equal(getOrderStatusLabel('pending_verification', fullDefault), 'Шалгагдаж байна');

  const overridden = mergeSiteContent({
    heroPrimaryCta: 'ОДОО ЗАХИАЛАХ',
    navSizing: '',
    navLookbook: undefined,
    categoryOuterwearLabel: 'Куртка',
    statusVerifiedLabel: 'Төлбөр батлагдлаа',
    guideStep1CardTitle: 'Өөрийн размераа ав',
  });
  assert.equal(overridden.heroPrimaryCta, 'ОДОО ЗАХИАЛАХ');
  assert.equal(overridden.navSizing, '');
  assert.equal(overridden.navLookbook, 'Захиалах заавар');
  assert.equal(overridden.guideStep1CardTitle, 'Өөрийн размераа ав');
  assert.equal(getCategoryLabel('Outerwear', overridden), 'Куртка');
  assert.equal(getOrderStatusLabel('verified', overridden), 'Төлбөр батлагдлаа');
});

test('formatCurrency formats integer MNT values with ₮ suffix', () => {
  assert.equal(formatCurrency(350000), '350,000₮');
  assert.equal(formatCurrency(10000), '10,000₮');
  assert.equal(formatCurrency(0), '0₮');
});

test('resolveStoreCategories, generateCategoryId, and custom category metrics handle additions and removals', () => {
  const defaults = resolveStoreCategories(undefined);
  assert.equal(defaults.length, 5);
  assert.equal(defaults[0].id, 'Outerwear');

  const customCats = [
    { id: 'Hoodies', label: 'Зузаан хүүди' },
    { id: 'Headwear', label: 'Малгай' },
  ];
  const resolvedCustom = resolveStoreCategories({ categories: customCats });
  assert.deepEqual(resolvedCustom, customCats);
  assert.equal(getCategoryLabel('Headwear', undefined, resolvedCustom), 'Малгай');
  assert.equal(getCategoryLabel('RemovedCat', undefined, resolvedCustom), 'RemovedCat');

  assert.deepEqual(resolveStoreCategories({ categories: [] }), []);

  const generated = generateCategoryId('Малгай', ['Outerwear', 'Cat']);
  assert.equal(generated, 'Cat-2');
  const asciiId = generateCategoryId('Heavy Jackets!', ['Heavy-Jackets']);
  assert.equal(asciiId, 'Heavy-Jackets-2');
});

test('per-size stock helpers track sizeStock, sold-out sizes, low-stock warnings, and ordering', () => {
  const sizedProduct: Product = {
    id: 'p-sized',
    name: 'Boxy Hoodie',
    sku: 'ZYV-HOD-10',
    category: 'Hoodies',
    price: 220000,
    description: 'Heavyweight boxy hoodie',
    fabricSpec: '500 GSM',
    motifType: 'chain',
    garmentType: 'hoodie',
    sizes: ['S', 'M', 'L', 'XL'],
    stock: 99,
    sizeStock: { S: 0, M: 2, L: 5, XL: 0 },
    featured: true,
    displayOrder: 2,
    active: true,
  };

  assert.equal(getSizeStock(sizedProduct, 'S'), 0);
  assert.equal(getSizeStock(sizedProduct, 'm'), 2);
  assert.equal(getTotalProductStock(sizedProduct), 7);
  assert.equal(isProductOutOfStock(sizedProduct), false);
  assert.equal(getFirstAvailableSize(sizedProduct, 'S'), 'M');
  assert.equal(hasLowStockWarning(sizedProduct, 3), true);
  assert.deepEqual(
    getLowStockSizes(sizedProduct, 3).map((x) => x.size),
    ['S', 'M', 'XL']
  );

  const synced = syncSizeStockDraft(['S', 'M', 'L'], undefined, 10);
  assert.equal(computeTotalStockFromSizes(synced, ['S', 'M', 'L']), 10);
  assert.deepEqual(synced, { S: 4, M: 3, L: 3 });

  const soldOutProduct: Product = {
    ...sizedProduct,
    id: 'p-out',
    sizeStock: { S: 0, M: 0, L: 0, XL: 0 },
    stock: 0,
    featured: false,
    displayOrder: 0,
  };
  assert.equal(isProductOutOfStock(soldOutProduct), true);

  const p3: Product = {
    ...sizedProduct,
    id: 'p-third',
    featured: false,
    displayOrder: 1,
  };
  const sorted = sortCatalogProducts([sizedProduct, p3, soldOutProduct]);
  assert.deepEqual(
    sorted.map((p) => p.id),
    ['p-out', 'p-third', 'p-sized']
  );

  const featured = getFeaturedProducts([soldOutProduct, p3, sizedProduct], 2);
  assert.equal(featured[0].id, 'p-sized');
  assert.equal(featured.length, 2);
});

test('date range analytics, period comparisons, and trend series aggregate periods properly', () => {
  const DAY = 24 * 60 * 60 * 1000;
  const nowMs = new Date(2026, 10, 14, 15, 0, 0).getTime();
  const baseOrder: Order = {
    id: 'o1',
    orderNumber: 'ZYV-261114-0001',
    userId: 'u1',
    customerName: 'User',
    customerEmail: 'u@example.com',
    customerPhone: '99112233',
    shippingAddress: 'UB',
    city: 'UB',
    postalCode: '14200',
    items: [{ productId: 'p1', sku: 'S1', name: 'Jacket', category: 'Outerwear', size: 'L', unitPrice: 100000, quantity: 1 }],
    itemsCount: 1,
    subtotal: 100000,
    shippingFee: 0,
    total: 100000,
    paymentMethod: 'bank_transfer',
    bankTransferRef: 'User 99112233',
    senderBankName: 'Khan',
    senderAccountName: 'User',
    status: 'verified',
    createdAtMs: nowMs - 60 * 60 * 1000,
    updatedAtMs: nowMs - 60 * 60 * 1000,
  };
  const yesterdayOrder: Order = {
    ...baseOrder,
    id: 'o2',
    orderNumber: 'ZYV-261113-0002',
    total: 50000,
    subtotal: 50000,
    status: 'pending_verification',
    createdAtMs: nowMs - DAY,
    updatedAtMs: nowMs - DAY,
  };

  const todayOnly = filterOrdersByDateRange([baseOrder, yesterdayOrder], 'today', nowMs);
  assert.equal(todayOnly.length, 1);
  assert.equal(todayOnly[0].id, 'o1');

  const cmp = computePeriodComparison([baseOrder, yesterdayOrder], 'today', undefined, nowMs);
  assert.equal(cmp.current.grossRevenue, 100000);
  assert.equal(cmp.previous?.grossRevenue, 50000);
  assert.equal(cmp.deltas.grossRevenuePct, 100);

  const series7d = computeRevenueTrendSeries([baseOrder, yesterdayOrder], '7d', nowMs);
  assert.equal(series7d.length, 7);
  assert.equal(series7d[series7d.length - 1].verifiedRevenue, 100000);
});

test('resolveStoreSizeCharts and ordersToCsv reflect custom charts and status labels', () => {
  const customCharts = resolveStoreSizeCharts({
    sizeCharts: {
      tops: [
        {
          size: 'M',
          heightRange: '170 – 176 см',
          weightRange: '60 – 71 кг',
          chestCm: 132,
          shoulderCm: 62,
          lengthCm: 72,
          sleeveCm: 62,
        },
      ],
      tees: [],
      bottoms: [],
      accessorySizeLabel: 'Чөлөөт размер',
      accessoryRange: '54 – 60 см',
      accessoryNote: 'Custom fit note',
    },
  });
  assert.equal(customCharts.tops.find((r) => r.size === 'M')?.chestCm, 132);
  assert.equal(customCharts.accessoryRange, '54 – 60 см');

  const capRec = recommendSizeForProduct(
    { name: 'Cap', category: 'Accessories', sizes: ['OS'] },
    175,
    70,
    customCharts
  );
  assert.ok(capRec.fitSummary.includes('54 – 60 см'));

  const customContent = mergeSiteContent({ statusVerifiedLabel: 'Төлбөр орсон' });
  const csv = ordersToCsv(
    [
      {
        id: 'o1',
        orderNumber: 'ZYV-261114-0001',
        userId: 'u1',
        customerName: 'Bat',
        customerEmail: 'bat@example.com',
        customerPhone: '99112233',
        shippingAddress: 'UB',
        city: 'UB',
        postalCode: '14200',
        items: [],
        itemsCount: 1,
        subtotal: 200000,
        shippingFee: 0,
        total: 200000,
        paymentMethod: 'bank_transfer',
        bankTransferRef: 'Bat 99112233',
        senderBankName: 'Khan',
        senderAccountName: 'Bat',
        status: 'verified',
        createdAtMs: 1794657600000,
        updatedAtMs: 1794657600000,
      },
    ],
    customContent
  );
  assert.ok(csv.includes('Төлбөр орсон'));
  assert.ok(csv.includes('200000'));
});

test('both category and individual garment size charts resolve, sanitize, and recommend accurately', () => {
  const categoryCharts = resolveStoreSizeCharts({
    sizeCharts: {
      tops: [
        {
          size: 'S',
          heightRange: '160 – 168 см',
          weightRange: '50 – 60 кг',
          chestCm: 118,
          shoulderCm: 54,
          lengthCm: 67,
          sleeveCm: 58,
        },
        {
          size: 'M',
          heightRange: '169 – 176 см',
          weightRange: '61 – 72 кг',
          chestCm: 124,
          shoulderCm: 57,
          lengthCm: 70,
          sleeveCm: 60,
        },
      ],
      tees: [
        {
          size: 'S',
          heightRange: '158 – 167 см',
          weightRange: '48 – 59 кг',
          chestCm: 114,
          shoulderCm: 52,
          lengthCm: 69,
          sleeveCm: 21,
        },
        {
          size: 'M',
          heightRange: '168 – 176 см',
          weightRange: '60 – 72 кг',
          chestCm: 120,
          shoulderCm: 55,
          lengthCm: 72,
          sleeveCm: 23,
        },
      ],
      bottoms: [
        {
          size: '30',
          heightRange: '169 – 176 см',
          weightRange: '61 – 72 кг',
          waistCm: 78,
          lengthCm: 103,
          thighCm: 33,
        },
      ],
      accessorySizeLabel: 'Чөлөөт размер',
      accessoryRange: '55 – 61 см',
      accessoryNote: 'Category accessory note',
    },
  });

  // 1. Garment without customSizeChart falls back to category chart
  const categoryTeeMatch = recommendSizeForProduct(
    { name: 'Standard Tee', category: 'Tees', garmentType: 'tee', sizes: ['S', 'M', 'L'] },
    172,
    65,
    categoryCharts
  );
  assert.equal(categoryTeeMatch.isCustomChart, false);
  assert.equal(categoryTeeMatch.chartTab, 'tees');
  assert.equal(categoryTeeMatch.recommendedSize, 'M');
  assert.equal(categoryTeeMatch.matchedTopRow?.chestCm, 120);

  // 2. Garment WITH individual customSizeChart overrides category ranges & measurements
  const croppedZipHoodie = {
    name: 'Cropped Heavy Zip Hoodie',
    category: 'Hoodies',
    garmentType: 'hoodie' as const,
    sizes: ['XS', 'S', 'M'],
    customSizeChart: {
      mode: 'tops' as const,
      tops: [
        {
          size: 'XS',
          heightRange: '155 – 164 см',
          weightRange: '45 – 55 кг',
          chestCm: 112,
          shoulderCm: 52,
          lengthCm: 58,
          sleeveCm: 56,
        },
        {
          size: 'S',
          heightRange: '165 – 174 см',
          weightRange: '56 – 68 кг',
          chestCm: 118,
          shoulderCm: 55,
          lengthCm: 61,
          sleeveCm: 58,
        },
        {
          size: 'M',
          heightRange: '175 – 184 см',
          weightRange: '69 – 82 кг',
          chestCm: 126,
          shoulderCm: 58,
          lengthCm: 64,
          sleeveCm: 60,
        },
      ],
    },
  };

  // At 172cm / 65kg: category `tops` recommends 'M' (chest 124), but individual chart recommends 'S' (chest 118, cropped length 61)
  const customMatch = recommendSizeForProduct(croppedZipHoodie, 172, 65, categoryCharts);
  assert.equal(customMatch.isCustomChart, true);
  assert.equal(customMatch.recommendedSize, 'S');
  assert.equal(customMatch.matchedTopRow?.lengthCm, 61);
  assert.equal(customMatch.matchedTopRow?.chestCm, 118);

  // Out-of-range check uses the individual chart bounds (max height 184)
  const customOutOfRange = recommendSizeForProduct(croppedZipHoodie, 189, 75, categoryCharts);
  assert.equal(customOutOfRange.isCustomChart, true);
  assert.equal(customOutOfRange.outOfRange, true);
  assert.equal(customOutOfRange.recommendedSize, 'Захиалгаар');

  // 3. Individual bottoms chart
  const wideCargo = {
    name: 'Wide Ballon Cargo',
    category: 'Bottoms',
    garmentType: 'cargo' as const,
    sizes: ['28', '30'],
    customSizeChart: {
      mode: 'bottoms' as const,
      bottoms: [
        {
          size: '28',
          heightRange: '160 – 170 см',
          weightRange: '52 – 62 кг',
          waistCm: 76,
          lengthCm: 105,
          thighCm: 36,
        },
        {
          size: '30',
          heightRange: '171 – 180 см',
          weightRange: '63 – 76 кг',
          waistCm: 82,
          lengthCm: 108,
          thighCm: 38,
        },
      ],
    },
  };
  const cargoRec = recommendSizeForProduct(wideCargo, 175, 68, categoryCharts);
  assert.equal(cargoRec.isCustomChart, true);
  assert.equal(cargoRec.recommendedSize, '30');
  assert.equal(cargoRec.matchedBottomRow?.thighCm, 38);

  // 4. Individual accessories chart
  const customBeanie = {
    name: 'Heavy Rib Beanie',
    category: 'Accessories',
    garmentType: 'beanie' as const,
    sizes: ['OS'],
    customSizeChart: {
      mode: 'accessories' as const,
      accessorySizeLabel: 'Сунгалттай 1 размер',
      accessoryRange: '52 – 62 см',
      accessoryNote: 'Гүн суулттай зузаан сүлжмэл.',
    },
  };
  const resolvedBeanie = resolveProductSizeChart(customBeanie, categoryCharts);
  assert.equal(resolvedBeanie.isCustom, true);
  assert.equal(resolvedBeanie.accessoryRange, '52 – 62 см');
  const beanieRec = recommendSizeForProduct(customBeanie, 175, 70, categoryCharts);
  assert.equal(beanieRec.isCustomChart, true);
  assert.ok(beanieRec.fitSummary.includes('52 – 62 см'));

  // 5. sanitizeCustomSizeChart rejects invalid data and clamps numeric bounds
  assert.equal(sanitizeCustomSizeChart(null), undefined);
  assert.equal(sanitizeCustomSizeChart({ mode: 'invalid' }), undefined);
  assert.equal(sanitizeCustomSizeChart({ mode: 'tops', tops: [] }), undefined);
  const sanitized = sanitizeCustomSizeChart({
    mode: 'tops',
    tops: [
      {
        size: 'L',
        heightRange: '176 – 184 см',
        weightRange: '72 – 84 кг',
        chestCm: 999,
        shoulderCm: 60,
        lengthCm: 74,
        sleeveCm: 62,
      },
    ],
  });
  assert.equal(sanitized?.tops?.[0].chestCm, 250);

  // 6. buildDefaultCustomSizeChartForProduct pre-populates using category chart & product sizes
  const built = buildDefaultCustomSizeChartForProduct(
    { category: 'Outerwear', garmentType: 'jacket', sizes: ['S', 'M'] },
    categoryCharts
  );
  assert.equal(built.mode, 'tops');
  assert.equal(built.tops?.length, 2);
  assert.equal(built.tops?.[0].chestCm, 118);
  assert.equal(built.tops?.[1].chestCm, 124);
});

test('sanitizeTextOffsets clamps coordinates, drops zero offsets, and rejects invalid keys', () => {
  assert.equal(sanitizeTextOffsets(null), undefined);
  assert.equal(sanitizeTextOffsets([]), undefined);
  assert.equal(sanitizeTextOffsets({ heroTitlePrefix: { x: 0, y: 0 } }), undefined);

  const sanitized = sanitizeTextOffsets({
    heroTitlePrefix: { x: 42.6, y: -18.2 },
    heroSubtitle: { x: 1400, y: -999 },
    footerTagline: { x: 0, y: 0 },
    'invalid key!': { x: 10, y: 10 },
    brokenValue: 'nope',
  });

  assert.deepEqual(sanitized, {
    heroTitlePrefix: { x: 43, y: -18 },
    heroSubtitle: { x: 600, y: -600 },
  });
});

test('sanitizeTextStyles validates included font families, clamps fontSize, and drops empty entries', () => {
  assert.equal(sanitizeTextStyles(null), undefined);
  assert.equal(sanitizeTextStyles([]), undefined);
  assert.equal(sanitizeTextStyles({ heroTitlePrefix: {} }), undefined);

  const sanitized = sanitizeTextStyles({
    heroTitlePrefix: { font: 'display', fontSize: 52.4 },
    heroSubtitle: { font: 'script', fontSize: 4 },
    heroPrimaryCta: { font: 'unknown-font', fontSize: 220 },
    footerTagline: { font: 'mono' },
    'invalid key': { font: 'sans', fontSize: 16 },
  });

  assert.deepEqual(sanitized, {
    heroTitlePrefix: { font: 'display', fontSize: 52 },
    heroSubtitle: { font: 'script', fontSize: 10 },
    heroPrimaryCta: { fontSize: 96 },
    footerTagline: { font: 'mono' },
  });
});

test('sanitizeCustomTexts filters invalid blocks, clamps coords and font sizes, and caps at 30', () => {
  assert.equal(sanitizeCustomTexts(null), undefined);
  assert.equal(sanitizeCustomTexts([]), undefined);

  const sanitized = sanitizeCustomTexts([
    { id: 'txt-1', view: 'store', text: 'Шинэ уриа', x: -2000, y: 7500, font: 'display', fontSize: 120 },
    { id: 'txt-1', view: 'collection', text: 'Duplicate id', x: 10, y: 20 },
    { id: '', view: 'sizing', text: 'Missing id', x: 0, y: 0 },
    { id: 'txt-2', view: 'sizing', text: '   ', x: 40, y: 240, font: 'mono', fontSize: 6 },
  ]);

  assert.deepEqual(sanitized, [
    { id: 'txt-1', view: 'store', text: 'Шинэ уриа', x: -1200, y: 6000, font: 'display', fontSize: 96 },
    { id: 'txt-2', view: 'sizing', text: '   ', x: 40, y: 240, font: 'mono', fontSize: 10 },
  ]);
});

test('computeStatusFunnelStats computes empty and mixed order status conversion rates accurately', () => {
  const empty = computeStatusFunnelStats([]);
  assert.deepEqual(empty, {
    totalOrders: 0,
    pendingCount: 0,
    verifiedCount: 0,
    shippedCount: 0,
    cancelledCount: 0,
    confirmedCount: 0,
    conversionRatePct: 0,
    pendingRatePct: 0,
    cancellationRatePct: 0,
    fulfillmentRatePct: 0,
  });

  const makeOrder = (id: string, status: Order['status']): Order => ({
    id,
    orderNumber: `ZYV-261115-${id}`,
    userId: `u-${id}`,
    customerName: 'Test User',
    customerEmail: 'test@example.com',
    customerPhone: '99112233',
    shippingAddress: 'UB',
    city: 'UB',
    postalCode: '',
    items: [],
    itemsCount: 1,
    subtotal: 100000,
    shippingFee: 0,
    total: 100000,
    paymentMethod: 'bank_transfer',
    bankTransferRef: 'Test 99112233',
    senderBankName: 'Khan',
    senderAccountName: 'Test User',
    status,
    createdAtMs: 1000,
    updatedAtMs: 1000,
  });

  const stats = computeStatusFunnelStats([
    makeOrder('1', 'pending_verification'),
    makeOrder('2', 'verified'),
    makeOrder('3', 'shipped'),
    makeOrder('4', 'shipped'),
    makeOrder('5', 'cancelled'),
  ]);

  assert.equal(stats.totalOrders, 5);
  assert.equal(stats.pendingCount, 1);
  assert.equal(stats.verifiedCount, 1);
  assert.equal(stats.shippedCount, 2);
  assert.equal(stats.cancelledCount, 1);
  assert.equal(stats.confirmedCount, 3);
  assert.equal(stats.conversionRatePct, 60);
  assert.equal(stats.pendingRatePct, 20);
  assert.equal(stats.cancellationRatePct, 20);
  assert.equal(stats.fulfillmentRatePct, 67);
});

test('computeSizeDemandStats aggregates sold units skipping cancelled orders and preserves canonical size order', () => {
  const products: Product[] = [
    {
      id: 'p1',
      name: 'Cargo',
      sku: 'ZYV-BTM-01',
      category: 'Bottoms',
      price: 210000,
      description: 'Cargo',
      fabricSpec: 'Ripstop',
      motifType: 'spike',
      garmentType: 'cargo',
      sizes: ['32', '28', '30'],
      stock: 9,
      sizeStock: { '28': 2, '30': 4, '32': 3 },
      active: true,
    },
    {
      id: 'p2',
      name: 'Hoodie',
      sku: 'ZYV-HOD-01',
      category: 'Hoodies',
      price: 240000,
      description: 'Hoodie',
      fabricSpec: '500 GSM',
      motifType: 'chain',
      garmentType: 'hoodie',
      sizes: ['L', 'M', 'XS'],
      stock: 10,
      sizeStock: { XS: 1, M: 5, L: 4 },
      active: true,
    },
    {
      id: 'p3',
      name: 'Cap',
      sku: 'ZYV-ACC-01',
      category: 'Accessories',
      price: 65000,
      description: 'Cap',
      fabricSpec: 'Twill',
      motifType: 'fluid',
      garmentType: 'cap',
      sizes: [],
      stock: 6,
      active: true,
    },
  ];

  const orders: Order[] = [
    {
      id: 'o1',
      orderNumber: 'ZYV-1',
      userId: 'u1',
      customerName: 'Bat',
      customerEmail: 'bat@example.com',
      customerPhone: '99112233',
      shippingAddress: 'UB',
      city: 'UB',
      postalCode: '',
      items: [
        { productId: 'p2', sku: 'ZYV-HOD-01', name: 'Hoodie', category: 'Hoodies', size: 'm', unitPrice: 240000, quantity: 3 },
        { productId: 'p1', sku: 'ZYV-BTM-01', name: 'Cargo', category: 'Bottoms', size: '30', unitPrice: 210000, quantity: 2 },
      ],
      itemsCount: 5,
      subtotal: 1140000,
      shippingFee: 0,
      total: 1140000,
      paymentMethod: 'bank_transfer',
      bankTransferRef: 'Bat 99112233',
      senderBankName: 'Khan',
      senderAccountName: 'Bat',
      status: 'verified',
      createdAtMs: 1000,
      updatedAtMs: 1000,
    },
    {
      id: 'o2',
      orderNumber: 'ZYV-2',
      userId: 'u2',
      customerName: 'Bold',
      customerEmail: 'bold@example.com',
      customerPhone: '88112233',
      shippingAddress: 'UB',
      city: 'UB',
      postalCode: '',
      items: [
        { productId: 'p2', sku: 'ZYV-HOD-01', name: 'Hoodie', category: 'Hoodies', size: 'L', unitPrice: 240000, quantity: 10 },
      ],
      itemsCount: 10,
      subtotal: 2400000,
      shippingFee: 0,
      total: 2400000,
      paymentMethod: 'bank_transfer',
      bankTransferRef: 'Bold 88112233',
      senderBankName: 'Khan',
      senderAccountName: 'Bold',
      status: 'cancelled',
      createdAtMs: 2000,
      updatedAtMs: 2000,
    },
  ];

  const stats = computeSizeDemandStats(orders, products);
  assert.deepEqual(
    stats.map((s) => s.size),
    ['XS', 'M', 'L', '28', '30', '32', 'OS']
  );

  const m = stats.find((s) => s.size === 'M');
  assert.equal(m?.soldUnits, 3);
  assert.equal(m?.soldRevenue, 720000);
  assert.equal(m?.currentStock, 5);

  const l = stats.find((s) => s.size === 'L');
  assert.equal(l?.soldUnits, 0);
  assert.equal(l?.currentStock, 4);

  const s30 = stats.find((s) => s.size === '30');
  assert.equal(s30?.soldUnits, 2);
  assert.equal(s30?.soldRevenue, 420000);
  assert.equal(s30?.currentStock, 4);

  const os = stats.find((s) => s.size === 'OS');
  assert.equal(os?.currentStock, 6);
});

test('computeCustomerOrderHistory matches normalized phones and emails and calculates lifetime/verified spend', () => {
  const base: Omit<Order, 'id' | 'orderNumber' | 'customerPhone' | 'customerEmail' | 'status' | 'total' | 'createdAtMs'> = {
    userId: 'u1',
    customerName: 'Ankhbayar',
    shippingAddress: 'UB',
    city: 'Улаанбаатар',
    postalCode: '',
    items: [],
    itemsCount: 1,
    subtotal: 200000,
    shippingFee: 0,
    paymentMethod: 'bank_transfer',
    bankTransferRef: 'Ankh 99112233',
    senderBankName: 'Golomt',
    senderAccountName: 'Ankhbayar',
    updatedAtMs: 1000,
  };

  const target: Order = {
    ...base,
    id: 'ord-current',
    orderNumber: 'ZYV-261116-0004',
    customerPhone: '9911-2233',
    customerEmail: 'Ankh@example.com',
    status: 'pending_verification',
    total: 180000,
    createdAtMs: 4000,
  };

  const orders: Order[] = [
    target,
    {
      ...base,
      id: 'ord-phone-976',
      orderNumber: 'ZYV-261110-0002',
      customerPhone: '+976 9911 2233',
      customerEmail: 'other@example.com',
      status: 'shipped',
      total: 250000,
      createdAtMs: 2000,
    },
    {
      ...base,
      id: 'ord-email-match',
      orderNumber: 'ZYV-261112-0003',
      customerPhone: '80001122',
      customerEmail: 'ankh@example.com',
      status: 'verified',
      total: 120000,
      createdAtMs: 3000,
    },
    {
      ...base,
      id: 'ord-cancelled',
      orderNumber: 'ZYV-261101-0001',
      customerPhone: '99112233',
      customerEmail: 'ankh@example.com',
      status: 'cancelled',
      total: 500000,
      createdAtMs: 1000,
    },
    {
      ...base,
      id: 'ord-stranger',
      orderNumber: 'ZYV-261115-9999',
      customerPhone: '88997766',
      customerEmail: 'stranger@example.com',
      status: 'verified',
      total: 900000,
      createdAtMs: 5000,
    },
  ];

  const history = computeCustomerOrderHistory(orders, target);
  assert.equal(history.totalOrders, 4);
  assert.equal(history.activeOrdersCount, 3);
  assert.equal(history.lifetimeSpend, 550000);
  assert.equal(history.verifiedSpend, 370000);
  assert.equal(history.isRepeatCustomer, true);
  assert.deepEqual(
    history.previousOrders.map((o) => o.id),
    ['ord-email-match', 'ord-phone-976', 'ord-cancelled']
  );

  const singleHistory = computeCustomerOrderHistory(orders, orders[4]);
  assert.equal(singleHistory.totalOrders, 1);
  assert.equal(singleHistory.isRepeatCustomer, false);
  assert.deepEqual(singleHistory.previousOrders, []);
});

test('MONGOLIA_LOCATIONS covers Ulaanbaatar (9 districts) and all 21 aimags with soum and khoroo/bag options', () => {
  assert.equal(MONGOLIA_LOCATIONS.length, 22);
  assert.equal(MONGOLIA_LOCATIONS[0].id, 'Улаанбаатар');

  const ubDistricts = getSubDistrictsForProvince('Улаанбаатар');
  assert.equal(ubDistricts.length, 9);
  assert.equal(getUnitsForSubDistrict('Улаанбаатар', 'Баянзүрх дүүрэг').length, 43);
  assert.equal(getUnitsForSubDistrict('Улаанбаатар', 'Сүхбаатар дүүрэг').length, 20);

  const aimags = MONGOLIA_LOCATIONS.slice(1);
  assert.equal(aimags.length, 21);
  for (const aimag of aimags) {
    const subs = getSubDistrictsForProvince(aimag.id);
    assert.ok(subs.length >= 2, `${aimag.name} should have at least 2 soums`);
    for (const sub of subs) {
      const units = getUnitsForSubDistrict(aimag.id, sub.name);
      assert.ok(units.length >= 3, `${aimag.name} -> ${sub.name} should have bag options`);
    }
  }

  assert.deepEqual(getSubDistrictsForProvince('Unknown'), []);
  assert.deepEqual(getUnitsForSubDistrict('Улаанбаатар', 'Unknown'), []);
});

test('structured delivery address validation and formatting satisfy blueprint bounds', () => {
  const missing = validateStructuredDeliveryAddress({
    provinceCity: 'Улаанбаатар',
    districtSoum: '',
    khorooBag: '',
    building: '',
    apartment: '',
    extraNote: '',
  });
  assert.equal(missing.valid, false);
  assert.equal(missing.errors.provinceCity, undefined);
  assert.ok(missing.errors.districtSoum);
  assert.ok(missing.errors.khorooBag);
  assert.ok(missing.errors.building);
  assert.ok(missing.errors.apartment);

  const complete = {
    provinceCity: 'Улаанбаатар',
    districtSoum: 'Сүхбаатар дүүрэг',
    khorooBag: '1-р хороо',
    building: '15-р байр',
    apartment: '24',
    extraNote: '2-р орц, код #1234',
  };
  assert.equal(validateStructuredDeliveryAddress(complete).valid, true);

  const formattedWithNote = buildFormattedShippingAddress(complete);
  assert.equal(
    formattedWithNote,
    'Сүхбаатар дүүрэг, 1-р хороо, Байр: 15-р байр, Тоот: 24 (2-р орц, код #1234)'
  );
  assert.ok(formattedWithNote.length <= 300);

  const formattedWithoutNote = buildFormattedShippingAddress({
    ...complete,
    extraNote: '   ',
  });
  assert.equal(
    formattedWithoutNote,
    'Сүхбаатар дүүрэг, 1-р хороо, Байр: 15-р байр, Тоот: 24'
  );
});

test('validateCheckoutForm strictly requires an 8-digit phone number and MONGOLIAN_BANKS includes all Mongolian banks', () => {
  const baseValid = {
    customerName: 'Бат-Эрдэнэ',
    customerEmail: 'bat@example.com',
    customerPhone: '99112233',
    shippingAddress: 'Сүхбаатар дүүрэг 1-р хороо',
    city: 'Улаанбаатар',
    postalCode: '00000',
    bankTransferRef: 'Бат-Эрдэнэ 99112233',
    senderBankName: MONGOLIAN_BANKS[0],
    senderAccountName: 'Бат-Эрдэнэ',
    transferNote: '',
  };

  assert.equal(validateCheckoutForm(baseValid).valid, true);
  assert.ok(validateCheckoutForm({ ...baseValid, customerPhone: '9911223' }).errors.customerPhone);
  assert.ok(validateCheckoutForm({ ...baseValid, customerPhone: '991122334' }).errors.customerPhone);
  assert.ok(validateCheckoutForm({ ...baseValid, customerPhone: '+97699112233' }).errors.customerPhone);
  assert.ok(validateCheckoutForm({ ...baseValid, customerPhone: '9911223a' }).errors.customerPhone);
  assert.equal(validateCheckoutForm({ ...baseValid, customerPhone: '88001122' }).valid, true);

  assert.equal(MONGOLIAN_BANKS.length, 12);
  assert.ok(MONGOLIAN_BANKS.includes('Хаан банк'));
  assert.ok(MONGOLIAN_BANKS.includes('Голомт банк'));
  assert.ok(MONGOLIAN_BANKS.includes('ХасБанк'));
  assert.ok(MONGOLIAN_BANKS.includes('М банк (M Bank)'));
  assert.ok(OTHER_BANK_OPTION.length >= 2);
});

test('computeDragSnap snaps to page center, origin axes, and sibling text edges/centers with guides', () => {
  const startBox = createDocBox('dragged', {
    left: 200,
    right: 300,
    top: 100,
    bottom: 140,
    width: 100,
    height: 40,
  });
  const sibling = createDocBox('sibling', {
    left: 420,
    right: 520,
    top: 260,
    bottom: 300,
    width: 100,
    height: 40,
  });

  // Page center X is 500 -> dragged centerX starts at 250 -> moving dx=+247 leaves centerX at 497 (within 6px of 500)
  const centerSnap = computeDragSnap({
    startBox,
    dx: 247,
    dy: 12,
    targets: [sibling],
    pageCenterX: 500,
    origCoords: { x: 0, y: 0 },
  });
  assert.equal(centerSnap.snappedDx, 250);
  assert.equal(centerSnap.snappedDy, 12);
  assert.ok(centerSnap.guides.some((g) => g.axis === 'x' && g.kind === 'page-center' && g.pos === 500));

  // Aligning left edge with sibling left (420) and top edge with sibling top (260)
  const edgeSnap = computeDragSnap({
    startBox,
    dx: 217, // rawLeft = 417 (3px from 420)
    dy: 164, // rawTop = 264 (4px from 260)
    targets: [sibling],
    pageCenterX: 700,
    origCoords: { x: 0, y: 0 },
  });
  assert.equal(edgeSnap.snappedDx, 220);
  assert.equal(edgeSnap.snappedDy, 160);
  assert.ok(edgeSnap.guides.some((g) => g.axis === 'x' && g.kind === 'element' && g.pos === 420));
  assert.ok(edgeSnap.guides.some((g) => g.axis === 'y' && g.kind === 'element' && g.pos === 260));

  // Snapping back to home origin (X=0, Y=0) when dragging EditableText near baseline
  const offsetBox = createDocBox('field', {
    left: 120,
    right: 220,
    top: 115,
    bottom: 155,
    width: 100,
    height: 40,
  });
  const originSnap = computeDragSnap({
    startBox: offsetBox,
    dx: -18, // origCoords = (20, 15), so -18 moves to x=+2 (within 6px of 0)
    dy: -12, // -12 moves to y=+3 (within 6px of 0)
    targets: [],
    pageCenterX: 800,
    homeCenter: { x: 150, y: 120 },
    origCoords: { x: 20, y: 15 },
  });
  assert.equal(originSnap.snappedDx, -20);
  assert.equal(originSnap.snappedDy, -15);
  assert.ok(originSnap.guides.some((g) => g.axis === 'x' && g.kind === 'origin'));
  assert.ok(originSnap.guides.some((g) => g.axis === 'y' && g.kind === 'origin'));
});

test('hasVisibleText and deleted text snapshot helpers remember only valid just-deleted text', () => {
  assert.equal(hasVisibleText('ЦУГЛУУЛГА ҮЗЭХ'), true);
  assert.equal(hasVisibleText('   '), false);
  assert.equal(hasVisibleText(''), false);
  assert.equal(hasVisibleText(undefined), false);
  assert.equal(hasVisibleText(null), false);

  assert.equal(
    createDeletedFieldSnapshot({
      key: 'heroPrimaryCta',
      label: 'Эхлэл: Үндсэн товч',
      text: '   ',
    }),
    null
  );

  const firstDeleted = createDeletedFieldSnapshot({
    key: 'heroPrimaryCta',
    label: 'Эхлэл: Үндсэн товч',
    text: 'МИНИЙ ШИНЭ ТОВЧ',
    offset: { x: 12, y: -8 },
    style: { font: 'display', fontSize: 20 },
  });
  assert.deepEqual(firstDeleted, {
    kind: 'field',
    key: 'heroPrimaryCta',
    label: 'Эхлэл: Үндсэн товч',
    text: 'МИНИЙ ШИНЭ ТОВЧ',
    offset: { x: 12, y: -8 },
    style: { font: 'display', fontSize: 20 },
  });

  assert.equal(
    createDeletedCustomTextSnapshot({
      id: 'c1',
      view: 'store',
      text: '  ',
      x: 0,
      y: 120,
    }),
    null
  );

  const customDeleted = createDeletedCustomTextSnapshot({
    id: 'c2',
    view: 'collection',
    text: 'Шинэ уриа',
    x: 24,
    y: 300,
    font: 'script',
    fontSize: 28,
  });
  assert.deepEqual(customDeleted, {
    kind: 'custom',
    block: {
      id: 'c2',
      view: 'collection',
      text: 'Шинэ уриа',
      x: 24,
      y: 300,
      font: 'script',
      fontSize: 28,
    },
  });
});

test('computeDropCountdown, isDropBannerActive, and datetime-local helpers calculate remaining and expired states accurately', () => {
  assert.equal(isDropBannerActive({ dropBannerEnabled: 'true' }), true);
  assert.equal(isDropBannerActive({ dropBannerEnabled: 'false' }), false);
  assert.equal(isDropBannerActive({ dropBannerEnabled: '' }), false);

  const now = Date.UTC(2026, 11, 14, 12, 0, 0);
  // 2 days, 3 hours, 4 minutes, 5 seconds in the future
  const targetIso = new Date(
    now + ((2 * 86400 + 3 * 3600 + 4 * 60 + 5) * 1000)
  ).toISOString();

  const active = computeDropCountdown(targetIso, now);
  assert.equal(active.valid, true);
  assert.equal(active.expired, false);
  assert.equal(active.days, 2);
  assert.equal(active.hours, 3);
  assert.equal(active.minutes, 4);
  assert.equal(active.seconds, 5);

  const expired = computeDropCountdown(targetIso, Date.parse(targetIso) + 5000);
  assert.equal(expired.valid, true);
  assert.equal(expired.expired, true);
  assert.equal(expired.totalMs, 0);

  const empty = computeDropCountdown('', now);
  assert.equal(empty.valid, false);
  assert.equal(empty.expired, false);

  const invalid = computeDropCountdown('not-a-date', now);
  assert.equal(invalid.valid, false);

  const localStr = isoToDatetimeLocalInput(targetIso);
  assert.match(localStr, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
  const roundTrippedIso = datetimeLocalInputToIso(localStr);
  assert.ok(Number.isFinite(Date.parse(roundTrippedIso)));
  assert.equal(datetimeLocalInputToIso(''), '');
});

test('cross-device order lookup helpers normalize inputs, build zero-PII summaries, and derive deterministic IDs', async () => {
  assert.equal(normalizeOrderLookupNumber(' zyv-261214-ab12 '), 'ZYV-261214-AB12');
  assert.equal(normalizeLookupPhoneDigits('9911-2233'), '99112233');
  assert.equal(normalizeLookupPhoneDigits('+976 9911 2233'), '99112233');

  const id1 = await buildOrderLookupId('ZYV-261214-AB12', '99112233');
  const id2 = await buildOrderLookupId(' zyv-261214-ab12 ', '+976 9911-2233');
  const idDiffPhone = await buildOrderLookupId('ZYV-261214-AB12', '88112233');
  const idDiffOrder = await buildOrderLookupId('ZYV-261214-ZZZZ', '99112233');

  assert.match(id1, /^trk_[a-f0-9]{16,32}$/);
  assert.equal(id1, id2);
  assert.notEqual(id1, idDiffPhone);
  assert.notEqual(id1, idDiffOrder);

  // Rejects short/incomplete credentials
  assert.equal(await buildOrderLookupId('ZYV', '99112233'), '');
  assert.equal(await buildOrderLookupId('ZYV-261214-AB12', '9911223'), '');

  const summary = buildOrderItemsSummary([
    { name: 'Fearless Chrome Spike Shell Jacket', size: 'L', quantity: 2 },
    { name: 'Boxy Hoodie', size: 'M', quantity: 1 },
  ]);
  assert.deepEqual(summary, [
    '2x Fearless Chrome Spike Shell Jacket (L)',
    '1x Boxy Hoodie (M)',
  ]);
  assert.deepEqual(buildOrderItemsSummary([]), ['1x Zyvesque Захиалга']);
});

test('scheduled drop auto-unlock hides future products until releaseAt passes and computes next unlock timestamp', () => {
  const now = Date.UTC(2026, 11, 20, 12, 0, 0);
  const future1 = new Date(now + 3600 * 1000).toISOString();
  const future2 = new Date(now + 7200 * 1000).toISOString();
  const past = new Date(now - 60 * 1000).toISOString();

  const liveItem: Product = {
    id: 'p-live',
    name: 'Live Hoodie',
    sku: 'ZYV-HOD-LIVE',
    category: 'Hoodies',
    price: 240000,
    description: 'Live hoodie',
    fabricSpec: '500 GSM',
    motifType: 'chain',
    garmentType: 'hoodie',
    sizes: ['M', 'L'],
    stock: 10,
    active: true,
    releaseAt: past,
  };
  const dropItemSoon: Product = {
    ...liveItem,
    id: 'p-drop-1',
    name: 'Drop Jacket Soon',
    sku: 'ZYV-JKT-DROP1',
    featured: true,
    releaseAt: future1,
  };
  const dropItemLater: Product = {
    ...liveItem,
    id: 'p-drop-2',
    name: 'Drop Tee Later',
    sku: 'ZYV-TEE-DROP2',
    releaseAt: future2,
  };

  assert.equal(isProductScheduled(liveItem, now), false);
  assert.equal(isProductReleased(liveItem, now), true);
  assert.equal(isProductScheduled(dropItemSoon, now), true);
  assert.equal(isProductReleased(dropItemSoon, now), false);

  assert.equal(getNextProductReleaseMs([liveItem, dropItemLater, dropItemSoon], now), Date.parse(future1));

  // Before releaseAt: only liveItem is visible on storefront
  const beforeFilter = filterProducts([liveItem, dropItemSoon, dropItemLater], {
    category: 'All',
    query: '',
    nowMs: now,
  });
  assert.deepEqual(beforeFilter.map((p) => p.id), ['p-live']);

  const beforeFeatured = getFeaturedProducts([liveItem, dropItemSoon], 3, now);
  assert.deepEqual(beforeFeatured.map((p) => p.id), ['p-live']);

  // Admin can still view scheduled products with includeScheduled: true
  const adminList = filterProducts([liveItem, dropItemSoon], {
    category: 'All',
    query: '',
    includeScheduled: true,
    nowMs: now,
  });
  assert.equal(adminList.length, 2);

  // After future1 passes: dropItemSoon unlocks automatically
  const after1 = Date.parse(future1) + 1000;
  const unlockedFilter = filterProducts([liveItem, dropItemSoon, dropItemLater], {
    category: 'All',
    query: '',
    nowMs: after1,
  });
  assert.deepEqual(unlockedFilter.map((p) => p.id), ['p-live', 'p-drop-1']);
  const unlockedFeatured = getFeaturedProducts([liveItem, dropItemSoon], 3, after1);
  assert.equal(unlockedFeatured[0].id, 'p-drop-1');
});

test('reconcileCartWithCatalog drops inactive/scheduled/sold-out items, clamps quantities, and syncs latest prices', () => {
  const now = Date.UTC(2026, 11, 20, 12, 0, 0);
  const catalog: Product[] = [
    {
      id: 'p1',
      name: 'Updated Hoodie',
      sku: 'ZYV-HOD-1',
      category: 'Hoodies',
      price: 280000,
      description: 'Heavy',
      fabricSpec: '500 GSM',
      motifType: 'chain',
      garmentType: 'hoodie',
      sizes: ['M', 'L'],
      stock: 2,
      sizeStock: { M: 2, L: 0 },
      active: true,
    },
    {
      id: 'p2',
      name: 'Scheduled Drop',
      sku: 'ZYV-JKT-2',
      category: 'Outerwear',
      price: 450000,
      description: 'Future drop',
      fabricSpec: '3L Shell',
      motifType: 'spike',
      garmentType: 'jacket',
      sizes: ['L'],
      stock: 5,
      sizeStock: { L: 5 },
      releaseAt: new Date(now + 60_000).toISOString(),
      active: true,
    },
  ];

  const staleCart: CartItem[] = [
    {
      productId: 'p1',
      sku: 'OLD-SKU',
      name: 'Old Hoodie Name',
      category: 'Hoodies',
      garmentType: 'hoodie',
      motifType: 'chain',
      size: 'M',
      unitPrice: 200000,
      quantity: 5, // exceeds live stock of 2
    },
    {
      productId: 'p1',
      sku: 'ZYV-HOD-1',
      name: 'Old Hoodie Name',
      category: 'Hoodies',
      garmentType: 'hoodie',
      motifType: 'chain',
      size: 'L', // 0 stock
      unitPrice: 200000,
      quantity: 1,
    },
    {
      productId: 'p2',
      sku: 'ZYV-JKT-2',
      name: 'Scheduled Drop',
      category: 'Outerwear',
      garmentType: 'jacket',
      motifType: 'spike',
      size: 'L',
      unitPrice: 450000,
      quantity: 1,
    },
    {
      productId: 'p-deleted',
      sku: 'GONE',
      name: 'Deleted Item',
      category: 'Tees',
      garmentType: 'tee',
      motifType: 'fluid',
      size: 'M',
      unitPrice: 90000,
      quantity: 1,
    },
  ];

  const reconciled = reconcileCartWithCatalog(staleCart, catalog, now);
  assert.equal(reconciled.length, 1);
  assert.equal(reconciled[0].productId, 'p1');
  assert.equal(reconciled[0].name, 'Updated Hoodie');
  assert.equal(reconciled[0].unitPrice, 280000);
  assert.equal(reconciled[0].quantity, 2);
});

test('sortProductsByOption orders products by price, createdAt timestamps, and displayOrder fallback', () => {
  const base = {
    description: 'Heavyweight piece',
    fabricSpec: '520 GSM',
    motifType: 'spike' as const,
    garmentType: 'hoodie' as const,
    sizes: ['M', 'L'],
    stock: 10,
    active: true,
    category: 'Hoodies',
  };

  const items = [
    { ...base, id: 'p-a', sku: 'SKU-A', name: 'Alpha', price: 180000, displayOrder: 2, createdAt: 2000 },
    { ...base, id: 'p-b', sku: 'SKU-B', name: 'Beta', price: 95000, displayOrder: 0, createdAt: { toMillis: () => 3000 } },
    { ...base, id: 'p-c', sku: 'SKU-C', name: 'Gamma', price: 240000, displayOrder: 1, createdAt: { seconds: 1 } },
  ];

  assert.deepEqual(
    sortProductsByOption(items, 'featured').map((p) => p.id),
    ['p-b', 'p-c', 'p-a']
  );
  assert.deepEqual(
    sortProductsByOption(items, 'price_desc').map((p) => p.id),
    ['p-c', 'p-a', 'p-b']
  );
  assert.deepEqual(
    sortProductsByOption(items, 'price_asc').map((p) => p.id),
    ['p-b', 'p-a', 'p-c']
  );
  assert.deepEqual(
    sortProductsByOption(items, 'newest').map((p) => p.id),
    ['p-b', 'p-a', 'p-c']
  );
  assert.deepEqual(
    sortProductsByOption(items, 'oldest').map((p) => p.id),
    ['p-c', 'p-a', 'p-b']
  );

  // Fallback to displayOrder when createdAt is missing
  const noDates = [
    { ...base, id: 'd-0', sku: 'SKU-0', name: 'Zero', price: 100000, displayOrder: 0 },
    { ...base, id: 'd-2', sku: 'SKU-2', name: 'Two', price: 100000, displayOrder: 2 },
    { ...base, id: 'd-1', sku: 'SKU-1', name: 'One', price: 100000, displayOrder: 1 },
  ];
  assert.deepEqual(
    sortProductsByOption(noDates, 'newest').map((p) => p.id),
    ['d-2', 'd-1', 'd-0']
  );
  assert.deepEqual(
    sortProductsByOption(noDates, 'oldest').map((p) => p.id),
    ['d-0', 'd-1', 'd-2']
  );
});

test('computeUnitProfit computes profit, loss, zero price, and missing cost accurately', () => {
  assert.deepEqual(computeUnitProfit(290000, 150000), {
    sellingPrice: 290000,
    costPrice: 150000,
    unitProfit: 140000,
    marginPct: 48.3,
  });
  assert.deepEqual(computeUnitProfit(100000, 130000), {
    sellingPrice: 100000,
    costPrice: 130000,
    unitProfit: -30000,
    marginPct: -30,
  });
  assert.deepEqual(computeUnitProfit(200000, undefined), {
    sellingPrice: 200000,
    costPrice: null,
    unitProfit: null,
    marginPct: null,
  });
  assert.deepEqual(computeUnitProfit(0, 0), {
    sellingPrice: 0,
    costPrice: 0,
    unitProfit: 0,
    marginPct: 0,
  });
});

test('computeProfitMetrics handles discounts, missing costs, cancelled exclusion, verifiedOnly, and stock profit', () => {
  const baseProd = {
    description: 'Heavy piece',
    fabricSpec: '500 GSM',
    motifType: 'spike' as const,
    garmentType: 'hoodie' as const,
    sizes: ['M', 'L'],
    active: true,
  };
  const products: Product[] = [
    { ...baseProd, id: 'p-1', sku: 'ZYV-H1', name: 'Hoodie One', category: 'Hoodies', price: 200000, stock: 10 },
    { ...baseProd, id: 'p-2', sku: 'ZYV-T1', name: 'Tee One', category: 'Tees', price: 100000, stock: 5 },
    { ...baseProd, id: 'p-3', sku: 'ZYV-C1', name: 'Cap Unpriced', category: 'Accessories', price: 50000, stock: 4 },
  ];
  const costs = {
    'p-1': 110000,
    'p-2': 60000,
  };
  const now = Date.now();
  const orders: Order[] = [
    {
      id: 'o-1',
      orderNumber: 'ZYV-1001',
      userId: 'u1',
      customerName: 'A',
      customerEmail: 'a@example.com',
      customerPhone: '99112233',
      shippingAddress: 'UB',
      city: 'UB',
      postalCode: '',
      items: [
        { productId: 'p-1', sku: 'ZYV-H1', name: 'Hoodie One', category: 'Hoodies', size: 'L', unitPrice: 200000, quantity: 2 },
        { productId: 'p-2', sku: 'ZYV-T1', name: 'Tee One', category: 'Tees', size: 'M', unitPrice: 100000, quantity: 1 },
      ],
      itemsCount: 3,
      subtotal: 500000,
      discountAmount: 50000, // 10% proportional discount
      shippingFee: 10000,
      total: 460000,
      paymentMethod: 'bank_transfer',
      bankTransferRef: 'A 99112233',
      senderBankName: 'Khan',
      senderAccountName: 'A',
      status: 'verified',
      createdAtMs: now,
      updatedAtMs: now,
    },
    {
      id: 'o-2',
      orderNumber: 'ZYV-1002',
      userId: 'u2',
      customerName: 'B',
      customerEmail: 'b@example.com',
      customerPhone: '88112233',
      shippingAddress: 'UB',
      city: 'UB',
      postalCode: '',
      items: [
        { productId: 'p-3', sku: 'ZYV-C1', name: 'Cap Unpriced', category: 'Accessories', size: 'OS', unitPrice: 50000, quantity: 2 },
      ],
      itemsCount: 2,
      subtotal: 100000,
      shippingFee: 0,
      total: 100000,
      paymentMethod: 'bank_transfer',
      bankTransferRef: 'B 88112233',
      senderBankName: 'Golomt',
      senderAccountName: 'B',
      status: 'pending_verification',
      createdAtMs: now,
      updatedAtMs: now,
    },
    {
      id: 'o-3',
      orderNumber: 'ZYV-1003',
      userId: 'u3',
      customerName: 'C',
      customerEmail: 'c@example.com',
      customerPhone: '77112233',
      shippingAddress: 'UB',
      city: 'UB',
      postalCode: '',
      items: [
        { productId: 'p-1', sku: 'ZYV-H1', name: 'Hoodie One', category: 'Hoodies', size: 'M', unitPrice: 200000, quantity: 5 },
      ],
      itemsCount: 5,
      subtotal: 1000000,
      shippingFee: 0,
      total: 1000000,
      paymentMethod: 'bank_transfer',
      bankTransferRef: 'C 77112233',
      senderBankName: 'TDB',
      senderAccountName: 'C',
      status: 'cancelled',
      createdAtMs: now,
      updatedAtMs: now,
    },
  ];

  const all = computeProfitMetrics(orders, products, costs);
  assert.equal(all.totalOrders, 2); // cancelled excluded
  assert.equal(all.netRevenue, 550000); // (500k - 50k) + 100k, shipping excluded
  assert.equal(all.trackedRevenue, 450000); // o-1 discounted subtotal
  assert.equal(all.untrackedRevenue, 100000); // o-2 missing cost
  assert.equal(all.totalCost, 280000); // 2*110k + 1*60k
  assert.equal(all.grossProfit, 170000); // 450k - 280k
  assert.equal(all.marginPct, 37.8);
  assert.equal(all.missingCostUnits, 2);
  assert.equal(all.missingCostProductCount, 1);
  assert.equal(all.inventorySellingValue, 2700000); // 10*200k + 5*100k + 4*50k
  assert.equal(all.inventoryCostValue, 1400000); // 10*110k + 5*60k
  assert.equal(all.inventoryPotentialProfit, 1100000); // 10*90k + 5*40k
  assert.equal(all.inventoryTrackedProducts, 2);

  const verifiedOnly = computeProfitMetrics(orders, products, costs, { verifiedOnly: true });
  assert.equal(verifiedOnly.totalOrders, 1);
  assert.equal(verifiedOnly.netRevenue, 450000);
  assert.equal(verifiedOnly.untrackedRevenue, 0);
  assert.equal(verifiedOnly.grossProfit, 170000);
});

test('package deal bundles sanitize, evaluate stock/savings, allocate exact prices, group cart items, and reconcile cleanly', () => {
  const hoodie: Product = {
    id: 'p-hoodie',
    sku: 'ZYV-H1',
    name: 'Heavy Hoodie',
    category: 'Hoodies',
    price: 250000,
    description: 'Warm',
    fabricSpec: '520 GSM',
    motifType: 'spike',
    garmentType: 'hoodie',
    sizes: ['M', 'L'],
    stock: 4,
    sizeStock: { M: 2, L: 2 },
    active: true,
  };
  const tee: Product = {
    id: 'p-tee',
    sku: 'ZYV-T1',
    name: 'Boxy Tee',
    category: 'Tees',
    price: 100000,
    description: 'Light',
    fabricSpec: '280 GSM',
    motifType: 'fluid',
    garmentType: 'tee',
    sizes: ['M', 'L'],
    stock: 0,
    sizeStock: { M: 0, L: 0 },
    unlimitedStock: true,
    active: true,
  };

  const generatedId = generateBundleId('Winter Set', ['winter-set']);
  assert.ok(generatedId.length > 0 && generatedId !== 'winter-set');

  const sanitized = sanitizeBundles([
    {
      id: 'winter-pack',
      name: '  Winter Pack  ',
      bundlePrice: 400000,
      items: [
        { productId: 'p-hoodie', quantity: 1 },
        { productId: 'p-tee', quantity: 2 },
        { productId: 'p-tee', quantity: 1 }, // duplicate merges up to 3
      ],
      active: true,
      featured: true,
    },
    {
      id: 'bad-empty',
      name: 'Empty',
      bundlePrice: 10000,
      items: [],
      active: true,
    },
  ]);
  assert.equal(sanitized.length, 1);
  assert.equal(sanitized[0].name, 'Winter Pack');
  assert.deepEqual(sanitized[0].items, [
    { productId: 'p-hoodie', quantity: 1 },
    { productId: 'p-tee', quantity: 3 },
  ]);

  const bundle: ProductBundle = sanitized[0];
  const evaluation = evaluateBundle(bundle, [hoodie, tee]);
  assert.equal(evaluation.available, true);
  assert.equal(evaluation.regularPrice, 550000); // 250k + 3*100k
  assert.equal(evaluation.savingsAmount, 150000);
  assert.equal(evaluation.savingsPct, 27);

  // Price allocation sums cleanly to bundlePrice
  const allocated = allocateBundleLinePrices(
    [
      { regularPrice: hoodie.price, quantity: 1 },
      { regularPrice: tee.price, quantity: 3 },
    ],
    400000
  );
  const sumAllocated = allocated[0] * 1 + allocated[1] * 3;
  assert.ok(Math.abs(sumAllocated - 400000) < 0.05);

  const bundleCartItems = buildBundleCartItems(
    bundle,
    [
      { product: hoodie, size: 'L', quantity: 1 },
      { product: tee, size: 'M', quantity: 3 },
    ],
    'bnd_test_1'
  );
  const summary = calculateOrderSummary(bundleCartItems, {
    freeShippingThreshold: 500000,
    flatShippingFee: 10000,
  });
  assert.ok(Math.abs(summary.subtotal - 400000) < 0.05);

  const grouped = groupCartForDisplay([
    ...bundleCartItems,
    {
      productId: hoodie.id,
      sku: hoodie.sku,
      name: hoodie.name,
      category: hoodie.category,
      garmentType: hoodie.garmentType,
      motifType: hoodie.motifType,
      size: 'M',
      unitPrice: hoodie.price,
      quantity: 1,
    },
  ]);
  assert.equal(grouped.length, 2);
  assert.equal(grouped[0].kind, 'bundle');
  assert.equal(grouped[1].kind, 'single');
  if (grouped[0].kind === 'bundle') {
    assert.equal(grouped[0].regularTotal, 550000);
    assert.equal(grouped[0].savingsAmount, 150000);
  }

  // Reconcile preserves valid bundle including unlimitedStock item
  const kept = reconcileCartWithCatalog(bundleCartItems, [hoodie, tee], Date.now(), [bundle]);
  assert.equal(kept.length, 2);
  assert.equal(kept[1].quantity, 3);

  // Reconcile drops bundle if deactivated
  const dropped = reconcileCartWithCatalog(
    bundleCartItems,
    [hoodie, tee],
    Date.now(),
    [{ ...bundle, active: false }]
  );
  assert.equal(dropped.length, 0);

  // Evaluate flags insufficient stock when hoodie only has 1 left and bundle requires 3
  const lowHoodie: Product = { ...hoodie, stock: 1, sizeStock: { M: 1, L: 0 } };
  const bigBundle: ProductBundle = {
    ...bundle,
    items: [{ productId: 'p-hoodie', quantity: 2 }],
  };
  assert.equal(evaluateBundle(bigBundle, [lowHoodie, tee]).available, false);
});

test('collection helpers generate unique IDs, sanitize records, and group products by active collection order', () => {
  const id1 = generateCollectionId('Midnight Collection', []);
  assert.equal(id1, 'col-midnight-collection');
  const id2 = generateCollectionId('Midnight Collection', [id1]);
  assert.equal(id2, 'col-midnight-collection-2');
  const cyrillicId = generateCollectionId('Өвлийн Цуврал', []);
  assert.ok(cyrillicId.startsWith('col-'));

  const sanitized = sanitizeCollections([
    { id: 'col-a', name: '  Drop 01  ', kicker: ' 2026 ', subtitle: ' First drop ', active: true },
    { id: 'col-a', name: 'Duplicate ID', active: true },
    { id: 'col-hidden', name: 'Archived Drop', active: false },
    { id: 'x', name: 'Too Short ID', active: true },
    { id: 'col-b', name: 'A', active: true },
    { id: 'col-c', name: 'Core Essentials', active: true },
    null,
  ]);
  assert.equal(sanitized.length, 3);
  assert.deepEqual(sanitized[0], {
    id: 'col-a',
    name: 'Drop 01',
    kicker: '2026',
    subtitle: 'First drop',
    active: true,
  });
  assert.equal(sanitized[1].id, 'col-hidden');
  assert.equal(sanitized[1].active, false);
  assert.equal(sanitized[2].id, 'col-c');

  const makeProduct = (id: string, collectionId?: string): Product => ({
    id,
    name: `Item ${id}`,
    sku: `ZYV-${id.toUpperCase()}`,
    category: 'Hoodies',
    price: 200000,
    description: 'Heavyweight piece',
    fabricSpec: '500 GSM',
    motifType: 'fluid',
    garmentType: 'hoodie',
    sizes: ['M', 'L'],
    stock: 10,
    collectionId,
    active: true,
  });

  const p1 = makeProduct('p1', 'col-c');
  const p2 = makeProduct('p2', 'col-a');
  const p3 = makeProduct('p3', 'col-hidden');
  const p4 = makeProduct('p4');

  const groups = groupProductsByCollection([p1, p2, p3, p4], sanitized);
  assert.equal(groups.length, 3);
  assert.equal(groups[0].collection?.id, 'col-a');
  assert.deepEqual(groups[0].products.map((p) => p.id), ['p2']);
  assert.equal(groups[1].collection?.id, 'col-c');
  assert.deepEqual(groups[1].products.map((p) => p.id), ['p1']);
  assert.equal(groups[2].collection, null);
  assert.deepEqual(groups[2].products.map((p) => p.id), ['p3', 'p4']);

  // Empty active collections returns single ungrouped bucket
  const ungrouped = groupProductsByCollection([p1, p4], [{ id: 'col-hidden', name: 'Hidden', active: false }]);
  assert.equal(ungrouped.length, 1);
  assert.equal(ungrouped[0].collection, null);
  assert.deepEqual(ungrouped[0].products.map((p) => p.id), ['p1', 'p4']);

  // Single active collection (Midnight Collection default) absorbs unassigned products
  const defaults = resolveStoreCollections(undefined);
  assert.equal(defaults.length, 1);
  assert.equal(defaults[0].name, 'Midnight Collection');
  const singleGroups = groupProductsByCollection([p1, p4], defaults);
  assert.equal(singleGroups.length, 1);
  assert.equal(singleGroups[0].collection?.name, 'Midnight Collection');
  assert.deepEqual(singleGroups[0].products.map((p) => p.id), ['p1', 'p4']);
});

