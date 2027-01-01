import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Minus, Plus, Ruler, Scale, ShoppingBag, Sparkles } from 'lucide-react';
import type { Product, SiteContent, StoreCategory, StoreConfig } from '../types/store';
import {
  formatCurrency,
  getCategoryLabel,
  getSizeStock,
  hasVisibleText,
  recommendSize,
  recommendSizeForProduct,
  resolveProductSizeChart,
  resolveStoreSizeCharts,
} from '../utils/storeLogic';
import { MotifRenderer } from './ChromeMotifs';
import { EditableText, useVisualEditor } from './VisualTextEditor';

type ChartTab = 'product' | 'tops' | 'tees' | 'bottoms' | 'accessories';

interface SizingPageProps {
  siteContent: SiteContent;
  categories?: StoreCategory[];
  storeConfig?: Pick<StoreConfig, 'sizeCharts'>;
  products: Product[];
  heightCm: number;
  weightKg: number;
  onChangeHeight: (h: number) => void;
  onChangeWeight: (w: number) => void;
  onAddToBag: (product: Product, size: string, quantity?: number) => void;
  onInspectProduct: (product: Product) => void;
  onBackHome: () => void;
  onOpenCollectionPage: () => void;
}

export const SizingPage: React.FC<SizingPageProps> = ({
  siteContent,
  categories,
  storeConfig,
  products,
  heightCm,
  weightKg,
  onChangeHeight,
  onChangeWeight,
  onAddToBag,
  onInspectProduct,
  onBackHome,
  onOpenCollectionPage,
}) => {
  const { isEditMode, selectField } = useVisualEditor();
  const activeProducts = useMemo(() => products.filter((p) => p.active), [products]);
  const [selectedProductId, setSelectedProductId] = useState<string>(
    () => activeProducts[0]?.id ?? ''
  );
  const [chartTab, setChartTab] = useState<ChartTab>('tops');
  const [quantity, setQuantity] = useState<number>(1);

  const selectedProduct = useMemo(
    () => activeProducts.find((p) => p.id === selectedProductId) ?? activeProducts[0] ?? null,
    [activeProducts, selectedProductId]
  );

  const sizeCharts = useMemo(() => resolveStoreSizeCharts(storeConfig), [storeConfig]);

  const selectedProductChart = useMemo(
    () => (selectedProduct ? resolveProductSizeChart(selectedProduct, sizeCharts) : null),
    [selectedProduct, sizeCharts]
  );

  const productMatch = useMemo(() => {
    if (!selectedProduct) {
      const fallback = recommendSize(heightCm, weightKg, 'oversized', sizeCharts);
      return {
        recommendedSize: fallback.outOfRange ? 'Захиалгаар' : fallback.topSize,
        chartTab: 'tops' as const,
        isCustomChart: false,
        fitSummary: fallback.fitSummary,
        betweenNote: fallback.betweenNote,
        outOfRange: fallback.outOfRange,
        matchedTopRow: undefined,
        matchedBottomRow: undefined,
      };
    }
    return recommendSizeForProduct(selectedProduct, heightCm, weightKg, sizeCharts);
  }, [selectedProduct, heightCm, weightKg, sizeCharts]);

  useEffect(() => {
    if (selectedProduct) {
      setChartTab(productMatch.isCustomChart ? 'product' : productMatch.chartTab);
    }
  }, [selectedProduct?.id, productMatch.chartTab, productMatch.isCustomChart, selectedProduct]);

  const fallbackRec = recommendSize(heightCm, weightKg, 'oversized', sizeCharts);
  const showingCustomTops =
    chartTab === 'product' && selectedProductChart?.isCustom && selectedProductChart.mode === 'tops';
  const showingCustomBottoms =
    chartTab === 'product' && selectedProductChart?.isCustom && selectedProductChart.mode === 'bottoms';
  const showingCustomAccessory =
    chartTab === 'product' && selectedProductChart?.isCustom && selectedProductChart.mode === 'accessories';

  const activeTopRows = showingCustomTops
    ? selectedProductChart.topRows
    : chartTab === 'tees'
    ? sizeCharts.tees
    : sizeCharts.tops;

  const activeBottomRows = showingCustomBottoms ? selectedProductChart.bottomRows : sizeCharts.bottoms;

  const matchedTopRow = !productMatch.outOfRange
    ? productMatch.matchedTopRow ??
      (chartTab === 'tees'
        ? sizeCharts.tees.find((r) => r.size === productMatch.recommendedSize)
        : chartTab === 'tops'
        ? sizeCharts.tops.find((r) => r.size === productMatch.recommendedSize)
        : undefined)
    : undefined;
  const matchedBottomRow = !productMatch.outOfRange
    ? productMatch.matchedBottomRow ??
      (chartTab === 'bottoms'
        ? sizeCharts.bottoms.find((r) => r.size === productMatch.recommendedSize)
        : undefined)
    : undefined;

  const isUnlimitedStock = Boolean(selectedProduct?.unlimitedStock);
  const recommendedStock =
    selectedProduct && !productMatch.outOfRange
      ? isUnlimitedStock
        ? 100
        : getSizeStock(selectedProduct, productMatch.recommendedSize)
      : 0;

  useEffect(() => {
    setQuantity(1);
  }, [selectedProduct?.id, productMatch.recommendedSize]);

  const safeQty = recommendedStock > 0 ? Math.min(Math.max(1, quantity), recommendedStock) : 1;

  const hasBackHome = hasVisibleText(siteContent.sizingBackHomeLabel);
  const hasSizingBadge = hasVisibleText(siteContent.sizingBadge);
  const hasKicker = hasVisibleText(siteContent.sizingKicker);
  const hasTitle =
    hasVisibleText(siteContent.sizingTitle) || hasVisibleText(siteContent.sizingScript);

  return (
    <section className="mx-auto max-w-[1280px] px-6 py-10 lg:py-14">
      {(hasBackHome || hasSizingBadge) && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          {hasBackHome ? (
            <button
              type="button"
              onClick={(e) => {
                if (isEditMode) {
                  e.preventDefault();
                  selectField('sizingBackHomeLabel');
                  return;
                }
                onBackHome();
              }}
              className="inline-flex items-center gap-2 text-xs font-medium text-[#A4A4C8] hover:text-[#FFFFFF] transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <EditableText field="sizingBackHomeLabel" />
            </button>
          ) : (
            <span />
          )}
          <EditableText
            field="sizingBadge"
            className="font-mono-data text-xs text-[#A9A0FF]"
          />
        </div>
      )}

      {/* Page Header */}
      <div className="border-b border-[rgba(132,124,250,0.2)] pb-6">
        {hasKicker && (
          <div className="flex items-center gap-3">
            <EditableText
              as="p"
              field="sizingKicker"
              className="font-pixel text-[11px] tracking-[0.14em] text-[#A9A0FF]"
            />
            <div className="checker-strip h-2 w-12 opacity-65" aria-hidden="true" />
          </div>
        )}
        {hasTitle && (
          <h1 className="font-display mt-2 text-4xl font-semibold text-[#F2F0FA] sm:text-5xl">
            <EditableText field="sizingTitle" />{' '}
            <EditableText
              field="sizingScript"
              className="font-display italic font-semibold text-[#EFE0F7]"
            />
          </h1>
        )}
        <EditableText
          as="p"
          field="sizingSubtitle"
          className="mt-2 max-w-2xl text-sm text-[#A4A4C8]"
        />
      </div>

      {/* Height, Weight & Clothing Piece Selector */}
      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="reticle-frame cosmic-glass rounded-md border border-[rgba(132,124,250,0.24)] p-6 lg:col-span-7">
          <EditableText
            as="h2"
            field="sizingCalcTitle"
            className="text-base font-semibold text-[#F2F0FA]"
          />
          <EditableText
            as="p"
            field="sizingCalcSubtitle"
            className="mt-1 text-xs text-[#9B9BC2]"
          />

          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
            {/* Height Input */}
            <div className="rounded-md border border-[rgba(132,124,250,0.2)] bg-[#060616]/80 p-4">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="size-height-input"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F2F0FA]"
                >
                  <Ruler className="h-3.5 w-3.5 text-[#A9A0FF]" aria-hidden="true" />
                  <EditableText field="sizingHeightLabel" />
                </label>
                <span className="font-mono-data text-sm font-semibold text-[#A9A0FF]">
                  {heightCm} см
                </span>
              </div>
              <input
                id="size-height-input"
                type="number"
                min={100}
                max={250}
                value={heightCm || ''}
                onChange={(e) => onChangeHeight(Math.max(0, Math.min(260, Number(e.target.value) || 0)))}
                className="font-mono-data mt-3 w-full rounded border border-[rgba(132,124,250,0.22)] bg-[#050512] px-3 py-2 text-sm text-[#F2F0FA] focus:border-[#8E82FA] focus:outline-none"
              />
              <input
                type="range"
                aria-label="Өндөр гулсагч"
                min={140}
                max={215}
                value={Math.max(140, Math.min(215, heightCm))}
                onChange={(e) => onChangeHeight(Number(e.target.value))}
                className="mt-3 w-full accent-[#8E82FA] cursor-pointer"
              />
              <div className="mt-1 flex justify-between font-mono-data text-[10px] text-[#8282AE]">
                <span>140 см</span>
                <span>175 см</span>
                <span>215 см</span>
              </div>
            </div>

            {/* Weight Input */}
            <div className="rounded-md border border-[rgba(132,124,250,0.2)] bg-[#060616]/80 p-4">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="size-weight-input"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F2F0FA]"
                >
                  <Scale className="h-3.5 w-3.5 text-[#A9A0FF]" aria-hidden="true" />
                  <EditableText field="sizingWeightLabel" />
                </label>
                <span className="font-mono-data text-sm font-semibold text-[#A9A0FF]">
                  {weightKg} кг
                </span>
              </div>
              <input
                id="size-weight-input"
                type="number"
                min={25}
                max={200}
                value={weightKg || ''}
                onChange={(e) => onChangeWeight(Math.max(0, Math.min(250, Number(e.target.value) || 0)))}
                className="font-mono-data mt-3 w-full rounded border border-[rgba(132,124,250,0.22)] bg-[#050512] px-3 py-2 text-sm text-[#F2F0FA] focus:border-[#8E82FA] focus:outline-none"
              />
              <input
                type="range"
                aria-label="Жин гулсагч"
                min={35}
                max={135}
                value={Math.max(35, Math.min(135, weightKg))}
                onChange={(e) => onChangeWeight(Number(e.target.value))}
                className="mt-3 w-full accent-[#8E82FA] cursor-pointer"
              />
              <div className="mt-1 flex justify-between font-mono-data text-[10px] text-[#8282AE]">
                <span>35 кг</span>
                <span>75 кг</span>
                <span>135 кг</span>
              </div>
            </div>
          </div>

          {/* Clothing Piece Selector */}
          <div className="mt-6">
            <div className="flex items-center justify-between gap-2">
              <EditableText
                as="p"
                field="sizingGarmentPickTitle"
                className="text-xs font-medium text-[#F2F0FA]"
              />
              <span className="text-[11px] text-[#9B9BC2]">
                {activeProducts.length} загвар
              </span>
            </div>
            <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {activeProducts.map((product) => {
                const active = selectedProduct?.id === product.id;
                return (
                  <button
                    key={product.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedProductId(product.id)}
                    className={`flex items-center gap-3 rounded-md border p-2.5 text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-[#B8B0FF] bg-[#8E82FA]/18 text-[#F2F0FA] ring-1 ring-[#8E82FA]'
                        : 'border-[rgba(132,124,250,0.2)] bg-[#050512] text-[#F2F0FA] hover:border-[#8E82FA]'
                    }`}
                  >
                    <div className="flex h-12 w-11 shrink-0 items-center justify-center overflow-hidden rounded border border-[rgba(132,124,250,0.22)] bg-[radial-gradient(circle_at_50%_46%,#322E6B_0%,#19173A_42%,#09091A_72%,#04040E_100%)] p-1">
                      {product.imageUrl ? (
                        <img
                          src={product.imageUrl}
                          alt={product.name}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <MotifRenderer motifType={product.motifType} className="h-7 w-7" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate text-xs font-semibold text-[#F2F0FA]">
                          {product.name}
                        </p>
                        {product.customSizeChart && (
                          <span className="shrink-0 rounded border border-[#A9A0FF]/40 bg-[#5848F2]/25 px-1.5 py-0.5 text-[9px] font-semibold text-[#EFE0F7]">
                            Тусгай
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#9B9BC2]">
                        {getCategoryLabel(product.category, siteContent, categories)} ·{' '}
                        <span className="font-mono-data text-[#A9A0FF]">
                          {product.sizes.join(' / ')}
                        </span>
                      </p>
                    </div>
                    {active && (
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#8E82FA] text-[#04030D]">
                        <Check className="h-3 w-3" aria-hidden="true" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Live Matched Product Size Output */}
        <div className="cosmic-glass flex flex-col justify-between rounded-md border border-[rgba(132,124,250,0.3)] p-6 lg:col-span-5">
          <div>
            {hasVisibleText(siteContent.sizingResultKicker) && (
              <div className="flex items-center gap-2 text-[#A9A0FF]">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <EditableText
                  as="p"
                  field="sizingResultKicker"
                  className="font-pixel text-[10px] tracking-[0.14em]"
                />
              </div>
            )}

            {selectedProduct && (
              <div className="mt-4 flex items-center gap-3.5 rounded-md border border-[rgba(132,124,250,0.24)] bg-[#060616]/90 p-3.5">
                <div className="flex h-16 w-14 shrink-0 items-center justify-center overflow-hidden rounded border border-[rgba(132,124,250,0.22)] bg-[radial-gradient(circle_at_50%_46%,#322E6B_0%,#19173A_42%,#09091A_72%,#04040E_100%)] p-1">
                  {selectedProduct.imageUrl ? (
                    <img
                      src={selectedProduct.imageUrl}
                      alt={selectedProduct.name}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <MotifRenderer motifType={selectedProduct.motifType} className="h-9 w-9" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="text-[11px] text-[#A9A0FF]">
                      {getCategoryLabel(selectedProduct.category, siteContent, categories)}
                    </p>
                    <span className="rounded border border-[rgba(132,124,250,0.3)] bg-[#5848F2]/20 px-1.5 py-0.5 text-[10px] font-medium text-[#EFE0F7]">
                      {productMatch.isCustomChart
                        ? 'Тухайн загварын тусгай хэмжээ'
                        : 'Ангиллын хэмжээний хүснэгт'}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-sm font-semibold text-[#F2F0FA]">
                    {selectedProduct.name}
                  </p>
                  <p className="font-mono-data mt-0.5 text-xs text-[#9B9BC2]">
                    {formatCurrency(selectedProduct.price)}
                  </p>
                </div>
              </div>
            )}

            {productMatch.outOfRange ? (
              <div className="mt-4 rounded-md border border-amber-400/35 bg-[#120D24] p-5 text-center">
                <p className="text-xs font-medium text-amber-200">
                  Таны хэмжээ одоогоор бэлэн байхгүй байна
                </p>
                <p
                  data-testid="recommended-product-size"
                  className="font-display mt-2 bg-gradient-to-b from-[#FFFFFF] via-[#EFE0F7] to-[#A9A0FF] bg-clip-text text-3xl font-bold text-transparent sm:text-4xl"
                >
                  Тусгай захиалга
                </p>
                <p className="mt-2 text-xs text-[#C6C0FF]">
                  Манай хуудас руу холбогдож өөрийн хэмжээгээр захиалах боломжтой
                </p>
              </div>
            ) : (
              <div className="mt-4 rounded-md border border-[rgba(132,124,250,0.28)] bg-[#09081B] p-5 text-center">
                <EditableText
                  as="p"
                  field="sizingResultLabel"
                  className="text-[11px] text-[#9B9BC2]"
                />
                <p
                  data-testid="recommended-product-size"
                  className="font-display mt-2 bg-gradient-to-b from-[#FFFFFF] via-[#ECE9FF] to-[#8E82FA] bg-clip-text text-6xl font-bold text-transparent"
                >
                  {productMatch.recommendedSize}
                </p>
                {selectedProduct && (
                  <p className="mt-2 font-mono-data text-[11px] text-[#A9A0FF]">
                    Боломжит сонголт: {selectedProduct.sizes.join(' · ')}
                    {isUnlimitedStock
                      ? ` · ${productMatch.recommendedSize}: Хязгааргүй`
                      : recommendedStock > 0
                      ? ` · ${productMatch.recommendedSize}: ${recommendedStock}ш бэлэн`
                      : ` · ${productMatch.recommendedSize} хэмжээ дууссан`}
                  </p>
                )}
              </div>
            )}

            {(matchedTopRow || matchedBottomRow) && (() => {
              const matchedRow = matchedTopRow ?? matchedBottomRow!;
              return (
                <div className="mt-4 grid grid-cols-2 gap-2 text-center text-[11px]">
                  <div className="rounded border border-[rgba(132,124,250,0.18)] bg-[#060616] px-2 py-2">
                    <p className="text-[#9B9BC2]">Тохирох Өндөр</p>
                    <p className="font-mono-data mt-0.5 font-semibold text-[#F2F0FA]">
                      {matchedRow.heightRange}
                    </p>
                  </div>
                  <div className="rounded border border-[rgba(132,124,250,0.18)] bg-[#060616] px-2 py-2">
                    <p className="text-[#9B9BC2]">Тохирох Жин</p>
                    <p className="font-mono-data mt-0.5 font-semibold text-[#F2F0FA]">
                      {matchedRow.weightRange}
                    </p>
                  </div>
                </div>
              );
            })()}

            <p className="mt-4 text-sm leading-relaxed text-[#F2F0FA]">
              {productMatch.fitSummary}
            </p>

            {productMatch.betweenNote && !productMatch.outOfRange && (
              <div className="mt-3 rounded border border-[rgba(132,124,250,0.26)] bg-[#100F28] p-3 text-xs leading-relaxed text-[#C6C0FF]">
                {productMatch.betweenNote}
              </div>
            )}
          </div>

          <div className="mt-6 space-y-2.5 border-t border-[rgba(132,124,250,0.18)] pt-5">
            {productMatch.outOfRange ? (
              <>
                <a
                  href={siteContent.instagramUrl || 'https://instagram.com/zyvesque'}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => {
                    if (isEditMode) {
                      e.preventDefault();
                      selectField('instagramHandle');
                    }
                  }}
                  className="font-pixel inline-flex w-full items-center justify-center gap-2 rounded-md bg-gradient-to-r from-[#8477F6] via-[#988CFF] to-[#C2BAFF] px-5 py-3 text-xs font-semibold tracking-wide text-[#04030D] hover:from-[#ACA2FF] hover:to-[#EDE9FF] transition-all cursor-pointer"
                >
                  <span>
                    Манай хуудас руу холбогдож захиалах ({siteContent.instagramHandle || '@zyvesque'})
                  </span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </a>
                {selectedProduct && hasVisibleText(siteContent.sizingInspectBtn) && (
                  <button
                    type="button"
                    onClick={(e) => {
                      if (isEditMode) {
                        e.preventDefault();
                        selectField('sizingInspectBtn');
                        return;
                      }
                      onInspectProduct(selectedProduct);
                    }}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-[rgba(132,124,250,0.26)] px-4 py-2.5 text-xs font-medium text-[#F2F0FA] hover:border-[#8E82FA] transition-colors cursor-pointer"
                  >
                    <EditableText field="sizingInspectBtn" />
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </>
        ) : selectedProduct ? (
          <>
            {recommendedStock > 0 && (
              <div className="flex items-center justify-between gap-3 rounded-md border border-[rgba(132,124,250,0.2)] bg-[#060616]/90 px-3 py-2">
                <span className="text-xs font-medium text-[#F2F0FA]">
                  Тоо ширхэг{' '}
                  <span className="font-mono-data text-[11px] text-[#9B9BC2]">
                    ({isUnlimitedStock ? 'Хязгааргүй' : `бэлэн: ${recommendedStock}ш`})
                  </span>
                </span>
                <div className="inline-flex items-center rounded border border-[rgba(132,124,250,0.24)] bg-[#050512]">
                  <button
                    type="button"
                    disabled={safeQty <= 1}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Тоо ширхэг хасах"
                    className="px-2.5 py-1.5 text-[#C6C0FF] hover:bg-[#8E82FA]/15 hover:text-white disabled:cursor-not-allowed disabled:opacity-35 transition-colors cursor-pointer"
                  >
                    <Minus className="h-3 w-3" aria-hidden="true" />
                  </button>
                  <span className="font-mono-data min-w-[28px] text-center text-xs font-semibold text-[#F2F0FA]">
                    {safeQty}
                  </span>
                  <button
                    type="button"
                    disabled={safeQty >= recommendedStock}
                    onClick={() => setQuantity((q) => Math.min(recommendedStock, q + 1))}
                    aria-label="Тоо ширхэг нэмэх"
                    className="px-2.5 py-1.5 text-[#C6C0FF] hover:bg-[#8E82FA]/15 hover:text-white disabled:cursor-not-allowed disabled:opacity-35 transition-colors cursor-pointer"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
            {(recommendedStock > 0
              ? hasVisibleText(siteContent.sizingAddSizeCtaSuffix)
              : hasVisibleText(siteContent.productOutOfStockLabel)) && (
              <button
                type="button"
                disabled={!isEditMode && recommendedStock <= 0}
                onClick={(e) => {
                  if (isEditMode) {
                    e.preventDefault();
                    selectField(
                      recommendedStock > 0 ? 'sizingAddSizeCtaSuffix' : 'productOutOfStockLabel'
                    );
                    return;
                  }
                  onAddToBag(selectedProduct, productMatch.recommendedSize, safeQty);
                }}
                className="font-pixel inline-flex w-full items-center justify-center gap-2 rounded-md bg-gradient-to-r from-[#8477F6] via-[#988CFF] to-[#C2BAFF] px-5 py-3 text-xs font-semibold tracking-wide text-[#04030D] hover:from-[#ACA2FF] hover:to-[#EDE9FF] disabled:cursor-not-allowed disabled:opacity-40 transition-all cursor-pointer"
              >
                <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {recommendedStock > 0 ? (
                    <>
                      {productMatch.recommendedSize}
                      {safeQty > 1 ? ` × ${safeQty}` : ''}{' '}
                      <EditableText field="sizingAddSizeCtaSuffix" />
                    </>
                  ) : (
                    <>
                      {productMatch.recommendedSize} · <EditableText field="productOutOfStockLabel" />
                    </>
                  )}
                </span>
              </button>
            )}
            {hasVisibleText(siteContent.sizingInspectBtn) && (
              <button
                type="button"
                onClick={(e) => {
                  if (isEditMode) {
                    e.preventDefault();
                    selectField('sizingInspectBtn');
                    return;
                  }
                  onInspectProduct(selectedProduct);
                }}
                className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-[rgba(132,124,250,0.26)] px-4 py-2.5 text-xs font-medium text-[#F2F0FA] hover:border-[#8E82FA] transition-colors cursor-pointer"
              >
                <EditableText field="sizingInspectBtn" />
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </>
        ) : hasVisibleText(siteContent.heroPrimaryCta) ? (
          <button
            type="button"
            onClick={(e) => {
              if (isEditMode) {
                e.preventDefault();
                selectField('heroPrimaryCta');
                return;
              }
              onOpenCollectionPage();
            }}
            className="font-pixel inline-flex w-full items-center justify-center gap-2 rounded-md bg-gradient-to-r from-[#8477F6] via-[#988CFF] to-[#C2BAFF] px-5 py-3 text-xs font-semibold tracking-wide text-[#04030D] hover:from-[#ACA2FF] hover:to-[#EDE9FF] transition-all cursor-pointer"
          >
            <EditableText field="heroPrimaryCta" />
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>
    </div>
  </div>

  {/* Size Options & Measurement Table */}
  <div className="mt-12 rounded-md border border-[rgba(132,124,250,0.22)] bg-[#09081B] p-6">
    <div className="flex flex-col justify-between gap-4 border-b border-[rgba(132,124,250,0.16)] pb-5 sm:flex-row sm:items-end">
      <div>
        <EditableText
          as="p"
          field="sizingChartKicker"
          className="font-pixel text-[10px] tracking-[0.14em] text-[#A9A0FF]"
        />
        <EditableText
          as="h2"
          field="sizingChartTitle"
          className="font-display mt-1.5 text-2xl font-semibold text-[#F2F0FA]"
        />
      </div>

      {((selectedProductChart?.isCustom && selectedProduct) ||
        hasVisibleText(siteContent.sizingTabTops) ||
        hasVisibleText(siteContent.sizingTabTees) ||
        hasVisibleText(siteContent.sizingTabBottoms) ||
        hasVisibleText(siteContent.sizingTabAccessories)) && (
        <div
          role="tablist"
          aria-label="Хэмжээний хүснэгт сонгох"
          className="cosmic-panel flex flex-wrap gap-1 rounded-md border border-[rgba(132,124,250,0.22)] p-1"
        >
          {selectedProductChart?.isCustom && selectedProduct && (
            <button
              type="button"
              role="tab"
              aria-selected={chartTab === 'product'}
              onClick={() => setChartTab('product')}
              className={`rounded px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                chartTab === 'product'
                  ? 'bg-[#8E82FA] text-[#04030D]'
                  : 'text-[#EFE0F7] hover:text-[#FFFFFF]'
              }`}
            >
              {selectedProduct.name} (Тусгай)
            </button>
          )}
          {(
            [
              ['tops', 'sizingTabTops'],
              ['tees', 'sizingTabTees'],
              ['bottoms', 'sizingTabBottoms'],
              ['accessories', 'sizingTabAccessories'],
            ] as const
          )
            .filter(([, fieldKey]) => hasVisibleText(siteContent[fieldKey]))
            .map(([id, fieldKey]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={chartTab === id}
                onClick={(e) => {
                  if (isEditMode) {
                    e.preventDefault();
                    selectField(fieldKey);
                    return;
                  }
                  setChartTab(id);
                }}
                className={`rounded px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  chartTab === id
                    ? 'bg-[#8E82FA] text-[#04030D]'
                    : 'text-[#A4A4C8] hover:text-[#FFFFFF]'
                }`}
              >
                <EditableText field={fieldKey} />
              </button>
            ))}
        </div>
      )}
        </div>

        {(chartTab === 'tops' || chartTab === 'tees' || showingCustomTops) && (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[rgba(132,124,250,0.16)] bg-[#060616] text-[#9B9BC2]">
                  <th className="px-4 py-3 font-medium">Хэмжээ</th>
                  <th className="px-4 py-3 font-medium">Тохирох Өндөр</th>
                  <th className="px-4 py-3 font-medium">Тохирох Жин</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgba(132,124,250,0.1)]">
                {activeTopRows.map((row) => {
                  const isRec =
                    !productMatch.outOfRange &&
                    (showingCustomTops
                      ? row.size.toUpperCase() === productMatch.recommendedSize.toUpperCase()
                      : selectedProduct && !productMatch.isCustomChart && productMatch.chartTab === chartTab
                      ? row.size.toUpperCase() === productMatch.recommendedSize.toUpperCase()
                      : !fallbackRec.outOfRange && row.size === fallbackRec.topSize);
                  return (
                    <tr
                      key={row.size}
                      className={isRec ? 'bg-[#5848F2]/20' : 'hover:bg-[#100F28]'}
                    >
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2">
                          <span className="font-mono-data text-sm font-bold text-[#F2F0FA]">
                            {row.size}
                          </span>
                          {isRec && (
                            <span className="rounded bg-[#8E82FA] px-2 py-0.5 text-[10px] font-semibold text-[#04030D]">
                              Танд тохирох
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="font-mono-data px-4 py-3.5 text-[#F2F0FA]">{row.heightRange}</td>
                      <td className="font-mono-data px-4 py-3.5 text-[#F2F0FA]">{row.weightRange}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {(chartTab === 'bottoms' || showingCustomBottoms) && (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[rgba(132,124,250,0.16)] bg-[#060616] text-[#9B9BC2]">
                  <th className="px-4 py-3 font-medium">Хэмжээ</th>
                  <th className="px-4 py-3 font-medium">Тохирох Өндөр</th>
                  <th className="px-4 py-3 font-medium">Тохирох Жин</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgba(132,124,250,0.1)]">
                {activeBottomRows.map((row) => {
                  const isRec =
                    !productMatch.outOfRange &&
                    (showingCustomBottoms
                      ? row.size.toUpperCase() === productMatch.recommendedSize.toUpperCase()
                      : selectedProduct && !productMatch.isCustomChart && productMatch.chartTab === 'bottoms'
                      ? row.size.toUpperCase() === productMatch.recommendedSize.toUpperCase()
                      : !fallbackRec.outOfRange && row.size === fallbackRec.bottomSize);
                  return (
                    <tr
                      key={row.size}
                      className={isRec ? 'bg-[#5848F2]/20' : 'hover:bg-[#100F28]'}
                    >
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2">
                          <span className="font-mono-data text-sm font-bold text-[#F2F0FA]">
                            {row.size}
                          </span>
                          {isRec && (
                            <span className="rounded bg-[#8E82FA] px-2 py-0.5 text-[10px] font-semibold text-[#04030D]">
                              Танд тохирох
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="font-mono-data px-4 py-3.5 text-[#F2F0FA]">{row.heightRange}</td>
                      <td className="font-mono-data px-4 py-3.5 text-[#F2F0FA]">{row.weightRange}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {(chartTab === 'accessories' || showingCustomAccessory) && (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[rgba(132,124,250,0.16)] bg-[#060616] text-[#9B9BC2]">
                  <th className="px-4 py-3 font-medium">Хэмжээ</th>
                  <th className="px-4 py-3 font-medium">Тойрог (Тохируулга)</th>
                  <th className="px-4 py-3 font-medium">Тайлбар</th>
                </tr>
              </thead>
              <tbody>
                <tr className="bg-[#5848F2]/15">
                  <td className="font-mono-data px-4 py-4 text-sm font-bold text-[#F2F0FA]">
                    {showingCustomAccessory
                      ? selectedProductChart.accessorySizeLabel
                      : sizeCharts.accessorySizeLabel}
                  </td>
                  <td className="font-mono-data px-4 py-4 text-[#A9A0FF]">
                    {showingCustomAccessory
                      ? selectedProductChart.accessoryRange
                      : sizeCharts.accessoryRange}
                  </td>
                  <td className="px-4 py-4 text-[#F2F0FA]">
                    {showingCustomAccessory
                      ? selectedProductChart.accessoryNote
                      : sizeCharts.accessoryNote}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
};
