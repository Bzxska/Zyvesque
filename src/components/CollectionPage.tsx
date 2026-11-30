import React from 'react';
import { ArrowLeft, Search } from 'lucide-react';
import type { Product, ProductCategory, SiteContent, StoreCategory } from '../types/store';
import {
  formatCurrency,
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
  selectedCategory: 'All' | ProductCategory;
  onSelectCategory: (cat: 'All' | ProductCategory) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onInspectProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  onBackHome: () => void;
}

export const CollectionPage: React.FC<CollectionPageProps> = ({
  products,
  totalCatalogCount,
  categories,
  siteContent,
  selectedCategory,
  onSelectCategory,
  searchQuery,
  onSearchChange,
  onInspectProduct,
  onQuickAdd,
  onBackHome,
}) => {
  const { isEditMode, selectField } = useVisualEditor();
  const hasBackHome = hasVisibleText(siteContent.collectionBackHomeLabel);
  const hasCountPrefix = hasVisibleText(siteContent.collectionCountPrefix);
  const hasResultPrefix = hasVisibleText(siteContent.collectionResultPrefix);
  const hasKicker = hasVisibleText(siteContent.collectionKicker);
  const hasTitle =
    hasVisibleText(siteContent.collectionTitle) || hasVisibleText(siteContent.collectionScript);
  const hasAllCategoryTab = hasVisibleText(siteContent.collectionAllCategoryLabel);

  return (
    <section className="mx-auto max-w-[1280px] px-6 py-10 lg:py-14">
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
            className="mt-2 max-w-xl text-sm text-[#A4A4C8]"
          />
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div
            role="tablist"
            aria-label="Ангиллаар шүүх"
            className="cosmic-panel flex flex-wrap items-center gap-1 rounded-md border border-[rgba(132,124,250,0.22)] p-1 sm:flex-nowrap"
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

          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#A4A4C8]"
              aria-hidden="true"
            />
            <label htmlFor="collection-page-search" className="sr-only">
              Бараа хайх
            </label>
            <input
              id="collection-page-search"
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={siteContent.collectionSearchPlaceholder}
              className="cosmic-panel w-full rounded-md border border-[rgba(132,124,250,0.24)] py-2 pl-9 pr-3 text-xs text-[#F2F0FA] placeholder-[#8282AE] focus:border-[#8E82FA] focus:outline-none sm:w-52"
            />
          </div>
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
                onSearchChange('');
              }}
              className="mt-5 rounded-md bg-[#8E82FA] px-4 py-2 text-xs font-semibold text-[#04030D] hover:bg-[#B8B0FF] cursor-pointer"
            >
              <EditableText field="collectionClearFilterBtn" />
            </button>
          )}
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {products.map((product) => {
            const totalStock = getTotalProductStock(product);
            const outOfStock = isProductOutOfStock(product);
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
                    alt={product.name}
                    className="h-72 w-full border-b border-[rgba(132,124,250,0.16)]"
                  />
                </button>

                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-[#9B9BC2]">
                      <span>{getCategoryLabel(product.category, siteContent, categories)}</span>
                      {product.dropTag && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#A9A0FF]">{product.dropTag}</span>
                        </>
                      )}
                    </div>
                    <h2 className="mt-2 text-base font-semibold text-[#F2F0FA]">
                      <button
                        type="button"
                        onClick={() => onInspectProduct(product)}
                        className="text-left hover:text-[#A9A0FF] transition-colors cursor-pointer"
                      >
                        {product.name}
                      </button>
                    </h2>
                    <p className="mt-1 text-xs text-[#9B9BC2]">{product.fabricSpec}</p>
                  </div>

                  <div className="mt-5 flex items-center justify-between gap-3 border-t border-[rgba(132,124,250,0.14)] pt-4">
                    <div>
                      <p className="font-mono-data text-base font-semibold text-[#F2F0FA]">
                        {formatCurrency(product.price)}
                      </p>
                      {(outOfStock
                        ? hasVisibleText(siteContent.productOutOfStockLabel)
                        : hasVisibleText(siteContent.productStockLeftSuffix)) && (
                        <p className="text-[11px] text-[#9B9BC2]">
                          {outOfStock ? (
                            <EditableText field="productOutOfStockLabel" />
                          ) : (
                            <>
                              {totalStock} <EditableText field="productStockLeftSuffix" />
                            </>
                          )}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {hasVisibleText(siteContent.productDetailBtn) && (
                        <button
                          type="button"
                          onClick={(e) => {
                            if (isEditMode) {
                              e.preventDefault();
                              selectField('productDetailBtn');
                              return;
                            }
                            onInspectProduct(product);
                          }}
                          className="rounded border border-[rgba(132,124,250,0.24)] px-3 py-1.5 text-xs font-medium text-[#F2F0FA] hover:border-[#8E82FA] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <EditableText field="productDetailBtn" />
                        </button>
                      )}
                      {(outOfStock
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
                          className="rounded bg-[#8E82FA] px-3.5 py-1.5 text-xs font-semibold text-[#04030D] hover:bg-[#B8B0FF] disabled:cursor-not-allowed disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {outOfStock ? (
                            <EditableText field="productOutOfStockLabel" />
                          ) : (
                            <EditableText field="productAddBtn" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
