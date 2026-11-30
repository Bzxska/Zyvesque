import React from 'react';
import { ArrowRight } from 'lucide-react';
import type { Product, SiteContent, StoreCategory } from '../types/store';
import {
  formatCurrency,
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
  onInspectProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  onOpenCollectionPage: () => void;
}

export const ProductGrid: React.FC<ProductGridProps> = ({
  products,
  totalCatalogCount,
  categories,
  siteContent,
  onInspectProduct,
  onQuickAdd,
  onOpenCollectionPage,
}) => {
  const { isEditMode, selectField } = useVisualEditor();
  const featuredProducts = getFeaturedProducts(products, 3);
  const remainingCount = Math.max(0, totalCatalogCount - featuredProducts.length);
  const hasKicker = hasVisibleText(siteContent.featuredKicker);
  const hasTitle =
    hasVisibleText(siteContent.featuredTitle) || hasVisibleText(siteContent.featuredScript);
  const hasViewAll = hasVisibleText(siteContent.featuredViewAllLabel);
  const hasRemainingBtn =
    remainingCount > 0 &&
    (hasVisibleText(siteContent.featuredRemainingPrefix) ||
      hasVisibleText(siteContent.featuredRemainingSuffix));

  return (
    <section id="collection" className="mx-auto max-w-[1280px] px-6 py-10 lg:py-12">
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

      <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {featuredProducts.map((product) => {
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
                  <h3 className="mt-2 text-base font-semibold text-[#F2F0FA]">
                    <button
                      type="button"
                      onClick={() => onInspectProduct(product)}
                      className="text-left hover:text-[#A9A0FF] transition-colors cursor-pointer"
                    >
                      {product.name}
                    </button>
                  </h3>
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
