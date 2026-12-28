import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowUpDown, Clock, LayoutGrid, Search, X } from 'lucide-react';
import type {
  Product,
  ProductCardDisplay,
  ProductCategory,
  ProductSortOption,
  SiteContent,
  StoreCategory,
} from '../types/store';
import {
  DEFAULT_PRODUCT_CARD_DISPLAY,
  computeDropCountdown,
  formatCurrency,
  formatRestockCountdown,
  getCategoryLabel,
  getTotalProductStock,
  hasVisibleText,
  isProductOutOfStock,
} from '../utils/storeLogic';
import { GarmentVisual } from './GarmentVisual';
import { EditableText, useVisualEditor } from './VisualTextEditor';

interface CollectionPageProps {
  products: Product[];
  totalCatalogCount: number;
  categories: StoreCategory[];
  siteContent: SiteContent;
  cardDisplay?: ProductCardDisplay;
  selectedCategory: 'All' | ProductCategory;
  onSelectCategory: (cat: 'All' | ProductCategory) => void;
  sortBy: ProductSortOption;
  onSortChange: (sort: ProductSortOption) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onInspectProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  onBackHome: () => void;
}

const SORT_OPTIONS: { value: ProductSortOption; label: string }[] = [
  { value: 'featured', label: 'Анхдагч дараалал' },
  { value: 'price_desc', label: 'Үнэ: Ихээс бага' },
  { value: 'price_asc', label: 'Үнэ: Багаас их' },
  { value: 'newest', label: 'Шинээр нэмэгдсэн' },
  { value: 'oldest', label: 'Хуучнаас шинэ' },
];

