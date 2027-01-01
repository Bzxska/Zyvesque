import React, { useEffect, useMemo, useState } from 'react';
import { Clock, Minus, Plus, Ruler, X } from 'lucide-react';
import type { Product, SiteContent, StoreCategory, StoreConfig } from '../types/store';
import {
  computeDropCountdown,
  formatCurrency,
  formatRestockCountdown,
  getCategoryLabel,
  getFirstAvailableSize,
  getSizeStock,
  getTotalProductStock,
  isProductOutOfStock,
  recommendSizeForProduct,
  resolveProductSizeChart,
  resolveStoreSizeCharts,
} from '../utils/storeLogic';
import { GarmentVisual } from './GarmentVisual';

interface ProductModalProps {
  product: Product | null;
  categories?: StoreCategory[];
  storeConfig?: Pick<StoreConfig, 'sizeCharts'>;
  siteContent: SiteContent;
  heightCm?: number;
  weightKg?: number;
  recommendedTopSize?: string;
  recommendedBottomSize?: string;
  onOpenSizingPage?: () => void;
  onClose: () => void;
  onAddToBag: (product: Product, size: string, quantity?: number) => void;
}

export const ProductModal: React.FC<ProductModalProps> = ({
  product,
  categories,
  storeConfig,
  siteContent,
  heightCm = 175,
  weightKg = 70,
  recommendedTopSize,
  recommendedBottomSize,
  onOpenSizingPage,
  onClose,
  onAddToBag,
}) => {
  const [selectedSize, setSelectedSize] = useState<string>(product?.sizes[0] ?? 'L');
  const [quantity, setQuantity] = useState<number>(1);
  const [viewMode, setViewMode] = useState<'garment' | 'motif'>('garment');
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);

  const photos = useMemo(() => {
    if (!product) return [];
    const list = [product.imageUrl, ...(product.galleryUrls ?? [])]
      .filter((u): u is string => typeof u === 'string' && u.trim().length > 0);
    return Array.from(new Set(list));
  }, [product]);

  const sizeCharts = useMemo(() => resolveStoreSizeCharts(storeConfig), [storeConfig]);

  const productSizeMatch = useMemo(() => {
    if (!product) return null;
    return recommendSizeForProduct(product, heightCm, weightKg, sizeCharts);
  }, [product, heightCm, weightKg, sizeCharts]);

  const resolvedChart = useMemo(() => {
    if (!product) return null;
    return resolveProductSizeChart(product, sizeCharts);
  }, [product, sizeCharts]);

  const matchedRecSize = product
    ? productSizeMatch && !productSizeMatch.outOfRange
      ? productSizeMatch.recommendedSize
      : product.category === 'Bottoms'
      ? recommendedBottomSize
      : recommendedTopSize
    : undefined;

  useEffect(() => {
    if (product) {
      const initial = getFirstAvailableSize(product, matchedRecSize);
      setSelectedSize(initial);
      setQuantity(1);
      setViewMode('garment');
      setActivePhotoIndex(0);
    }
  }, [product, matchedRecSize]);

  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!product || !isProductOutOfStock(product) || !product.restockAt) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [product]);

  if (!product) return null;

  const isUnlimited = Boolean(product.unlimitedStock);
  const activeSize = product.sizes.includes(selectedSize)
    ? selectedSize
    : getFirstAvailableSize(product);
  const activeSizeStock = isUnlimited ? 100 : getSizeStock(product, activeSize);
  const safeQty = activeSizeStock > 0 ? Math.min(Math.max(1, quantity), activeSizeStock) : 1;
  const totalStock = getTotalProductStock(product);
  const outOfStock = isProductOutOfStock(product);
  const restockCountdown =
    outOfStock && product.restockAt ? computeDropCountdown(product.restockAt, nowMs) : null;
  const showRestockTimer = Boolean(restockCountdown?.valid && !restockCountdown.expired);
  const activePhotoUrl = photos[activePhotoIndex] ?? photos[0];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="relative grid w-full max-w-4xl grid-cols-1 overflow-hidden rounded-md border border-[rgba(132,124,250,0.24)] bg-[#09081B] shadow-2xl md:grid-cols-12">
        <button
          type="button"
          onClick={onClose}
          aria-label="Бүтээгдэхүүний цонх хаах"
          className="absolute right-4 top-4 z-20 rounded-md border border-[rgba(132,124,250,0.22)] bg-[#050512]/90 p-2 text-[#F2F0FA] hover:border-[#8E82FA] cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        {/* Left Gallery */}
        <div className="flex flex-col border-b border-[rgba(132,124,250,0.16)] bg-[#060616] md:col-span-6 md:border-b-0 md:border-r">
          <GarmentVisual
            garmentType={product.garmentType}
            motifType={product.motifType}
            imageUrl={activePhotoUrl}
            alt={product.name}
            mode={viewMode}
            className="h-80 w-full md:h-[420px]"
          />

          {photos.length > 1 && viewMode === 'garment' && (
            <div className="flex items-center gap-2 overflow-x-auto border-t border-[rgba(132,124,250,0.14)] px-4 py-2.5">
              {photos.map((url, idx) => {
                const selected = idx === activePhotoIndex;
                return (
                  <button
                    key={`${url.slice(0, 32)}-${idx}`}
                    type="button"
                    onClick={() => setActivePhotoIndex(idx)}
                    aria-label={`${product.name} зураг ${idx + 1}`}
                    className={`h-14 w-14 shrink-0 overflow-hidden rounded border bg-[radial-gradient(circle_at_50%_46%,#322E6B_0%,#19173A_42%,#09091A_72%,#04040E_100%)] p-1 transition-all cursor-pointer ${
                      selected
                        ? 'border-[#8E82FA] ring-1 ring-[#8E82FA]'
                        : 'border-[rgba(132,124,250,0.22)] opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={url}
                      alt={`${product.name} ${idx + 1}`}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-contain"
                    />
                  </button>
                );
              })}
            </div>
          )}

          {photos.length === 0 && (
            <div className="flex items-center justify-between border-t border-[rgba(132,124,250,0.14)] px-4 py-3">
              <span className="text-xs text-[#9B9BC2]">Харах горим</span>
              <div className="flex items-center gap-1 rounded border border-[rgba(132,124,250,0.18)] bg-[#050512] p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode('garment')}
                  className={`rounded px-3 py-1 text-xs font-medium cursor-pointer ${
                    viewMode === 'garment' ? 'bg-[#8E82FA] text-[#04030D]' : 'text-[#9B9BC2] hover:text-[#F2F0FA]'
                  }`}
                >
                  Хувцас
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('motif')}
                  className={`rounded px-3 py-1 text-xs font-medium cursor-pointer ${
                    viewMode === 'motif' ? 'bg-[#8E82FA] text-[#04030D]' : 'text-[#9B9BC2] hover:text-[#F2F0FA]'
                  }`}
                >
                  Хром бэлгэдэл
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right Purchase Module */}
        <div className="flex flex-col justify-between p-6 md:col-span-6 md:p-8">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#9B9BC2]">
              <span>{getCategoryLabel(product.category, siteContent, categories)}</span>
            </div>
            <h2 id="pdp-title" className="font-display mt-2 text-2xl font-semibold text-[#F2F0FA]">
              {product.name}
            </h2>
            <p className="font-mono-data mt-3 text-xl font-semibold text-[#A9A0FF]">
              {formatCurrency(product.price)}
            </p>
            <p className="mt-4 text-sm leading-relaxed text-[#9B9BC2]">{product.description}</p>

            <div className="mt-5 grid grid-cols-2 gap-4 border-y border-[rgba(132,124,250,0.14)] py-4 text-xs">
              <div>
                <p className="text-[#9B9BC2]">{siteContent.productModalFabricLabel}</p>
                <p className="mt-1 font-medium text-[#F2F0FA]">{product.fabricSpec}</p>
              </div>
              <div>
                <p className="text-[#9B9BC2]">{siteContent.productModalStockLabel}</p>
                <p className="font-mono-data mt-1 font-medium text-[#F2F0FA]">
                  {outOfStock
                    ? siteContent.productOutOfStockLabel
                    : isUnlimited
                    ? 'Хязгааргүй (Захиалгаар хийнэ)'
                    : `${activeSize}: ${activeSizeStock} ш (Нийт ${totalStock} ${siteContent.productStockLeftSuffix})`}
                </p>
                {showRestockTimer && restockCountdown && (
                  <p className="mt-1.5 inline-flex items-center gap-1.5 rounded border border-[rgba(132,124,250,0.3)] bg-[#110F2E]/90 px-2 py-0.5 font-mono-data text-[11px] font-semibold text-[#C6C0FF]">
                    <Clock className="h-3 w-3 shrink-0 text-[#A9A0FF]" aria-hidden="true" />
                    <span>Дахин нөөцлөх: {formatRestockCountdown(restockCountdown)}</span>
                  </p>
                )}
              </div>
            </div>

            <div className="mt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-medium text-[#F2F0FA]">
                  {siteContent.productModalSizeLabel}
                  {matchedRecSize && product.sizes.includes(matchedRecSize) && (
                    <span className="ml-2 font-mono-data text-[#A9A0FF]">
                      (Танд тохирох: {matchedRecSize})
                    </span>
                  )}
                </p>
                {onOpenSizingPage && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenSizingPage();
                    }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#A9A0FF] hover:text-[#FFFFFF] hover:underline cursor-pointer"
                  >
                    <Ruler className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{siteContent.productModalCalcLinkLabel}</span>
                  </button>
                )}
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {product.sizes.map((size) => {
                  const selected = activeSize === size;
                  const sizeQty = getSizeStock(product, size);
                  const sizeEmpty = !isUnlimited && sizeQty <= 0;
                  const hasPerSize =
                    !isUnlimited &&
                    Boolean(product.sizeStock && Object.keys(product.sizeStock).length > 0);
                  return (
                    <button
                      key={size}
                      type="button"
                      disabled={sizeEmpty}
                      onClick={() => setSelectedSize(size)}
                      aria-pressed={selected}
                      className={`inline-flex min-w-[52px] items-center justify-center gap-1 rounded border px-3.5 py-2 font-mono-data text-xs font-semibold transition-colors ${
                        sizeEmpty
                          ? 'cursor-not-allowed border-[rgba(132,124,250,0.12)] bg-[#050512]/50 text-[#5C5C7F] line-through'
                          : selected
                          ? 'cursor-pointer border-[#B8B0FF] bg-[#8E82FA] text-[#04030D]'
                          : 'cursor-pointer border-[rgba(132,124,250,0.22)] bg-[#050512] text-[#F2F0FA] hover:border-[#8E82FA]'
                      }`}
                    >
                      <span>{size}</span>
                      {hasPerSize && (
                        <span
                          className={`text-[10px] ${
                            sizeEmpty
                              ? 'text-[#5C5C7F]'
                              : selected
                              ? 'text-[#04030D]/75'
                              : sizeQty <= 3
                              ? 'text-amber-300'
                              : 'text-[#8E8AB4]'
                          }`}
                        >
                          ({sizeQty})
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {resolvedChart && (
                <div className="mt-3 rounded border border-[rgba(132,124,250,0.18)] bg-[#060616]/90 px-3 py-2 text-[11px]">
                  <div className="flex flex-wrap items-center justify-between gap-1 text-[#9B9BC2]">
                    <span className="font-medium text-[#C6C0FF]">
                      {resolvedChart.isCustom ? 'Энэ загварын хэмжээ' : 'Ангиллын хэмжээ'} ({activeSize})
                    </span>
                    {resolvedChart.mode === 'accessories' ? (
                      <span className="font-mono-data text-[#F2F0FA]">
                        {resolvedChart.accessoryRange}
                      </span>
                    ) : resolvedChart.mode === 'bottoms' ? (
                      (() => {
                        const row = resolvedChart.bottomRows.find(
                          (r) => r.size.toUpperCase() === activeSize.toUpperCase()
                        );
                        if (!row) return null;
                        return (
                          <span className="font-mono-data text-[#F2F0FA]">
                            Өндөр {row.heightRange} · Жин {row.weightRange}
                          </span>
                        );
                      })()
                    ) : (
                      (() => {
                        const row = resolvedChart.topRows.find(
                          (r) => r.size.toUpperCase() === activeSize.toUpperCase()
                        );
                        if (!row) return null;
                        return (
                          <span className="font-mono-data text-[#F2F0FA]">
                            Өндөр {row.heightRange} · Жин {row.weightRange}
                          </span>
                        );
                      })()
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="mt-6 space-y-4">
            {/* Quantity Selector */}
            <div className="flex items-center justify-between gap-3 rounded-md border border-[rgba(132,124,250,0.2)] bg-[#060616]/90 px-3.5 py-2.5">
              <div>
                <p className="text-xs font-medium text-[#F2F0FA]">Тоо ширхэг</p>
                <p className="font-mono-data text-[11px] text-[#9B9BC2]">
                  {isUnlimited
                    ? `${activeSize} размер · Тоо хязгааргүй`
                    : activeSizeStock > 0
                    ? `${activeSize} размер: ${activeSizeStock}ш бэлэн`
                    : `${activeSize} размер дууссан`}
                </p>
              </div>
              <div className="inline-flex items-center rounded border border-[rgba(132,124,250,0.24)] bg-[#050512]">
                <button
                  type="button"
                  disabled={outOfStock || activeSizeStock <= 0 || safeQty <= 1}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Тоо ширхэг хасах"
                  className="px-3 py-2 text-[#C6C0FF] hover:bg-[#8E82FA]/15 hover:text-white disabled:cursor-not-allowed disabled:opacity-35 transition-colors cursor-pointer"
                >
                  <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <input
                  type="number"
                  aria-label="Худалдан авах тоо ширхэг"
                  min={1}
                  max={Math.max(1, activeSizeStock)}
                  disabled={outOfStock || activeSizeStock <= 0}
                  value={safeQty}
                  onChange={(e) => {
                    const parsed = Math.floor(Number(e.target.value) || 1);
                    setQuantity(Math.min(Math.max(1, activeSizeStock), Math.max(1, parsed)));
                  }}
                  className="font-mono-data w-12 bg-transparent py-1.5 text-center text-xs font-semibold text-[#F2F0FA] focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                />
                <button
                  type="button"
                  disabled={outOfStock || activeSizeStock <= 0 || safeQty >= activeSizeStock}
                  onClick={() => setQuantity((q) => Math.min(activeSizeStock, q + 1))}
                  aria-label="Тоо ширхэг нэмэх"
                  className="px-3 py-2 text-[#C6C0FF] hover:bg-[#8E82FA]/15 hover:text-white disabled:cursor-not-allowed disabled:opacity-35 transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div>
              <button
                type="button"
                disabled={outOfStock || activeSizeStock <= 0}
                onClick={() => {
                  onAddToBag(product, activeSize, safeQty);
                  onClose();
                }}
                className="w-full rounded-md bg-[#8E82FA] px-5 py-3 text-sm font-semibold text-[#04030D] hover:bg-[#B8B0FF] disabled:cursor-not-allowed disabled:opacity-40 transition-colors cursor-pointer"
              >
                {outOfStock || activeSizeStock <= 0
                  ? siteContent.productOutOfStockLabel
                  : `${activeSize}${safeQty > 1 ? ` × ${safeQty}` : ''} · ${siteContent.productAddBtn} — ${formatCurrency(product.price * safeQty)}`}
              </button>
              <p className="mt-3 text-center text-xs text-[#9B9BC2]">
                {siteContent.productModalDeliveryNote}
              </p>
              <p className="mt-1.5 text-center text-[11px] leading-relaxed text-[#A9A0FF]/90">
                {siteContent.noRefundPolicyTitle}: {siteContent.noRefundPolicyText}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
