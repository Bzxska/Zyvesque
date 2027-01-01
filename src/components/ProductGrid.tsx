import React, { useEffect, useState } from 'react';
import { ArrowRight, Clock } from 'lucide-react';
import type {
  Product,
  ProductCardDisplay,
  SiteContent,
  StoreCategory,
} from '../types/store';
import {
  DEFAULT_PRODUCT_CARD_DISPLAY,
  computeDropCountdown,
  formatCurrency,
  formatRestockCountdown,
  getCategoryLabel,
  getFeaturedProducts,
  getTotalProductStock,
  hasVisibleText,
  isProductOutOfStock,
} from '../utils/storeLogic';
import { GarmentVisual } from './GarmentVisual';
import { EditableText, useVisualEditor } from './VisualTextEditor';

interface ProductGridProps {
  products: Product[];
  totalCatalogCount: number;
  categories?: StoreCategory[];
  siteContent: SiteContent;
  frontPageProductLimit?: number;
  cardDisplay?: ProductCardDisplay;
  onInspectProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  onOpenCollectionPage: () => void;
}

export const ProductGrid: React.FC<ProductGridProps> = ({
  products,
  totalCatalogCount,
  categories,
  siteContent,
  frontPageProductLimit = 0,
  cardDisplay = DEFAULT_PRODUCT_CARD_DISPLAY,
  onInspectProduct,
  onQuickAdd,
  onOpenCollectionPage,
}) => {
  const { isEditMode, selectField } = useVisualEditor();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const featuredProducts = getFeaturedProducts(products, frontPageProductLimit, nowMs);
  const remainingCount = Math.max(0, totalCatalogCount - featuredProducts.length);
  const hasActiveRestockCountdown = featuredProducts.some((p) => {
    if (!isProductOutOfStock(p) || !p.restockAt) return false;
    const cd = computeDropCountdown(p.restockAt, nowMs);
    return cd.valid && !cd.expired;
  });

  useEffect(() => {
    if (!hasActiveRestockCountdown) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [hasActiveRestockCountdown]);

  const hasKicker = hasVisibleText(siteContent.featuredKicker);
  const hasTitle =
    hasVisibleText(siteContent.featuredTitle) || hasVisibleText(siteContent.featuredScript);
  const hasViewAll = hasVisibleText(siteContent.featuredViewAllLabel);
  const hasRemainingBtn =
    remainingCount > 0 &&
    (hasVisibleText(siteContent.featuredRemainingPrefix) ||
      hasVisibleText(siteContent.featuredRemainingSuffix));

  const showFooterRow = cardDisplay.showPrice || cardDisplay.showStock || cardDisplay.showAddButton;

  return (
    <section id="collection" className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6 lg:py-12">
      {(hasKicker || hasTitle || hasViewAll) && (
        <div className="flex flex-col justify-between gap-6 border-b border-[rgba(132,124,250,0.18)] pb-6 sm:flex-row sm:items-end">
          {(hasKicker || hasTitle) && (
            <div>
              {hasKicker && (
                <div className="flex items-center gap-3">
                  <EditableText
                    as="p"
                    field="featuredKicker"
                    className="font-pixel text-[11px] tracking-[0.14em] text-[#A9A0FF]"
                  />
                  <div className="checker-strip h-2 w-12 opacity-65" aria-hidden="true" />
                </div>
              )}
              {hasTitle && (
                <h2 className="font-display mt-2 text-3xl font-semibold text-[#F2F0FA]">
                  <EditableText field="featuredTitle" />{' '}
                  <EditableText
                    field="featuredScript"
                    className="font-display italic font-semibold text-[#EFE0F7]"
                  />
                </h2>
              )}
            </div>
          )}

          {hasViewAll && (
            <button
              type="button"
              onClick={(e) => {
                if (isEditMode) {
                  e.preventDefault();
                  selectField('featuredViewAllLabel');
                  return;
                }
                onOpenCollectionPage();
              }}
              className="cosmic-panel inline-flex items-center gap-2 self-start rounded-md border border-[rgba(132,124,250,0.3)] px-4 py-2.5 text-xs font-semibold text-[#F2F0FA] hover:border-[#A9A0FF] hover:text-[#FFFFFF] transition-colors whitespace-nowrap shrink-0 cursor-pointer sm:self-auto"
            >
              <span>
                <EditableText field="featuredViewAllLabel" /> ({totalCatalogCount})
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-[#A9A0FF]" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {featuredProducts.length === 0 ? (
        <div className="cosmic-glass mt-8 rounded-md border border-[rgba(132,124,250,0.22)] p-10 text-center">
          <p className="text-sm font-medium text-[#F2F0FA]">
            Одоогоор нэмэгдсэн загвар байхгүй байна.
          </p>
          <p className="mt-1 text-xs text-[#9B9BC2]">
            Админ самбараас шинэ загвар нэмэхэд энд шууд харагдана.
          </p>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-5 md:gap-6 lg:grid-cols-3">
          {featuredProducts.map((product, index) => {
            const totalStock = getTotalProductStock(product);
            const outOfStock = isProductOutOfStock(product);
            const isUnlimited = Boolean(product.unlimitedStock);
            const restockCountdown =
              outOfStock && product.restockAt ? computeDropCountdown(product.restockAt, nowMs) : null;
            const showRestockTimer = Boolean(restockCountdown?.valid && !restockCountdown.expired);
            const centerLastOfThree = featuredProducts.length === 3 && index === 2;
            return (
              <article
                key={product.id}
                className={`cosmic-glass group flex flex-col overflow-hidden rounded-md border border-[rgba(132,124,250,0.22)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[rgba(148,140,255,0.48)] hover:shadow-[0_12px_32px_rgba(74,58,240,0.22)] ${
                  centerLastOfThree
                    ? 'col-span-2 mx-auto w-[calc(50%-0.375rem)] sm:w-[calc(50%-0.625rem)] md:w-[calc(50%-0.75rem)] lg:col-span-1 lg:mx-0 lg:w-auto'
                    : ''
                }`}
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
                    eager={index < 2}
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
                    <h3
                      className={`${cardDisplay.showCategory ? 'mt-1' : ''} text-[13px] font-semibold leading-tight text-[#F2F0FA] sm:text-[15px]`}
                    >
                      <button
                        type="button"
                        onClick={() => onInspectProduct(product)}
                        className="line-clamp-1 text-left hover:text-[#A9A0FF] transition-colors cursor-pointer"
                      >
                        {product.name}
                      </button>
                    </h3>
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
      )}

      {hasRemainingBtn && (
        <div className="mt-8 flex justify-center">
          <button
            type="button"
            onClick={(e) => {
              if (isEditMode) {
                e.preventDefault();
                selectField(
                  hasVisibleText(siteContent.featuredRemainingPrefix)
                    ? 'featuredRemainingPrefix'
                    : 'featuredRemainingSuffix'
                );
                return;
              }
              onOpenCollectionPage();
            }}
            className="font-pixel inline-flex items-center gap-2.5 rounded-md bg-gradient-to-r from-[#8477F6] via-[#988CFF] to-[#C2BAFF] px-6 py-3 text-xs tracking-wide text-[#04030D] hover:from-[#ACA2FF] hover:to-[#EDE9FF] transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>
              <EditableText field="featuredRemainingPrefix" /> {remainingCount}{' '}
              <EditableText field="featuredRemainingSuffix" />
            </span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </section>
  );
};
