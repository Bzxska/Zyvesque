import React from 'react';
import { ArrowUpRight, Clock } from 'lucide-react';
import type {
  Product,
  ProductCardDisplay,
  SiteContent,
  StoreCategory,
} from '../../types/store';
import {
  computeDropCountdown,
  formatCurrency,
  formatRestockCountdown,
  getCategoryLabel,
  getSizeStock,
  getTotalProductStock,
  hasVisibleText,
  isProductOutOfStock,
} from '../../utils/storeLogic';
import { GarmentVisual } from '../GarmentVisual';
import { EditableText, type useVisualEditor } from '../VisualTextEditor';

function isSizeAvailable(product: Product, size: string): boolean {
  if (product.unlimitedStock) return true;
  return getSizeStock(product, size) > 0;
}

export interface CollectionViewProps {
  products: Product[];
  categories: StoreCategory[];
  siteContent: SiteContent;
  cardDisplay: ProductCardDisplay;
  nowMs: number;
  isEditMode: boolean;
  selectField: ReturnType<typeof useVisualEditor>['selectField'];
  onInspectProduct: (product: Product) => void;
  onDirectAdd: (product: Product, size: string) => void;
  onQuickAdd: (product: Product) => void;
}

export const CollectionGalleryGrid: React.FC<CollectionViewProps> = ({
  products,
  categories,
  siteContent,
  cardDisplay,
  nowMs,
  isEditMode,
  selectField,
  onInspectProduct,
  onDirectAdd,
  onQuickAdd,
}) => {
  const showFooterRow = cardDisplay.showPrice || cardDisplay.showStock || cardDisplay.showAddButton;

  return (
    <div className="mt-7 grid grid-cols-2 gap-x-3.5 gap-y-8 sm:gap-x-6 sm:gap-y-10 lg:mt-9 lg:grid-cols-3 lg:gap-x-7 lg:gap-y-12">
      {products.map((product, idx) => {
        const totalStock = getTotalProductStock(product);
        const outOfStock = isProductOutOfStock(product);
        const isUnlimited = Boolean(product.unlimitedStock);
        const restockCountdown =
          outOfStock && product.restockAt ? computeDropCountdown(product.restockAt, nowMs) : null;
        const showRestockTimer = Boolean(restockCountdown?.valid && !restockCountdown.expired);
        const sizes = product.sizes.length > 0 ? product.sizes : ['OS'];

        return (
          <article key={product.id} className="group flex flex-col">
            <div className="reticle-frame relative overflow-hidden bg-[radial-gradient(circle_at_50%_46%,rgba(54,48,118,0.52)_0%,rgba(16,15,42,0.88)_60%,rgba(6,6,18,0.96)_100%)] border border-[rgba(148,140,255,0.16)] transition-colors duration-200 group-hover:border-[rgba(169,160,255,0.48)]">
              <button
                type="button"
                onClick={() => onInspectProduct(product)}
                aria-label={`${product.name} дэлгэрэнгүй үзэх`}
                className="block w-full text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#8E82FA]"
              >
                <GarmentVisual
                  garmentType={product.garmentType}
                  motifType={product.motifType}
                  imageUrl={product.imageUrl}
                  hoverImageUrl={product.galleryUrls?.[0]}
                  alt={product.name}
                  eager={idx < 2}
                  className="aspect-[4/5] w-full transition-transform duration-300 group-hover:-translate-y-0.5"
                />
              </button>

              {!outOfStock && cardDisplay.showAddButton && (
                <div className="pointer-events-none absolute inset-x-0 bottom-0 hidden translate-y-2 items-center justify-between gap-2 bg-gradient-to-t from-[#050412]/95 via-[#050412]/88 to-transparent px-3 pb-3 pt-7 opacity-0 transition-all duration-200 group-hover:pointer-events-auto group-hover:translate-y-0 group-hover:opacity-100 lg:flex">
                  <span className="text-[11px] font-medium text-[#C6C0FF]">Түргэн нэмэх:</span>
                  <div className="flex flex-wrap items-center justify-end gap-1">
                    {sizes.slice(0, 6).map((sz) => {
                      const avail = isSizeAvailable(product, sz);
                      return (
                        <button
                          key={sz}
                          type="button"
                          disabled={!avail}
                          onClick={(e) => {
                            e.stopPropagation();
                            onDirectAdd(product, sz);
                          }}
                          className={`font-mono-data min-w-[30px] rounded px-1.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                            avail
                              ? 'bg-white/10 text-white hover:bg-[#8E82FA] hover:text-[#04030D]'
                              : 'text-white/25 line-through cursor-not-allowed'
                          }`}
                        >
                          {sz}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {showRestockTimer && restockCountdown && (
                <div className="absolute inset-x-2.5 bottom-2.5 flex items-center justify-center gap-1.5 bg-[#08071B]/90 px-2.5 py-1.5 font-mono-data text-[10px] font-semibold text-[#DDD9F5] backdrop-blur-md border border-[rgba(148,140,255,0.28)] sm:text-[11px]">
                  <Clock className="h-3 w-3 shrink-0 text-[#A9A0FF]" aria-hidden="true" />
                  <span>{formatRestockCountdown(restockCountdown)}</span>
                </div>
              )}
            </div>

            <div className="flex flex-1 flex-col justify-between pt-3 sm:pt-3.5">
              <div className="min-w-0">
                {(cardDisplay.showCategory || cardDisplay.showFabricSpec) && (
                  <p className="truncate text-[11px] text-[#9B9BC2]">
                    {cardDisplay.showCategory &&
                      getCategoryLabel(product.category, siteContent, categories)}
                    {cardDisplay.showCategory && cardDisplay.showFabricSpec && product.fabricSpec && (
                      <span aria-hidden="true"> · </span>
                    )}
                    {cardDisplay.showFabricSpec && product.fabricSpec}
                  </p>
                )}

                <h2 className="mt-1 text-[13px] font-semibold leading-snug text-[#F2F0FA] sm:text-[16px]">
                  <button
                    type="button"
                    onClick={() => onInspectProduct(product)}
                    className="line-clamp-2 text-left transition-colors hover:text-[#A9A0FF] cursor-pointer sm:line-clamp-1"
                  >
                    {product.name}
                  </button>
                </h2>
              </div>

              {showFooterRow && (
                <div className="mt-2.5 flex flex-col gap-2 border-t border-[rgba(148,140,255,0.16)] pt-2.5 sm:flex-row sm:items-end sm:justify-between">
                  {(cardDisplay.showPrice || cardDisplay.showStock) && (
                    <div className="min-w-0">
                      {cardDisplay.showPrice && (
                        <p className="font-mono-data text-sm font-semibold text-[#F2F0FA] sm:text-[15px]">
                          {formatCurrency(product.price)}
                        </p>
                      )}
                      {cardDisplay.showStock &&
                        (outOfStock
                          ? hasVisibleText(siteContent.productOutOfStockLabel)
                          : isUnlimited || hasVisibleText(siteContent.productStockLeftSuffix)) && (
                          <p className="text-[11px] text-[#8E8EB4]">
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
                        className="min-h-[40px] w-full rounded bg-[#8E82FA] px-3 py-1.5 text-center text-[11px] font-semibold text-[#04030D] transition-colors hover:bg-[#B8B0FF] disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-[#8E8EB4] whitespace-nowrap shrink-0 cursor-pointer sm:min-h-[34px] sm:w-auto sm:px-3.5 sm:text-xs"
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

export const CollectionArchiveIndex: React.FC<CollectionViewProps> = ({
  products,
  categories,
  siteContent,
  cardDisplay,
  nowMs,
  isEditMode,
  selectField,
  onInspectProduct,
  onDirectAdd,
  onQuickAdd,
}) => {
  return (
    <div className="mt-6 divide-y divide-[rgba(148,140,255,0.18)] border-b border-[rgba(148,140,255,0.18)]">
      {products.map((product, idx) => {
        const totalStock = getTotalProductStock(product);
        const outOfStock = isProductOutOfStock(product);
        const isUnlimited = Boolean(product.unlimitedStock);
        const restockCountdown =
          outOfStock && product.restockAt ? computeDropCountdown(product.restockAt, nowMs) : null;
        const showRestockTimer = Boolean(restockCountdown?.valid && !restockCountdown.expired);
        const sizes = product.sizes.length > 0 ? product.sizes : ['OS'];

        return (
          <article
            key={product.id}
            className="group grid grid-cols-[96px_1fr] gap-4 py-5 transition-colors hover:bg-[rgba(142,130,250,0.04)] sm:grid-cols-[120px_1fr_auto] sm:items-center sm:gap-6 sm:px-3 sm:py-6 lg:grid-cols-[44px_124px_1fr_auto] lg:gap-7"
          >
            <span className="font-mono-data hidden text-xs text-[#7F80A8] lg:block">
              {String(idx + 1).padStart(2, '0')}
            </span>

            <button
              type="button"
              onClick={() => onInspectProduct(product)}
              aria-label={`${product.name} дэлгэрэнгүй үзэх`}
              className="block overflow-hidden border border-[rgba(148,140,255,0.18)] bg-[radial-gradient(circle_at_50%_46%,rgba(54,48,118,0.52)_0%,rgba(10,9,26,0.96)_100%)] transition-colors group-hover:border-[rgba(169,160,255,0.48)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8E82FA]"
            >
              <GarmentVisual
                garmentType={product.garmentType}
                motifType={product.motifType}
                imageUrl={product.imageUrl}
                hoverImageUrl={product.galleryUrls?.[0]}
                alt={product.name}
                className="aspect-[4/5] w-full"
              />
            </button>

            <div className="flex min-w-0 flex-col justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-[11px] text-[#9B9BC2]">
                  {cardDisplay.showCategory &&
                    getCategoryLabel(product.category, siteContent, categories)}
                  {cardDisplay.showCategory && cardDisplay.showFabricSpec && product.fabricSpec && (
                    <span aria-hidden="true"> · </span>
                  )}
                  {cardDisplay.showFabricSpec && product.fabricSpec}
                  {product.sku && (
                    <>
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono-data text-[#7F80A8]">{product.sku}</span>
                    </>
                  )}
                </p>

                <h2 className="font-display mt-1 text-xl font-semibold leading-tight text-[#F2F0FA] sm:text-2xl">
                  <button
                    type="button"
                    onClick={() => onInspectProduct(product)}
                    className="inline-flex items-center gap-1.5 text-left transition-colors hover:text-[#A9A0FF] cursor-pointer"
                  >
                    <span className="line-clamp-1">{product.name}</span>
                    <ArrowUpRight
                      className="h-4 w-4 shrink-0 text-[#7F80A8] opacity-0 transition-opacity group-hover:opacity-100"
                      aria-hidden="true"
                    />
                  </button>
                </h2>

                {showRestockTimer && restockCountdown && (
                  <p className="font-mono-data mt-1 inline-flex items-center gap-1.5 text-[11px] text-[#C6C0FF]">
                    <Clock className="h-3 w-3 shrink-0 text-[#A9A0FF]" aria-hidden="true" />
                    <span>{formatRestockCountdown(restockCountdown)}</span>
                  </p>
                )}
              </div>

              {cardDisplay.showAddButton && (
                <div className="hidden flex-wrap items-center gap-1.5 pt-1 sm:flex">
                  {sizes.map((sz) => {
                    const avail = !outOfStock && isSizeAvailable(product, sz);
                    return (
                      <button
                        key={sz}
                        type="button"
                        disabled={!avail}
                        onClick={() => onDirectAdd(product, sz)}
                        className={`font-mono-data min-w-[34px] rounded border px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                          avail
                            ? 'border-[rgba(148,140,255,0.26)] text-[#EAE8FF] hover:border-[#B8B0FF] hover:bg-[#8E82FA] hover:text-[#04030D]'
                            : 'border-[rgba(148,140,255,0.1)] text-[#6A6A92] line-through cursor-not-allowed'
                        }`}
                      >
                        {sz}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="flex items-center justify-between gap-2 pt-1 sm:hidden">
                {cardDisplay.showPrice && (
                  <span className="font-mono-data text-sm font-semibold text-[#F2F0FA]">
                    {formatCurrency(product.price)}
                  </span>
                )}
                {cardDisplay.showAddButton && (
                  <button
                    type="button"
                    disabled={!isEditMode && outOfStock}
                    onClick={() => onQuickAdd(product)}
                    className="min-h-[36px] rounded bg-[#8E82FA] px-3 text-[11px] font-semibold text-[#04030D] disabled:bg-white/10 disabled:text-[#8E8EB4] whitespace-nowrap cursor-pointer"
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

            <div className="hidden shrink-0 flex-col items-end gap-2.5 sm:flex">
              <div className="text-right">
                {cardDisplay.showPrice && (
                  <p className="font-mono-data text-lg font-semibold text-[#F2F0FA]">
                    {formatCurrency(product.price)}
                  </p>
                )}
                {cardDisplay.showStock &&
                  (outOfStock
                    ? hasVisibleText(siteContent.productOutOfStockLabel)
                    : isUnlimited || hasVisibleText(siteContent.productStockLeftSuffix)) && (
                    <p className="text-[11px] text-[#8E8EB4]">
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

              {cardDisplay.showAddButton && (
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
                  className="min-h-[36px] rounded bg-[#8E82FA] px-4 text-xs font-semibold text-[#04030D] transition-colors hover:bg-[#B8B0FF] disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-[#8E8EB4] whitespace-nowrap cursor-pointer"
                >
                  {outOfStock ? (
                    <EditableText field="productOutOfStockLabel" />
                  ) : (
                    <EditableText field="productAddBtn" />
                  )}
                </button>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
};
