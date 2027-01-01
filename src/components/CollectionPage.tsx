import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  LayoutGrid,
  List,
  RotateCcw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type {
  Product,
  ProductCardDisplay,
  ProductCategory,
  ProductSortOption,
  SiteContent,
  StoreCategory,
  StoreCollection,
} from '../types/store';
import {
  DEFAULT_PRODUCT_CARD_DISPLAY,
  computeDropCountdown,
  formatCurrency,
  getCategoryLabel,
  getSizeStock,
  groupProductsByCollection,
  hasVisibleText,
  isProductOutOfStock,
  resolveStoreCollections,
} from '../utils/storeLogic';
import { CollectionArchiveIndex, CollectionGalleryGrid } from './collection/CollectionViews';
import { EditableText, useVisualEditor } from './VisualTextEditor';

interface CollectionPageProps {
  products: Product[];
  catalogProducts?: Product[];
  totalCatalogCount: number;
  categories: StoreCategory[];
  collections?: StoreCollection[];
  siteContent: SiteContent;
  cardDisplay?: ProductCardDisplay;
  selectedCategory: 'All' | ProductCategory;
  onSelectCategory: (cat: 'All' | ProductCategory) => void;
  selectedCollectionId?: 'All' | string;
  onSelectCollection?: (collectionId: 'All' | string) => void;
  sortBy: ProductSortOption;
  onSortChange: (sort: ProductSortOption) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onInspectProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  onAddToBag?: (product: Product, size: string) => void;
  onBackHome: () => void;
}

type AvailabilityFilter = 'all' | 'in_stock' | 'out_of_stock';
type ViewMode = 'grid' | 'index';
type PricePreset = 'all' | 'under_150' | '150_300' | 'over_300' | 'custom';

const SORT_OPTIONS: { value: ProductSortOption; shortLabel: string; label: string }[] = [
  { value: 'featured', shortLabel: 'Анхдагч', label: 'Анхдагч дараалал' },
  { value: 'newest', shortLabel: 'Шинэ', label: 'Шинээр нэмэгдсэн' },
  { value: 'oldest', shortLabel: 'Хуучин', label: 'Хуучнаас шинэ' },
  { value: 'price_asc', shortLabel: 'Үнэ ↑', label: 'Үнэ: Багаас их' },
  { value: 'price_desc', shortLabel: 'Үнэ ↓', label: 'Үнэ: Ихээс бага' },
];

const SIZE_ORDER = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '2XL', '3XL', '28', '30', '32', '34', '36', 'OS'];

const AVAILABILITY_OPTIONS: { value: AvailabilityFilter; label: string }[] = [
  { value: 'all', label: 'Бүгд' },
  { value: 'in_stock', label: 'Бэлэн' },
  { value: 'out_of_stock', label: 'Дууссан' },
];

const PRICE_PRESETS: { value: Exclude<PricePreset, 'custom'>; label: string }[] = [
  { value: 'all', label: 'Бүгд' },
  { value: 'under_150', label: '150k доош' },
  { value: '150_300', label: '150k – 300k' },
  { value: 'over_300', label: '300k дээш' },
];

function sortCanonicalSizes(sizes: string[]): string[] {
  return [...sizes].sort((a, b) => {
    const idxA = SIZE_ORDER.indexOf(a.toUpperCase());
    const idxB = SIZE_ORDER.indexOf(b.toUpperCase());
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    return a.localeCompare(b);
  });
}

function isSizeAvailable(product: Product, size: string): boolean {
  if (product.unlimitedStock) return true;
  return getSizeStock(product, size) > 0;
}