export const CollectionPage: React.FC<CollectionPageProps> = ({
  products,
  totalCatalogCount,
  categories,
  siteContent,
  cardDisplay = DEFAULT_PRODUCT_CARD_DISPLAY,
  selectedCategory,
  onSelectCategory,
  sortBy,
  onSortChange,
  searchQuery,
  onSearchChange,
  onInspectProduct,
  onQuickAdd,
  onBackHome,
}) => {
  const { isEditMode, selectField } = useVisualEditor();
  const [openTool, setOpenTool] = useState<'category' | 'sort' | 'search' | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const hasBackHome = hasVisibleText(siteContent.collectionBackHomeLabel);
  const hasCountPrefix = hasVisibleText(siteContent.collectionCountPrefix);
  const hasResultPrefix = hasVisibleText(siteContent.collectionResultPrefix);
  const hasKicker = hasVisibleText(siteContent.collectionKicker);
  const hasTitle =
    hasVisibleText(siteContent.collectionTitle) || hasVisibleText(siteContent.collectionScript);
  const hasAllCategoryTab = hasVisibleText(siteContent.collectionAllCategoryLabel);

  useEffect(() => {
    if (isEditMode && openTool === null) {
      setOpenTool('category');
    }
  }, [isEditMode, openTool]);

  useEffect(() => {
    if (openTool === 'search') {
      const id = window.setTimeout(() => {
        searchInputRef.current?.focus();
      }, 40);
      return () => window.clearTimeout(id);
    }
  }, [openTool]);

  const toggleTool = (tool: 'category' | 'sort' | 'search') => {
    setOpenTool((prev) => (prev === tool ? null : tool));
  };

  const hasActiveCategory = selectedCategory !== 'All';
  const hasActiveSort = sortBy !== 'featured';
  const hasActiveSearch = searchQuery.trim().length > 0;

  return (
    <section className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6 lg:py-14">
      {(hasBackHome || hasCountPrefix || hasResultPrefix) && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          {hasBackHome ? (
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
              className="inline-flex items-center gap-2 text-xs font-medium text-[#A4A4C8] hover:text-[#FFFFFF] transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <EditableText field="collectionBackHomeLabel" />
            </button>
          ) : (
            <span />
          )}
          {(hasCountPrefix || hasResultPrefix) && (
            <span className="font-mono-data text-xs text-[#A9A0FF]">
              {hasCountPrefix && (
                <>
                  <EditableText field="collectionCountPrefix" /> {totalCatalogCount}
                </>
              )}
              {hasCountPrefix && hasResultPrefix && ' · '}
              {hasResultPrefix && (
                <>
                  <EditableText field="collectionResultPrefix" />: {products.length}
                </>
              )}
            </span>
          )}
        </div>
      )}

      <div className="flex flex-col justify-between gap-6 border-b border-[rgba(132,124,250,0.2)] pb-6 xl:flex-row xl:items-end">
        <div>
          {hasKicker && (
            <div className="flex items-center gap-3">
              <EditableText
                as="p"
                field="collectionKicker"
                className="font-pixel text-[11px] tracking-[0.14em] text-[#A9A0FF]"
              />
              <div className="checker-strip h-2 w-12 opacity-65" aria-hidden="true" />
            </div>
          )}
          {hasTitle && (
            <h1 className="font-display mt-2 text-4xl font-semibold text-[#F2F0FA] sm:text-5xl">
              <EditableText field="collectionTitle" />{' '}
              <EditableText
                field="collectionScript"
                className="font-display italic font-semibold text-[#EFE0F7]"
              />
            </h1>
          )}
          <EditableText
            as="p"
            field="collectionSubtitle"
            className="font-display mt-3 max-w-lg border-l-2 border-[#8E82FA]/70 pl-3.5 text-base italic leading-relaxed tracking-[0.01em] text-[#DDD9F5] sm:text-lg"
          />
        </div>

        <div className="flex flex-col items-start gap-2.5">
          {/* 3 Icon Controls aligned left */}
          <div className="flex items-center gap-2" role="toolbar" aria-label="Цуглуулгын шүүлтүүр">
            <button
              type="button"
              onClick={() => toggleTool('category')}
              aria-expanded={openTool === 'category'}
              aria-label="Ангилал"
              title="Ангилал"
              className={`relative inline-flex h-9 w-9 items-center justify-center rounded-md border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8E82FA] ${
                openTool === 'category'
                  ? 'border-[#B8B0FF] bg-[#8E82FA] text-[#04030D]'
                  : 'cosmic-panel border-[rgba(132,124,250,0.28)] text-[#C8C5EA] hover:border-[#A9A0FF] hover:text-white'
              }`}
            >
              <LayoutGrid className="h-4 w-4" aria-hidden="true" />
              {hasActiveCategory && openTool !== 'category' && (
                <span
                  aria-hidden="true"
                  className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-[#A9A0FF]"
                />
              )}
            </button>

            <button
              type="button"
              onClick={() => toggleTool('sort')}
              aria-expanded={openTool === 'sort'}
              aria-label="Эрэмбэлэх"
              title="Эрэмбэлэх"
              className={`relative inline-flex h-9 w-9 items-center justify-center rounded-md border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8E82FA] ${
                openTool === 'sort'
                  ? 'border-[#B8B0FF] bg-[#8E82FA] text-[#04030D]'
                  : 'cosmic-panel border-[rgba(132,124,250,0.28)] text-[#C8C5EA] hover:border-[#A9A0FF] hover:text-white'
              }`}
            >
              <ArrowUpDown className="h-4 w-4" aria-hidden="true" />
              {hasActiveSort && openTool !== 'sort' && (
                <span
                  aria-hidden="true"
                  className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-[#A9A0FF]"
                />
              )}
            </button>

            <button
              type="button"
              onClick={() => toggleTool('search')}
              aria-expanded={openTool === 'search'}
              aria-label="Хайх"
              title="Хайх"
              className={`relative inline-flex h-9 w-9 items-center justify-center rounded-md border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8E82FA] ${
                openTool === 'search'
                  ? 'border-[#B8B0FF] bg-[#8E82FA] text-[#04030D]'
                  : 'cosmic-panel border-[rgba(132,124,250,0.28)] text-[#C8C5EA] hover:border-[#A9A0FF] hover:text-white'
              }`}
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              {hasActiveSearch && openTool !== 'search' && (
                <span
                  aria-hidden="true"
                  className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-[#A9A0FF]"
                />
              )}
            </button>
          </div>

          {/* Expandable panel sliding in from the left */}
          {openTool === 'category' && (
            <div
              key="panel-category"
              role="tablist"
              aria-label="Ангиллаар шүүх"
              className="filter-reveal-left cosmic-panel flex w-full max-w-full flex-wrap items-center gap-1 rounded-md border border-[rgba(132,124,250,0.24)] p-1 xl:w-auto xl:flex-nowrap"
            >
              {hasAllCategoryTab && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={selectedCategory === 'All'}
                  onClick={(e) => {
                    if (isEditMode) {
                      e.preventDefault();
                      selectField('collectionAllCategoryLabel');
                      return;
                    }
                    onSelectCategory('All');
                  }}
                  className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedCategory === 'All'
                      ? 'bg-[#8E82FA] text-[#04030D]'
                      : 'text-[#A4A4C8] hover:text-[#FFFFFF]'
                  }`}
                >
                  <EditableText field="collectionAllCategoryLabel" />
                </button>
              )}
              {categories.map((cat) => {
                const active = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => onSelectCategory(cat.id)}
                    className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#8E82FA] text-[#04030D]'
                        : 'text-[#A4A4C8] hover:text-[#FFFFFF]'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
          )}

          {openTool === 'sort' && (
            <div
              key="panel-sort"
              role="radiogroup"
              aria-label="Эрэмбэлэх"
              className="filter-reveal-left cosmic-panel flex w-full flex-wrap items-center gap-1 rounded-md border border-[rgba(132,124,250,0.24)] p-1 xl:w-auto"
            >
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
                        ? 'bg-[#8E82FA] text-[#04030D]'
                        : 'text-[#A4A4C8] hover:text-[#FFFFFF]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          )}

          {openTool === 'search' && (
            <div key="panel-search" className="filter-reveal-left relative w-full sm:w-72">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 z-10 h-3.5 w-3.5 -translate-y-1/2 text-[#A9A0FF]"
                aria-hidden="true"
              />
              <label htmlFor="collection-page-search" className="sr-only">
                Бараа хайх
              </label>
              <input
                ref={searchInputRef}
                id="collection-page-search"
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={siteContent.collectionSearchPlaceholder}
                className="cosmic-panel w-full rounded-md border border-[rgba(132,124,250,0.28)] py-2 pl-9 pr-9 text-xs text-[#F2F0FA] placeholder-[#8282AE] focus:border-[#A9A0FF] focus:outline-none"
              />
              {hasActiveSearch && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Хайлт цэвэрлэх"
                  className="absolute right-2.5 top-1/2 z-10 -translate-y-1/2 rounded p-0.5 text-[#A4A4C8] hover:text-white cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {products.length === 0 ? (
        <div className="cosmic-glass mt-12 rounded-md border border-[rgba(132,124,250,0.22)] p-12 text-center">
          <EditableText
            as="p"
            field="collectionEmptyTitle"
            className="text-base font-medium text-[#F2F0FA]"
          />
          <EditableText
            as="p"
            field="collectionEmptyHint"
            className="mt-1 text-sm text-[#A4A4C8]"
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
                onSelectCategory('All');
                onSortChange('featured');
                onSearchChange('');
              }}
              className="mt-5 rounded-md bg-[#8E82FA] px-4 py-2 text-xs font-semibold text-[#04030D] hover:bg-[#B8B0FF] cursor-pointer"
            >
              <EditableText field="collectionClearFilterBtn" />
            </button>
          )}
        </div>
      ) : (
        <CollectionProductCards
          products={products}
          categories={categories}
          siteContent={siteContent}
          cardDisplay={cardDisplay}
          isEditMode={isEditMode}
          selectField={selectField}
          onInspectProduct={onInspectProduct}
          onQuickAdd={onQuickAdd}
        />
      )}
    </section>
  );
};

const CollectionProductCards: React.FC<{
  products: Product[];
  categories: StoreCategory[];
  siteContent: SiteContent;
  cardDisplay: ProductCardDisplay;
  isEditMode: boolean;
  selectField: ReturnType<typeof useVisualEditor>['selectField'];
  onInspectProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
}> = ({
  products,
  categories,
  siteContent,
  cardDisplay,
  isEditMode,
  selectField,
  onInspectProduct,
  onQuickAdd,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const hasActiveRestockCountdown = products.some((p) => {
    if (!isProductOutOfStock(p) || !p.restockAt) return false;
    const cd = computeDropCountdown(p.restockAt, nowMs);
    return cd.valid && !cd.expired;
  });

  useEffect(() => {
    if (!hasActiveRestockCountdown) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [hasActiveRestockCountdown]);

  const showFooterRow = cardDisplay.showPrice || cardDisplay.showStock || cardDisplay.showAddButton;

  return (
    <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-5 md:gap-6 lg:grid-cols-3">
      {products.map((product) => {
        const totalStock = getTotalProductStock(product);
        const outOfStock = isProductOutOfStock(product);
        const isUnlimited = Boolean(product.unlimitedStock);
        const restockCountdown =
          outOfStock && product.restockAt ? computeDropCountdown(product.restockAt, nowMs) : null;
        const showRestockTimer = Boolean(restockCountdown?.valid && !restockCountdown.expired);
        return (
          <article
            key={product.id}
            className="cosmic-glass group flex flex-col overflow-hidden rounded-md border border-[rgba(132,124,250,0.22)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[rgba(148,140,255,0.48)] hover:shadow-[0_12px_32px_rgba(74,58,240,0.22)]"
          >
            <button
              type="button"
              onClick={() => onInspectProduct(product)}
              aria-label={`${product.name} дэлгэрэнгүй үзэх`}
              className="block w-full text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8E82FA]"
            >
              <GarmentVisual
                garmentType={product.garmentType}
                motifType={product.motifType}
                imageUrl={product.imageUrl}
                hoverImageUrl={product.galleryUrls?.[0]}
                alt={product.name}
                className="aspect-[6/5] w-full border-b border-[rgba(132,124,250,0.16)] sm:aspect-auto sm:h-56 lg:h-[250px]"
              />
            </button>

            <div className="flex flex-1 flex-col justify-between p-2.5 sm:p-3.5">
              <div className="min-w-0">
                {cardDisplay.showCategory && (
                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] text-[#9B9BC2] sm:text-[11px]">
                    <span className="truncate">
                      {getCategoryLabel(product.category, siteContent, categories)}
                    </span>
                  </div>
                )}
                <h2
                  className={`${cardDisplay.showCategory ? 'mt-1' : ''} text-[13px] font-semibold leading-tight text-[#F2F0FA] sm:text-[15px]`}
                >
                  <button
                    type="button"
                    onClick={() => onInspectProduct(product)}
                    className="line-clamp-1 text-left hover:text-[#A9A0FF] transition-colors cursor-pointer"
                  >
                    {product.name}
                  </button>
                </h2>
                {cardDisplay.showFabricSpec && (
                  <p className="mt-0.5 line-clamp-1 text-[11px] text-[#9B9BC2]">
                    {product.fabricSpec}
                  </p>
                )}
                {showRestockTimer && restockCountdown && (
                  <div className="mt-1.5 inline-flex items-center gap-1 rounded border border-[rgba(132,124,250,0.3)] bg-[#110F2E]/90 px-2 py-0.5 font-mono-data text-[10px] font-semibold text-[#C6C0FF] sm:text-[11px]">
                    <Clock className="h-3 w-3 shrink-0 text-[#A9A0FF]" aria-hidden="true" />
                    <span>{formatRestockCountdown(restockCountdown)}</span>
                  </div>
                )}
              </div>

              {showFooterRow && (
                <div className="mt-2 flex flex-col gap-2 border-t border-[rgba(132,124,250,0.14)] pt-2 sm:mt-3 sm:flex-row sm:items-center sm:justify-between sm:gap-2 sm:pt-2.5">
                  {(cardDisplay.showPrice || cardDisplay.showStock) && (
                    <div className="min-w-0">
                      {cardDisplay.showPrice && (
                        <p className="font-mono-data text-sm font-semibold leading-tight text-[#F2F0FA] sm:text-[15px]">
                          {formatCurrency(product.price)}
                        </p>
                      )}
                      {cardDisplay.showStock &&
                        (outOfStock
                          ? hasVisibleText(siteContent.productOutOfStockLabel)
                          : isUnlimited || hasVisibleText(siteContent.productStockLeftSuffix)) && (
                          <p className="text-[10px] leading-tight text-[#9B9BC2] sm:text-[11px]">
                            {outOfStock ? (
                              <EditableText field="productOutOfStockLabel" />
                            ) : isUnlimited ? (
                              'Хязгааргүй'
                            ) : (
                              <>
                                {totalStock} <EditableText field="productStockLeftSuffix" />
                              </>
                            )}
                          </p>
                        )}
                    </div>
                  )}
                  {cardDisplay.showAddButton &&
                    (outOfStock
                      ? hasVisibleText(siteContent.productOutOfStockLabel)
                      : hasVisibleText(siteContent.productAddBtn)) && (
                      <button
                        type="button"
                        disabled={!isEditMode && outOfStock}
                        onClick={(e) => {
                          if (isEditMode) {
                            e.preventDefault();
                            selectField(outOfStock ? 'productOutOfStockLabel' : 'productAddBtn');
                            return;
                          }
                          onQuickAdd(product);
                        }}
                        className="w-full rounded bg-[#8E82FA] px-2 py-1.5 text-center text-[11px] font-semibold text-[#04030D] hover:bg-[#B8B0FF] disabled:cursor-not-allowed disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer sm:w-auto sm:px-3.5 sm:text-xs"
                      >
                        {outOfStock ? (
                          <EditableText field="productOutOfStockLabel" />
                        ) : (
                          <EditableText field="productAddBtn" />
                        )}
                      </button>
                    )}
                </div>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
};
