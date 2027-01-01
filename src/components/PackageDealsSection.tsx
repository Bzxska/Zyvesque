import React, { useMemo } from 'react';
import { ArrowRight, Layers, Sparkles } from 'lucide-react';
import type { Product, ProductBundle } from '../types/store';
import { evaluateBundle, formatCurrency } from '../utils/storeLogic';
import { MotifRenderer } from './ChromeMotifs';

interface PackageDealsSectionProps {
  bundles?: ProductBundle[];
  products: Product[];
  onSelectBundle: (bundle: ProductBundle) => void;
  compact?: boolean;
}

export const PackageDealsSection: React.FC<PackageDealsSectionProps> = ({
  bundles,
  products,
  onSelectBundle,
  compact = false,
}) => {
  const evaluated = useMemo(() => {
    if (!Array.isArray(bundles) || bundles.length === 0) return [];
    return bundles
      .filter((b) => b.active)
      .map((bundle) => evaluateBundle(bundle, products))
      .filter((entry) => entry.resolvedItems.length > 0);
  }, [bundles, products]);

  if (evaluated.length === 0) return null;

  return (
    <section
      id={compact ? 'collection-bundles' : 'bundles'}
      className={
        compact
          ? 'mt-8 mb-6'
          : 'mx-auto max-w-[1280px] px-4 py-10 sm:px-6 lg:py-12'
      }
    >
      <div className="flex flex-col justify-between gap-3 border-b border-[rgba(132,124,250,0.18)] pb-4 sm:flex-row sm:items-end">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="font-pixel inline-flex items-center gap-1.5 text-[11px] tracking-[0.14em] text-[#A9A0FF]">
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              БАГЦ САНАЛ
            </span>
            <div className="checker-strip h-2 w-10 opacity-60" aria-hidden="true" />
          </div>
          <h2
            className={`font-display mt-1.5 font-semibold text-[#F2F0FA] ${
              compact ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-3xl'
            }`}
          >
            Тусгай{' '}
            <span className="italic font-semibold text-[#EFE0F7]">
              Багцын Үнэ
            </span>
          </h2>
        </div>
        <p className="text-xs text-[#9B9BC2]">
          Сонгосон загваруудыг хамтад нь хямд үнээр аваарай
        </p>
      </div>

      <div
        className={`mt-6 grid grid-cols-1 gap-4 sm:gap-5 ${
          evaluated.length === 1
            ? 'md:grid-cols-1'
            : evaluated.length === 2
              ? 'md:grid-cols-2'
              : 'md:grid-cols-2 lg:grid-cols-3'
        }`}
      >
        {evaluated.map(({ bundle, resolvedItems, regularPrice, savingsAmount, savingsPct, available, unavailableReason }) => {
          const totalUnits = resolvedItems.reduce((sum, it) => sum + it.quantity, 0);
          const previewItems = resolvedItems.slice(0, 3);
          const isSingleWide = evaluated.length === 1;

          return (
            <article
              key={bundle.id}
              className={`cosmic-glass group flex flex-col overflow-hidden rounded-md border border-[rgba(132,124,250,0.28)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[rgba(169,160,255,0.58)] hover:shadow-[0_14px_36px_rgba(74,58,240,0.26)] ${
                isSingleWide ? 'md:flex-row' : ''
              }`}
            >
              {/* Visual Preview: custom image or crisp garment collage */}
              <button
                type="button"
                onClick={() => onSelectBundle(bundle)}
                aria-label={`${bundle.name} багц үзэх`}
                className={`relative flex shrink-0 items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_50%_46%,#322E6B_0%,#171535_48%,#080818_82%,#04040E_100%)] p-5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8E82FA] ${
                  isSingleWide
                    ? 'aspect-[16/10] w-full border-b border-[rgba(132,124,250,0.18)] md:aspect-auto md:w-[44%] md:border-b-0 md:border-r'
                    : 'aspect-[16/10] w-full border-b border-[rgba(132,124,250,0.18)]'
                }`}
              >
                {bundle.imageUrl ? (
                  <img
                    src={bundle.imageUrl}
                    alt={bundle.name}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center gap-2 sm:gap-3">
                    {previewItems.map(({ product, quantity }, idx) => (
                      <div
                        key={`${bundle.id}-${product.id}-${idx}`}
                        className="relative flex h-28 w-24 items-center justify-center overflow-hidden rounded-md border border-[rgba(169,160,255,0.26)] bg-[#0A0920]/90 p-2 shadow-xl transition-transform duration-300 group-hover:scale-[1.03] sm:h-32 sm:w-28"
                      >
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
                          <MotifRenderer motifType={product.motifType} className="h-14 w-14" />
                        )}
                        {quantity > 1 && (
                          <span className="font-mono-data absolute right-1 top-1 rounded bg-[#8E82FA] px-1.5 py-0.5 text-[10px] font-bold text-[#04030D]">
                            ×{quantity}
                          </span>
                        )}
                      </div>
                    ))}
                    {resolvedItems.length > 3 && (
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md border border-[rgba(169,160,255,0.3)] bg-[#141236] font-mono-data text-xs font-semibold text-[#C6C0FF]">
                        +{resolvedItems.length - 3}
                      </div>
                    )}
                  </div>
                )}

                {savingsPct > 0 && (
                  <span className="font-mono-data absolute left-3 top-3 inline-flex items-center gap-1 rounded bg-emerald-400/90 px-2 py-0.5 text-[11px] font-bold text-[#041008] shadow">
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                    -{savingsPct}%
                  </span>
                )}

                {!available && (
                  <span className="absolute right-3 top-3 rounded border border-rose-500/40 bg-[#1B0914]/90 px-2 py-0.5 text-[11px] font-semibold text-rose-300">
                    Үлдэгдэл дууссан
                  </span>
                )}
              </button>

              {/* Details */}
              <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#A9A0FF]">
                    <span className="font-mono-data">{totalUnits} бүтээгдэхүүн</span>
                    {bundle.featured && (
                      <span className="rounded border border-[rgba(132,124,250,0.35)] bg-[#8E82FA]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#EFE0F7]">
                        Онцлох багц
                      </span>
                    )}
                  </div>

                  <h3 className="font-display mt-1.5 text-lg font-semibold leading-snug text-[#F2F0FA] sm:text-xl">
                    <button
                      type="button"
                      onClick={() => onSelectBundle(bundle)}
                      className="text-left hover:text-[#A9A0FF] transition-colors cursor-pointer"
                    >
                      {bundle.name}
                    </button>
                  </h3>

                  {bundle.description && (
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#A4A4C8]">
                      {bundle.description}
                    </p>
                  )}

                  <ul className="mt-3 space-y-1 border-t border-[rgba(132,124,250,0.14)] pt-3 text-xs text-[#D5D2F0]">
                    {resolvedItems.map(({ product, quantity }) => (
                      <li key={product.id} className="flex items-center justify-between gap-2">
                        <span className="truncate">
                          <span className="font-mono-data mr-1.5 text-[#A9A0FF]">{quantity}×</span>
                          {product.name}
                        </span>
                        <span className="font-mono-data shrink-0 text-[11px] text-[#8A8AB4]">
                          {formatCurrency(product.price * quantity)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-4 flex flex-wrap items-end justify-between gap-3 border-t border-[rgba(132,124,250,0.16)] pt-3.5">
                  <div>
                    {regularPrice > bundle.bundlePrice && (
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono-data text-[#8E8EB4] line-through">
                          {formatCurrency(regularPrice)}
                        </span>
                        {savingsAmount > 0 && (
                          <span className="font-mono-data text-[11px] font-medium text-emerald-300">
                            Хэмнэлт {formatCurrency(savingsAmount)}
                          </span>
                        )}
                      </div>
                    )}
                    <p className="font-mono-data mt-0.5 text-xl font-bold text-[#F2F0FA]">
                      {formatCurrency(bundle.bundlePrice)}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={!available}
                    onClick={() => onSelectBundle(bundle)}
                    title={!available ? unavailableReason : undefined}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#8E82FA] px-4 py-2.5 text-xs font-semibold text-[#04030D] hover:bg-[#B8B0FF] disabled:cursor-not-allowed disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>{available ? 'Багц сонгох' : 'Дууссан'}</span>
                    {available && <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};