export const CollectionPage: React.FC<CollectionPageProps> = ({
  products,
  catalogProducts,
  totalCatalogCount,
  categories,
  collections = [],
  siteContent,
  cardDisplay = DEFAULT_PRODUCT_CARD_DISPLAY,
  selectedCategory,
  onSelectCategory,
  selectedCollectionId: controlledCollectionId,
  onSelectCollection,
  sortBy,
  onSortChange,
  searchQuery,
  onSearchChange,
  onInspectProduct,
  onQuickAdd,
  onAddToBag,
  onBackHome,
}) => {
  const { isEditMode, selectField } = useVisualEditor();
  const baseCatalog = catalogProducts ?? products;

  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [internalCollectionId, setInternalCollectionId] = useState<'All' | string>('All');
  const selectedCollectionId = controlledCollectionId ?? internalCollectionId;
  const setSelectedCollectionId = (next: 'All' | string) => {
    if (onSelectCollection) onSelectCollection(next);
    else setInternalCollectionId(next);
  };
  const [availability, setAvailability] = useState<AvailabilityFilter>('all');
  const [selectedSizes, setSelectedSizes] = useState<string[]>([]);
  const [pricePreset, setPricePreset] = useState<PricePreset>('all');
  const [customMaxPrice, setCustomMaxPrice] = useState<number | null>(null);
  const [isTrayOpen, setIsTrayOpen] = useState(false);
  const [isMobileSheetOpen, setIsMobileSheetOpen] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Clear any legacy search query since the catalog search bar has been removed
  useEffect(() => {
    if (searchQuery) onSearchChange('');
  }, [searchQuery, onSearchChange]);

  const resolvedCollections = useMemo(
    () => resolveStoreCollections({ collections }),
    [collections]
  );

  const activeCollections = useMemo(
    () => resolvedCollections.filter((c) => c.active),
    [resolvedCollections]
  );

  // If the selected collection is removed or deactivated in admin, reset gracefully to All
  useEffect(() => {
    if (
      selectedCollectionId !== 'All' &&
      !activeCollections.some((c) => c.id === selectedCollectionId)
    ) {
      if (onSelectCollection) onSelectCollection('All');
      else setInternalCollectionId('All');
    }
  }, [activeCollections, selectedCollectionId, onSelectCollection]);

  const collectionCounts = useMemo(() => {
    const map: Record<string, number> = { All: baseCatalog.length };
    if (activeCollections.length === 1) {
      map[activeCollections[0].id] = baseCatalog.length;
      return map;
    }
    for (const p of baseCatalog) {
      const cid = p.collectionId?.trim();
      if (cid) map[cid] = (map[cid] ?? 0) + 1;
    }
    return map;
  }, [baseCatalog, activeCollections]);

  // Price bounds derived from full catalog
  const priceBounds = useMemo(() => {
    if (baseCatalog.length === 0) return { min: 0, max: 500000, step: 10000 };
    let min = Infinity;
    let max = 0;
    for (const p of baseCatalog) {
      if (p.price < min) min = p.price;
      if (p.price > max) max = p.price;
    }
    const roundedMax = Math.max(50000, Math.ceil(max / 10000) * 10000);
    const roundedMin = Math.max(0, Math.floor(min / 10000) * 10000);
    return { min: roundedMin, max: roundedMax, step: 10000 };
  }, [baseCatalog]);

  // Real category counts across ALL collections
  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = { All: baseCatalog.length };
    for (const p of baseCatalog) {
      map[p.category] = (map[p.category] ?? 0) + 1;
    }
    return map;
  }, [baseCatalog]);

  // Live available sizes across full catalog + count of in-stock items per size
  const sizeFacets = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of baseCatalog) {
      const sizes = p.sizes.length > 0 ? p.sizes : [];
      for (const s of sizes) {
        const clean = s.trim();
        if (!clean) continue;
        if (!counts.has(clean)) counts.set(clean, 0);
        if (isSizeAvailable(p, clean)) {
          counts.set(clean, (counts.get(clean) ?? 0) + 1);
        }
      }
    }
    return sortCanonicalSizes(Array.from(counts.keys())).map((size) => ({
      size,
      availableCount: counts.get(size) ?? 0,
    }));
  }, [baseCatalog]);

  const effectiveMaxPrice = customMaxPrice ?? priceBounds.max;

  // Apply secondary unique filters (collection, availability, sizes, price range) on top of parent-filtered products
  const refinedProducts = useMemo(() => {
    return products.filter((product) => {
      if (selectedCollectionId !== 'All' && activeCollections.length > 1) {
        if ((product.collectionId?.trim() || '') !== selectedCollectionId) return false;
      }

      const out = isProductOutOfStock(product);
      if (availability === 'in_stock' && out) return false;
      if (availability === 'out_of_stock' && !out) return false;

      if (selectedSizes.length > 0) {
        const matchesSize = selectedSizes.some((sz) => {
          const hasSize = product.sizes.some((ps) => ps.toUpperCase() === sz.toUpperCase());
          if (!hasSize) return false;
          if (availability === 'out_of_stock') return true;
          return isSizeAvailable(product, sz);
        });
        if (!matchesSize) return false;
      }

      if (pricePreset === 'under_150' && product.price >= 150000) return false;
      if (pricePreset === '150_300' && (product.price < 150000 || product.price > 300000)) return false;
      if (pricePreset === 'over_300' && product.price <= 300000) return false;
      if (pricePreset === 'custom' && customMaxPrice !== null && product.price > customMaxPrice) {
        return false;
      }
      return true;
    });
  }, [products, selectedCollectionId, activeCollections.length, availability, selectedSizes, pricePreset, customMaxPrice]);

  const collectionGroups = useMemo(
    () => groupProductsByCollection(refinedProducts, activeCollections),
    [refinedProducts, activeCollections]
  );

  const focusedCollection = useMemo(
    () =>
      selectedCollectionId === 'All'
        ? null
        : activeCollections.find((c) => c.id === selectedCollectionId) ?? null,
    [activeCollections, selectedCollectionId]
  );

  const availableNowCount = useMemo(
    () => refinedProducts.filter((p) => !isProductOutOfStock(p)).length,
    [refinedProducts]
  );

  // Restock countdown ticker only when needed
  const hasActiveRestockCountdown = useMemo(
    () =>
      refinedProducts.some((p) => {
        if (!isProductOutOfStock(p) || !p.restockAt) return false;
        const cd = computeDropCountdown(p.restockAt, nowMs);
        return cd.valid && !cd.expired;
      }),
    [refinedProducts, nowMs]
  );

  useEffect(() => {
    if (!hasActiveRestockCountdown) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [hasActiveRestockCountdown]);

  // Close mobile bottom sheet on Escape & lock background scroll while open
  useEffect(() => {
    if (!isMobileSheetOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMobileSheetOpen(false);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isMobileSheetOpen]);

  const toggleSizeFilter = (size: string) => {
    setSelectedSizes((prev) =>
      prev.includes(size) ? prev.filter((s) => s !== size) : [...prev, size]
    );
  };

  const selectPricePreset = (preset: Exclude<PricePreset, 'custom'>) => {
    setPricePreset(preset);
    if (preset === 'all') setCustomMaxPrice(null);
  };

  const handleSliderChange = (value: number) => {
    setCustomMaxPrice(value);
    setPricePreset(value >= priceBounds.max ? 'all' : 'custom');
  };

  const resetAllFilters = () => {
    onSelectCategory('All');
    setSelectedCollectionId('All');
    onSortChange('featured');
    onSearchChange('');
    setAvailability('all');
    setSelectedSizes([]);
    setPricePreset('all');
    setCustomMaxPrice(null);
  };

  const resetSecondaryFilters = () => {
    setAvailability('all');
    setSelectedSizes([]);
    setPricePreset('all');
    setCustomMaxPrice(null);
  };

  const secondaryFilterCount =
    (selectedCategory !== 'All' ? 1 : 0) +
    (availability !== 'all' ? 1 : 0) +
    selectedSizes.length +
    (pricePreset !== 'all' ? 1 : 0);

  const hasAnyFilter =
    selectedCategory !== 'All' ||
    selectedCollectionId !== 'All' ||
    sortBy !== 'featured' ||
    secondaryFilterCount > 0;

  const mobileSheetBadgeCount =
    secondaryFilterCount +
    (sortBy !== 'featured' ? 1 : 0) +
    (selectedCollectionId !== 'All' ? 1 : 0);

  const isLegacyMidnightTitle =
    siteContent.collectionTitle === 'Midnight' && siteContent.collectionScript === 'Collection';
  const isLegacyMidnightKicker =
    siteContent.collectionKicker === 'БҮРЭН КАТАЛОГ · MIDNIGHT COLLECTION';
  const isLegacyMidnightSubtitle =
    siteContent.collectionSubtitle ===
    '“Born from the silence of midnight, crafted for those who move when the city sleeps.”';

  const hasBackHome = hasVisibleText(siteContent.collectionBackHomeLabel);
  const hasKicker = isLegacyMidnightKicker || hasVisibleText(siteContent.collectionKicker);
  const hasTitle =
    isLegacyMidnightTitle ||
    hasVisibleText(siteContent.collectionTitle) ||
    hasVisibleText(siteContent.collectionScript);
  const hasAllCategoryTab = hasVisibleText(siteContent.collectionAllCategoryLabel);

  const handleDirectAdd = (product: Product, size: string) => {
    if (onAddToBag) {
      onAddToBag(product, size);
    } else {
      onQuickAdd(product);
    }
  };

  const activeCategoryLabel =
    selectedCategory === 'All'
      ? siteContent.collectionAllCategoryLabel || 'Бүгд'
      : getCategoryLabel(selectedCategory, siteContent, categories);

  const activePriceLabel =
    pricePreset === 'under_150'
      ? '150,000₮ доош'
      : pricePreset === '150_300'
        ? '150,000₮ – 300,000₮'
        : pricePreset === 'over_300'
          ? '300,000₮ дээш'
          : pricePreset === 'custom' && customMaxPrice !== null
            ? `${formatCurrency(customMaxPrice)} хүртэл`
            : null;

  return (
    <section className="mx-auto max-w-[1360px] px-4 pt-5 pb-28 sm:px-6 lg:px-8 lg:pt-10 lg:pb-20">
      {/* Subtle Top Utility Row */}
      {hasBackHome && (
        <div className="mb-4 flex items-center justify-between gap-4 lg:mb-7">
          <button
            type="button"
            onClick={(e) => {
              if (isEditMode) {
                e.preventDefault();
                selectField('collectionBackHomeLabel');
                return;
              }
              onBackHome();
            }}
            className="inline-flex min-h-[36px] items-center gap-2 text-xs font-medium text-[#A4A4C8] transition-colors hover:text-white cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <EditableText field="collectionBackHomeLabel" />
          </button>
        </div>
      )}

      {/* Editorial All Collections Masthead */}
      <header className="flex flex-col gap-5 pb-5 lg:flex-row lg:items-end lg:justify-between lg:gap-10 lg:pb-9">
        <div className="max-w-2xl">
          {hasKicker && (
            <div className="flex items-center gap-3">
              {isLegacyMidnightKicker ? (
                <p className="font-pixel text-[10px] tracking-[0.14em] text-[#A9A0FF] sm:text-[11px]">
                  БҮРЭН КАТАЛОГ · БҮХ ЦУГЛУУЛГА
                </p>
              ) : (
                <EditableText
                  as="p"
                  field="collectionKicker"
                  className="font-pixel text-[10px] tracking-[0.14em] text-[#A9A0FF] sm:text-[11px]"
                />
              )}
              <span className="hidden h-px w-10 bg-[rgba(169,160,255,0.38)] sm:block" aria-hidden="true" />
            </div>
          )}

          {hasTitle && (
            <h1 className="font-display text-balance mt-2 text-[2.35rem] font-semibold leading-[0.98] text-[#F2F0FA] sm:mt-2.5 sm:text-6xl lg:text-[4.25rem]">
              {isLegacyMidnightTitle ? (
                <>
                  All{' '}
                  <span className="font-display italic font-semibold text-[#EFE0F7]">
                    Collections
                  </span>
                </>
              ) : (
                <>
                  <EditableText field="collectionTitle" />{' '}
                  <EditableText
                    field="collectionScript"
                    className="font-display italic font-semibold text-[#EFE0F7]"
                  />
                </>
              )}
            </h1>
          )}

          {isLegacyMidnightSubtitle ? (
            <p className="mt-2.5 max-w-xl text-[13px] leading-relaxed text-[#B6B4D8] sm:mt-3.5 sm:text-[15px]">
              Шинэ болон өмнөх цуглуулгуудын бүх загварыг цуглуулга тус бүрээр нь үзээрэй.
            </p>
          ) : (
            <EditableText
              as="p"
              field="collectionSubtitle"
              className="mt-2.5 max-w-xl text-[13px] leading-relaxed text-[#B6B4D8] sm:mt-3.5 sm:text-[15px]"
            />
          )}
        </div>

        {/* Desktop Live Catalog Ledger (unboxed tabular counters separated by hairlines) */}
        <dl className="hidden shrink-0 items-stretch divide-x divide-[rgba(148,140,255,0.2)] border-t border-[rgba(148,140,255,0.2)] pt-4 lg:flex lg:border-t-0 lg:pt-0">
          <div className="pr-7">
            <dt className="text-[11px] text-[#9B9BC2]">
              {hasVisibleText(siteContent.collectionCountPrefix) ? (
                <EditableText field="collectionCountPrefix" />
              ) : (
                'Нийт'
              )}
            </dt>
            <dd className="font-display tabular-nums mt-0.5 text-3xl font-semibold leading-none text-[#F2F0FA]">
              {String(totalCatalogCount).padStart(2, '0')}
            </dd>
          </div>
          <div className="px-7">
            <dt className="text-[11px] text-[#9B9BC2]">
              {hasVisibleText(siteContent.collectionResultPrefix) ? (
                <EditableText field="collectionResultPrefix" />
              ) : (
                'Илэрц'
              )}
            </dt>
            <dd className="font-display tabular-nums mt-0.5 text-3xl font-semibold leading-none text-[#A9A0FF]">
              {String(refinedProducts.length).padStart(2, '0')}
            </dd>
          </div>
          <div className="pl-7">
            <dt className="text-[11px] text-[#9B9BC2]">Бэлэн</dt>
            <dd className="font-display tabular-nums mt-0.5 text-3xl font-semibold leading-none text-[#EFE0F7]">
              {String(availableNowCount).padStart(2, '0')}
            </dd>
          </div>
        </dl>
      </header>

      {/* ============================================================
          PRIMARY TOP BAR — Clean Collections Navigation (no search bar)
          Mobile: Two airy rows (full-width tabs, then count + controls)
          Desktop: Single hairline command bar (tabs | Filter | View)
         ============================================================ */}
      <div className="border-y border-[rgba(148,140,255,0.2)]">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between lg:gap-6">
          {/* Collection Tabs — Full width on mobile so names NEVER clip into buttons */}
          <div
            role="tablist"
            aria-label="Цуглуулгаар шүүх"
            className="no-scrollbar flex items-center gap-5 overflow-x-auto border-b border-[rgba(148,140,255,0.14)] px-0.5 lg:min-w-0 lg:flex-1 lg:gap-6 lg:border-b-0"
          >
            {hasAllCategoryTab && (
              <button
                type="button"
                role="tab"
                aria-selected={selectedCollectionId === 'All'}
                onClick={() => setSelectedCollectionId('All')}
                className={`group relative inline-flex min-h-[46px] items-center gap-1.5 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8E82FA] lg:min-h-[54px] lg:text-xs ${
                  selectedCollectionId === 'All'
                    ? 'text-[#FFFFFF]'
                    : 'text-[#9B9BC2] hover:text-[#EAE8FF]'
                }`}
              >
                <span>Бүгд</span>
                <sup
                  className={`font-mono-data text-[10px] leading-none ${
                    selectedCollectionId === 'All' ? 'text-[#A9A0FF]' : 'text-[#6F709A]'
                  }`}
                >
                  {collectionCounts.All ?? 0}
                </sup>
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 bottom-0 h-[2px] transition-opacity duration-200 ${
                    selectedCollectionId === 'All'
                      ? 'bg-[#A9A0FF] opacity-100'
                      : 'bg-[#A9A0FF] opacity-0 group-hover:opacity-35'
                  }`}
                />
              </button>
            )}

            {activeCollections.map((col, idx) => {
              const active = selectedCollectionId === col.id;
              const count = collectionCounts[col.id] ?? 0;
              return (
                <button
                  key={col.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedCollectionId(col.id)}
                  className={`group relative inline-flex min-h-[46px] items-center gap-1.5 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8E82FA] lg:min-h-[54px] lg:text-xs ${
                    active ? 'text-[#FFFFFF]' : 'text-[#9B9BC2] hover:text-[#EAE8FF]'
                  }`}
                >
                  {activeCollections.length > 1 && (
                    <span className="font-mono-data text-[10px] text-[#7F80A8]">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                  )}
                  <span>{col.name}</span>
                  <sup
                    className={`font-mono-data text-[10px] leading-none ${
                      active ? 'text-[#A9A0FF]' : 'text-[#6F709A]'
                    }`}
                  >
                    {count}
                  </sup>
                  <span
                    aria-hidden="true"
                    className={`absolute inset-x-0 bottom-0 h-[2px] transition-opacity duration-200 ${
                      active
                        ? 'bg-[#A9A0FF] opacity-100'
                        : 'bg-[#A9A0FF] opacity-0 group-hover:opacity-35'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          {/* Mobile Second Row — Spacious Count + Filter + View Switch */}
          <div className="flex items-center justify-between gap-3 py-2 lg:hidden">
            <span className="font-mono-data text-xs text-[#9B9BC2]">
              {refinedProducts.length} загвар
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsMobileSheetOpen(true)}
                aria-expanded={isMobileSheetOpen}
                className={`inline-flex h-10 items-center gap-2 rounded-md border px-3.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  mobileSheetBadgeCount > 0
                    ? 'border-[#A9A0FF] bg-[rgba(142,130,250,0.22)] text-white'
                    : 'border-[rgba(148,140,255,0.22)] bg-[rgba(10,9,28,0.82)] text-[#E2E0F8]'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-[#A9A0FF]" aria-hidden="true" />
                <span>Шүүлтүүр</span>
                {mobileSheetBadgeCount > 0 && (
                  <span className="font-mono-data text-[11px] font-semibold text-[#A9A0FF]">
                    {mobileSheetBadgeCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setViewMode((m) => (m === 'grid' ? 'index' : 'grid'))}
                aria-label={viewMode === 'grid' ? 'Жагсаалт харах' : 'Зургийн тор харах'}
                className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-[rgba(148,140,255,0.22)] bg-[rgba(10,9,28,0.82)] text-[#E2E0F8] cursor-pointer"
              >
                {viewMode === 'grid' ? (
                  <List className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <LayoutGrid className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {/* Desktop Right Control Cluster */}
          <div className="hidden shrink-0 items-center divide-x divide-[rgba(148,140,255,0.2)] border-l border-[rgba(148,140,255,0.2)] lg:flex">
            <button
              type="button"
              onClick={() => setIsTrayOpen((prev) => !prev)}
              aria-expanded={isTrayOpen}
              className={`inline-flex min-h-[54px] items-center gap-2 px-5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#8E82FA] ${
                isTrayOpen || secondaryFilterCount > 0
                  ? 'bg-[rgba(142,130,250,0.16)] text-[#FFFFFF]'
                  : 'text-[#C8C5EA] hover:bg-[rgba(142,130,250,0.08)] hover:text-white'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#A9A0FF]" aria-hidden="true" />
              <span>Шүүлтүүр</span>
              {secondaryFilterCount > 0 && (
                <span className="font-mono-data text-[11px] font-semibold text-[#A9A0FF]">
                  ({secondaryFilterCount})
                </span>
              )}
            </button>

            <div className="flex items-center gap-1 px-3" role="group" aria-label="Харах горим">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-pressed={viewMode === 'grid'}
                aria-label="Зургийн тор"
                title="Зургийн тор"
                className={`inline-flex h-8 w-8 items-center justify-center rounded transition-colors cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-[#8E82FA] text-[#04030D]'
                    : 'text-[#9B9BC2] hover:bg-white/5 hover:text-white'
                }`}
              >
                <LayoutGrid className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('index')}
                aria-pressed={viewMode === 'index'}
                aria-label="Каталог жагсаалт"
                title="Каталог жагсаалт"
                className={`inline-flex h-8 w-8 items-center justify-center rounded transition-colors cursor-pointer ${
                  viewMode === 'index'
                    ? 'bg-[#8E82FA] text-[#04030D]'
                    : 'text-[#9B9BC2] hover:bg-white/5 hover:text-white'
                }`}
              >
                <List className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* Desktop Expandable 3-Column Precision Filter Tray */}
        {isTrayOpen && (
          <div className="panel-unfold hidden border-t border-[rgba(148,140,255,0.18)] bg-[rgba(8,7,26,0.72)] backdrop-blur-md lg:grid lg:grid-cols-12 lg:divide-x lg:divide-[rgba(148,140,255,0.16)]">
            {/* Column 1: Category + Availability + Sort */}
            <div className="space-y-4 p-5 lg:col-span-4">
              {categories.length > 0 && (
                <div>
                  <p className="text-[11px] font-medium text-[#9B9BC2]">Ангилал</p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Ангилал">
                    <button
                      type="button"
                      role="radio"
                      aria-checked={selectedCategory === 'All'}
                      onClick={() => onSelectCategory('All')}
                      className={`rounded px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        selectedCategory === 'All'
                          ? 'bg-[#8E82FA] text-[#04030D]'
                          : 'border border-[rgba(148,140,255,0.2)] text-[#C8C5EA] hover:border-[#A9A0FF] hover:text-white'
                      }`}
                    >
                      Бүгд ({categoryCounts.All ?? 0})
                    </button>
                    {categories.map((cat) => {
                      const active = selectedCategory === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => onSelectCategory(cat.id)}
                          className={`rounded px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            active
                              ? 'bg-[#8E82FA] text-[#04030D]'
                              : 'border border-[rgba(148,140,255,0.2)] text-[#C8C5EA] hover:border-[#A9A0FF] hover:text-white'
                          }`}
                        >
                          {cat.label} ({categoryCounts[cat.id] ?? 0})
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <p className="text-[11px] font-medium text-[#9B9BC2]">Бэлэн байдал</p>
                <div className="mt-2.5 flex items-center gap-1.5" role="radiogroup" aria-label="Бэлэн байдал">
                  {AVAILABILITY_OPTIONS.map((opt) => {
                    const active = availability === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setAvailability(opt.value)}
                        className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-[#8E82FA] text-[#04030D]'
                            : 'border border-[rgba(148,140,255,0.2)] text-[#C8C5EA] hover:border-[#A9A0FF] hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-[11px] font-medium text-[#9B9BC2]">Эрэмбэлэх</p>
                <div className="mt-2.5 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Эрэмбэлэх">
                  {SORT_OPTIONS.map((opt) => {
                    const active = sortBy === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => onSortChange(opt.value)}
                        className={`rounded px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-[#EFE0F7] text-[#080618]'
                            : 'border border-[rgba(148,140,255,0.2)] text-[#C8C5EA] hover:border-[#A9A0FF] hover:text-white'
                        }`}
                      >
                        {opt.shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Column 2: Size Matrix */}
            <div className="space-y-2.5 p-5 lg:col-span-4">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-medium text-[#9B9BC2]">Хэмжээгээр шүүх</p>
                {selectedSizes.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedSizes([])}
                    className="text-[11px] text-[#A9A0FF] hover:text-white cursor-pointer"
                  >
                    Цэвэрлэх
                  </button>
                )}
              </div>
              {sizeFacets.length > 0 ? (
                <div className="grid grid-cols-5 gap-1.5">
                  {sizeFacets.map(({ size, availableCount }) => {
                    const active = selectedSizes.includes(size);
                    const empty = availableCount === 0 && availability !== 'out_of_stock';
                    return (
                      <button
                        key={size}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleSizeFilter(size)}
                        className={`font-mono-data flex h-10 flex-col items-center justify-center rounded border text-xs font-medium transition-colors cursor-pointer ${
                          active
                            ? 'border-[#B8B0FF] bg-[#8E82FA] text-[#04030D] font-semibold'
                            : empty
                              ? 'border-[rgba(148,140,255,0.12)] text-[#6A6A92] hover:border-[rgba(148,140,255,0.3)] hover:text-[#B6B4D8]'
                              : 'border-[rgba(148,140,255,0.24)] text-[#EAE8FF] hover:border-[#A9A0FF] hover:bg-white/5'
                        }`}
                      >
                        <span className="leading-none">{size}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-[#7F80A8]">Хэмжээний мэдээлэл алга.</p>
              )}
              <p className="text-[11px] text-[#7F80A8]">
                Нэг эсвэл хэд хэдэн хэмжээг зэрэг сонгон шүүх боломжтой.
              </p>
            </div>

            {/* Column 3: Price Range Brackets + Interactive Slider */}
            <div className="space-y-3 p-5 lg:col-span-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-medium text-[#9B9BC2]">Үнийн хязгаар</p>
                <span className="font-mono-data text-xs font-semibold text-[#EFE0F7]">
                  {pricePreset === 'custom' && customMaxPrice !== null
                    ? `${formatCurrency(customMaxPrice)} хүртэл`
                    : activePriceLabel ?? `${formatCurrency(priceBounds.max)} хүртэл`}
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {PRICE_PRESETS.map((preset) => {
                  const active = pricePreset === preset.value;
                  return (
                    <button
                      key={preset.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => selectPricePreset(preset.value)}
                      className={`rounded px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-[#8E82FA] text-[#04030D]'
                          : 'border border-[rgba(148,140,255,0.2)] text-[#C8C5EA] hover:border-[#A9A0FF] hover:text-white'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              <div className="pt-2">
                <label htmlFor="desktop-price-slider" className="sr-only">
                  Дээд үнийн хязгаар
                </label>
                <input
                  id="desktop-price-slider"
                  type="range"
                  min={priceBounds.min}
                  max={priceBounds.max}
                  step={priceBounds.step}
                  value={Math.min(priceBounds.max, Math.max(priceBounds.min, effectiveMaxPrice))}
                  onChange={(e) => handleSliderChange(Number(e.target.value))}
                  className="archive-range"
                />
                <div className="font-mono-data mt-1.5 flex items-center justify-between text-[11px] text-[#7F80A8]">
                  <span>{formatCurrency(priceBounds.min)}</span>
                  <span>{formatCurrency(priceBounds.max)}</span>
                </div>
              </div>

              {secondaryFilterCount > 0 && (
                <button
                  type="button"
                  onClick={resetSecondaryFilters}
                  className="inline-flex items-center gap-1.5 text-xs text-[#A9A0FF] hover:text-white cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  <span>Нарийн шүүлт цэвэрлэх</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Inline Active Filters (only shown when active) & Desktop Quick Sort */}
      <div className={`mt-4 flex-wrap items-center justify-between gap-3 text-xs ${hasAnyFilter ? 'flex' : 'hidden lg:flex'}`}>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[#B6B4D8]">
          {hasAnyFilter && (
            <>
              <span className="text-[#7F80A8]">Идэвхтэй:</span>
              {focusedCollection && (
                <button
                  type="button"
                  onClick={() => setSelectedCollectionId('All')}
                  className="inline-flex items-center gap-1 text-[#EFE0F7] hover:text-white cursor-pointer"
                >
                  <span>{focusedCollection.name}</span>
                  <X className="h-3 w-3 text-[#A9A0FF]" aria-hidden="true" />
                </button>
              )}
              {selectedCategory !== 'All' && (
                <button
                  type="button"
                  onClick={() => onSelectCategory('All')}
                  className="inline-flex items-center gap-1 text-[#EFE0F7] hover:text-white cursor-pointer"
                >
                  <span>{activeCategoryLabel}</span>
                  <X className="h-3 w-3 text-[#A9A0FF]" aria-hidden="true" />
                </button>
              )}
              {availability !== 'all' && (
                <button
                  type="button"
                  onClick={() => setAvailability('all')}
                  className="inline-flex items-center gap-1 text-[#EFE0F7] hover:text-white cursor-pointer"
                >
                  <span>{availability === 'in_stock' ? 'Бэлэн байгаа' : 'Дууссан'}</span>
                  <X className="h-3 w-3 text-[#A9A0FF]" aria-hidden="true" />
                </button>
              )}
              {selectedSizes.map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => toggleSizeFilter(sz)}
                  className="font-mono-data inline-flex items-center gap-1 text-[#EFE0F7] hover:text-white cursor-pointer"
                >
                  <span>Хэмжээ {sz}</span>
                  <X className="h-3 w-3 text-[#A9A0FF]" aria-hidden="true" />
                </button>
              ))}
              {activePriceLabel && (
                <button
                  type="button"
                  onClick={() => selectPricePreset('all')}
                  className="font-mono-data inline-flex items-center gap-1 text-[#EFE0F7] hover:text-white cursor-pointer"
                >
                  <span>{activePriceLabel}</span>
                  <X className="h-3 w-3 text-[#A9A0FF]" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={resetAllFilters}
                className="text-[#A9A0FF] underline underline-offset-4 hover:text-white cursor-pointer"
              >
                {hasVisibleText(siteContent.collectionClearFilterBtn)
                  ? siteContent.collectionClearFilterBtn
                  : 'Бүгдийг цэвэрлэх'}
              </button>
            </>
          )}
        </div>

        <div className="hidden items-center gap-2 lg:flex">
          <span className="text-[#7F80A8]">Эрэмбэ:</span>
          <div className="flex items-center gap-3" role="group" aria-label="Түргэн эрэмбэлэх">
            {SORT_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onSortChange(opt.value)}
                className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  sortBy === opt.value
                    ? 'font-semibold text-[#FFFFFF] underline decoration-[#A9A0FF] decoration-2 underline-offset-4'
                    : 'text-[#9B9BC2] hover:text-[#EAE8FF]'
                }`}
              >
                {opt.shortLabel}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ============================================================
          PRODUCT RESULTS — Empty State / Gallery Grid / Archive Index
         ============================================================ */}
      {refinedProducts.length === 0 ? (
        <div className="mt-10 border-y border-[rgba(148,140,255,0.2)] py-16 text-center">
          <EditableText
            as="p"
            field="collectionEmptyTitle"
            className="font-display text-2xl font-semibold text-[#F2F0FA] sm:text-3xl"
          />
          <EditableText
            as="p"
            field="collectionEmptyHint"
            className="mx-auto mt-2 max-w-md text-sm text-[#9B9BC2]"
          />
          {hasVisibleText(siteContent.collectionClearFilterBtn) && (
            <button
              type="button"
              onClick={(e) => {
                if (isEditMode) {
                  e.preventDefault();
                  selectField('collectionClearFilterBtn');
                  return;
                }
                resetAllFilters();
              }}
              className="mt-6 rounded bg-[#8E82FA] px-5 py-2.5 text-xs font-semibold text-[#04030D] transition-colors hover:bg-[#B8B0FF] cursor-pointer"
            >
              <EditableText field="collectionClearFilterBtn" />
            </button>
          )}
        </div>
      ) : activeCollections.length > 0 && selectedCollectionId === 'All' ? (
        <div className="mt-8 space-y-14 lg:mt-11 lg:space-y-20">
          {collectionGroups.map((group, groupIdx) => {
            const col = group.collection;
            const sectionNumber = String(groupIdx + 1).padStart(2, '0');
            return (
              <section
                key={col ? col.id : '__unassigned__'}
                aria-labelledby={`col-section-${col ? col.id : 'other'}`}
                className={groupIdx > 0 ? 'border-t border-[rgba(148,140,255,0.18)] pt-12 lg:pt-16' : ''}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
                  <div className="max-w-2xl">
                    <div className="flex items-center gap-3">
                      <span className="font-mono-data text-xs font-semibold text-[#A9A0FF]">
                        {sectionNumber}
                      </span>
                      <span className="h-px w-8 bg-[rgba(169,160,255,0.38)]" aria-hidden="true" />
                      <p className="font-pixel text-[10px] tracking-[0.14em] text-[#9B9BC2]">
                        {col ? col.kicker || 'ЦУГЛУУЛГА' : 'БУСАД ЗАГВАРУУД'}
                      </p>
                    </div>
                    <h2
                      id={`col-section-${col ? col.id : 'other'}`}
                      className="font-display text-balance mt-2 text-3xl font-semibold leading-[1.04] text-[#F2F0FA] sm:text-4xl lg:text-[2.85rem]"
                    >
                      {col ? col.name : 'Бусад загварууд'}
                    </h2>
                    {col?.subtitle && (
                      <p className="mt-2 max-w-xl text-xs leading-relaxed text-[#B6B4D8] sm:text-sm">
                        {col.subtitle}
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-4 text-xs">
                    <span className="font-mono-data text-[#9B9BC2]">
                      {String(group.products.length).padStart(2, '0')} загвар
                    </span>
                    {col && activeCollections.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setSelectedCollectionId(col.id)}
                        className="inline-flex items-center gap-1 font-medium text-[#EFE0F7] underline decoration-[rgba(169,160,255,0.5)] underline-offset-4 transition-colors hover:text-white cursor-pointer"
                      >
                        <span>Зөвхөн үүнийг үзэх</span>
                        <ArrowUpRight className="h-3.5 w-3.5 text-[#A9A0FF]" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>

                {viewMode === 'grid' ? (
                  <CollectionGalleryGrid
                    products={group.products}
                    categories={categories}
                    siteContent={siteContent}
                    cardDisplay={cardDisplay}
                    nowMs={nowMs}
                    isEditMode={isEditMode}
                    selectField={selectField}
                    onInspectProduct={onInspectProduct}
                    onDirectAdd={handleDirectAdd}
                    onQuickAdd={onQuickAdd}
                  />
                ) : (
                  <CollectionArchiveIndex
                    products={group.products}
                    categories={categories}
                    siteContent={siteContent}
                    cardDisplay={cardDisplay}
                    nowMs={nowMs}
                    isEditMode={isEditMode}
                    selectField={selectField}
                    onInspectProduct={onInspectProduct}
                    onDirectAdd={handleDirectAdd}
                    onQuickAdd={onQuickAdd}
                  />
                )}
              </section>
            );
          })}
        </div>
      ) : (
        <div className={focusedCollection ? 'mt-8 lg:mt-10' : ''}>
          {focusedCollection && (
            <div className="mb-2 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="max-w-2xl">
                {focusedCollection.kicker && (
                  <p className="font-pixel text-[10px] tracking-[0.14em] text-[#A9A0FF]">
                    {focusedCollection.kicker}
                  </p>
                )}
                <h2 className="font-display text-balance mt-1.5 text-3xl font-semibold leading-[1.04] text-[#F2F0FA] sm:text-4xl">
                  {focusedCollection.name}
                </h2>
                {focusedCollection.subtitle && (
                  <p className="mt-2 text-xs leading-relaxed text-[#B6B4D8] sm:text-sm">
                    {focusedCollection.subtitle}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedCollectionId('All')}
                className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-[#A9A0FF] hover:text-white cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Бүх цуглуулга руу буцах</span>
              </button>
            </div>
          )}

          {viewMode === 'grid' ? (
            <CollectionGalleryGrid
              products={refinedProducts}
              categories={categories}
              siteContent={siteContent}
              cardDisplay={cardDisplay}
              nowMs={nowMs}
              isEditMode={isEditMode}
              selectField={selectField}
              onInspectProduct={onInspectProduct}
              onDirectAdd={handleDirectAdd}
              onQuickAdd={onQuickAdd}
            />
          ) : (
            <CollectionArchiveIndex
              products={refinedProducts}
              categories={categories}
              siteContent={siteContent}
              cardDisplay={cardDisplay}
              nowMs={nowMs}
              isEditMode={isEditMode}
              selectField={selectField}
              onInspectProduct={onInspectProduct}
              onDirectAdd={handleDirectAdd}
              onQuickAdd={onQuickAdd}
            />
          )}
        </div>
      )}

      {/* ============================================================
          MOBILE FILTER & SORT BOTTOM SHEET (< lg)
         ============================================================ */}
      {isMobileSheetOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Шүүлтүүр ба эрэмбэ">
          <button
            type="button"
            aria-label="Шүүлтүүр хаах"
            onClick={() => setIsMobileSheetOpen(false)}
            className="absolute inset-0 bg-black/72 backdrop-blur-sm cursor-pointer"
          />

          <div className="sheet-slide-up absolute inset-x-0 bottom-0 flex max-h-[84vh] flex-col rounded-t-xl border-t border-[rgba(169,160,255,0.3)] bg-[#09081E]/96 backdrop-blur-xl shadow-[0_-20px_60px_rgba(0,0,0,0.65)]">
            {/* Grab handle + Header */}
            <div className="shrink-0 px-5 pt-3 pb-3.5 border-b border-[rgba(148,140,255,0.18)]">
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/20" aria-hidden="true" />
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-semibold text-[#F2F0FA]">
                    Шүүлтүүр & Эрэмбэ
                  </h2>
                  <p className="font-mono-data text-[11px] text-[#9B9BC2]">
                    {refinedProducts.length} / {totalCatalogCount} загвар тохирч байна
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsMobileSheetOpen(false)}
                  aria-label="Хаах"
                  className="inline-flex h-10 w-10 items-center justify-center rounded border border-[rgba(148,140,255,0.2)] text-[#C8C5EA] hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
              {/* Collections */}
              {activeCollections.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-[#A9A0FF]">Цуглуулга</p>
                  <div className="mt-2.5 grid grid-cols-1 gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedCollectionId('All')}
                      className={`flex min-h-[44px] items-center justify-between rounded border px-3 text-left text-xs font-medium transition-colors cursor-pointer ${
                        selectedCollectionId === 'All'
                          ? 'border-[#B8B0FF] bg-[#8E82FA] text-[#04030D] font-semibold'
                          : 'border-[rgba(148,140,255,0.2)] text-[#DDD9F5]'
                      }`}
                    >
                      <span>Бүх цуглуулга</span>
                      <span className="font-mono-data text-[11px] opacity-80">
                        {collectionCounts.All ?? 0}
                      </span>
                    </button>
                    {activeCollections.map((col) => {
                      const active = selectedCollectionId === col.id;
                      return (
                        <button
                          key={col.id}
                          type="button"
                          onClick={() => setSelectedCollectionId(col.id)}
                          className={`flex min-h-[44px] items-center justify-between rounded border px-3 text-left text-xs font-medium transition-colors cursor-pointer ${
                            active
                              ? 'border-[#B8B0FF] bg-[#8E82FA] text-[#04030D] font-semibold'
                              : 'border-[rgba(148,140,255,0.2)] text-[#DDD9F5]'
                          }`}
                        >
                          <span className="truncate">{col.name}</span>
                          <span className="font-mono-data text-[11px] opacity-80">
                            {collectionCounts[col.id] ?? 0}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Categories */}
              {categories.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-[#A9A0FF]">Ангилал</p>
                  <div className="mt-2.5 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectCategory('All')}
                      className={`flex min-h-[44px] items-center justify-between rounded border px-3 text-left text-xs font-medium transition-colors cursor-pointer ${
                        selectedCategory === 'All'
                          ? 'border-[#B8B0FF] bg-[#8E82FA] text-[#04030D] font-semibold'
                          : 'border-[rgba(148,140,255,0.2)] text-[#DDD9F5]'
                      }`}
                    >
                      <span>Бүгд</span>
                      <span className="font-mono-data text-[11px] opacity-80">
                        {categoryCounts.All ?? 0}
                      </span>
                    </button>
                    {categories.map((cat) => {
                      const active = selectedCategory === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => onSelectCategory(cat.id)}
                          className={`flex min-h-[44px] items-center justify-between rounded border px-3 text-left text-xs font-medium transition-colors cursor-pointer ${
                            active
                              ? 'border-[#B8B0FF] bg-[#8E82FA] text-[#04030D] font-semibold'
                              : 'border-[rgba(148,140,255,0.2)] text-[#DDD9F5]'
                          }`}
                        >
                          <span className="truncate">{cat.label}</span>
                          <span className="font-mono-data text-[11px] opacity-80">
                            {categoryCounts[cat.id] ?? 0}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Sort */}
              <div>
                <p className="text-xs font-medium text-[#A9A0FF]">Эрэмбэлэх</p>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  {SORT_OPTIONS.map((opt) => {
                    const active = sortBy === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => onSortChange(opt.value)}
                        className={`flex min-h-[44px] items-center justify-between rounded border px-3 text-left text-xs font-medium transition-colors cursor-pointer ${
                          active
                            ? 'border-[#B8B0FF] bg-[#8E82FA] text-[#04030D] font-semibold'
                            : 'border-[rgba(148,140,255,0.2)] text-[#DDD9F5]'
                        }`}
                      >
                        <span className="truncate">{opt.label}</span>
                        {active && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Availability */}
              <div>
                <p className="text-xs font-medium text-[#A9A0FF]">Бэлэн байдал</p>
                <div className="mt-2.5 grid grid-cols-3 gap-2">
                  {AVAILABILITY_OPTIONS.map((opt) => {
                    const active = availability === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setAvailability(opt.value)}
                        className={`min-h-[44px] rounded border text-xs font-medium transition-colors cursor-pointer ${
                          active
                            ? 'border-[#B8B0FF] bg-[#8E82FA] text-[#04030D] font-semibold'
                            : 'border-[rgba(148,140,255,0.2)] text-[#DDD9F5]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Sizes */}
              {sizeFacets.length > 0 && (
                <div>
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-[#A9A0FF]">Хэмжээ</p>
                    {selectedSizes.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedSizes([])}
                        className="text-xs text-[#9B9BC2] hover:text-white cursor-pointer"
                      >
                        Арилгах
                      </button>
                    )}
                  </div>
                  <div className="mt-2.5 grid grid-cols-4 gap-2">
                    {sizeFacets.map(({ size }) => {
                      const active = selectedSizes.includes(size);
                      return (
                        <button
                          key={size}
                          type="button"
                          onClick={() => toggleSizeFilter(size)}
                          className={`font-mono-data min-h-[44px] rounded border text-xs font-medium transition-colors cursor-pointer ${
                            active
                              ? 'border-[#B8B0FF] bg-[#8E82FA] text-[#04030D] font-semibold'
                              : 'border-[rgba(148,140,255,0.22)] text-[#EAE8FF]'
                          }`}
                        >
                          {size}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Price Range */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-[#A9A0FF]">Үнийн хязгаар</p>
                  <span className="font-mono-data text-xs text-[#EFE0F7]">
                    {activePriceLabel ?? `${formatCurrency(priceBounds.max)} хүртэл`}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {PRICE_PRESETS.map((preset) => {
                    const active = pricePreset === preset.value;
                    return (
                      <button
                        key={preset.value}
                        type="button"
                        onClick={() => selectPricePreset(preset.value)}
                        className={`min-h-[44px] rounded border text-xs font-medium transition-colors cursor-pointer ${
                          active
                            ? 'border-[#B8B0FF] bg-[#8E82FA] text-[#04030D] font-semibold'
                            : 'border-[rgba(148,140,255,0.2)] text-[#DDD9F5]'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
                <div className="pt-2">
                  <label htmlFor="mobile-price-slider" className="sr-only">
                    Дээд үнийн хязгаар
                  </label>
                  <input
                    id="mobile-price-slider"
                    type="range"
                    min={priceBounds.min}
                    max={priceBounds.max}
                    step={priceBounds.step}
                    value={Math.min(priceBounds.max, Math.max(priceBounds.min, effectiveMaxPrice))}
                    onChange={(e) => handleSliderChange(Number(e.target.value))}
                    className="archive-range"
                  />
                  <div className="font-mono-data mt-2 flex justify-between text-[11px] text-[#7F80A8]">
                    <span>{formatCurrency(priceBounds.min)}</span>
                    <span>{formatCurrency(priceBounds.max)}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer CTAs */}
            <div className="shrink-0 flex items-center gap-3 border-t border-[rgba(148,140,255,0.18)] px-5 pt-3.5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
              <button
                type="button"
                onClick={resetAllFilters}
                className="min-h-[44px] rounded border border-[rgba(148,140,255,0.26)] px-4 text-xs font-medium text-[#DDD9F5] cursor-pointer"
              >
                Цэвэрлэх
              </button>
              <button
                type="button"
                onClick={() => setIsMobileSheetOpen(false)}
                className="min-h-[44px] flex-1 rounded bg-[#8E82FA] px-4 text-xs font-semibold text-[#04030D] cursor-pointer"
              >
                {refinedProducts.length} загвар харах
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
