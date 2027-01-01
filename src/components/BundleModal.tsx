import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Check, Layers, Sparkles, X } from 'lucide-react';
import type { Product, ProductBundle } from '../types/store';
import {
  evaluateBundle,
  formatCurrency,
  getFirstAvailableSize,
  getSizeStock,
} from '../utils/storeLogic';
import { MotifRenderer } from './ChromeMotifs';

interface BundleModalProps {
  bundle: ProductBundle | null;
  products: Product[];
  recommendedTopSize?: string;
  recommendedBottomSize?: string;
  onClose: () => void;
  onAddBundleToBag: (
    bundle: ProductBundle,
    selections: Array<{ product: Product; size: string; quantity: number }>
  ) => void;
}

export const BundleModal: React.FC<BundleModalProps> = ({
  bundle,
  products,
  recommendedTopSize,
  recommendedBottomSize,
  onClose,
  onAddBundleToBag,
}) => {
  const [selectedSizes, setSelectedSizes] = useState<Record<string, string>>({});

  const evaluation = useMemo(
    () => (bundle ? evaluateBundle(bundle, products) : null),
    [bundle, products]
  );

  useEffect(() => {
    if (!bundle || !evaluation) {
      setSelectedSizes({});
      return;
    }
    const defaults: Record<string, string> = {};
    for (const { product, quantity } of evaluation.resolvedItems) {
      const preferred =
        product.category === 'Bottoms' || product.garmentType === 'cargo'
          ? recommendedBottomSize
          : recommendedTopSize;
      const firstValid = product.unlimitedStock
        ? preferred && product.sizes.includes(preferred)
          ? preferred
          : product.sizes[0] ?? 'OS'
        : product.sizes.find((s) => getSizeStock(product, s) >= quantity) ??
          getFirstAvailableSize(product, preferred);
      defaults[product.id] = firstValid;
    }
    setSelectedSizes(defaults);
  }, [bundle?.id, evaluation?.resolvedItems.length, recommendedTopSize, recommendedBottomSize]);

  if (!bundle || !evaluation) return null;

  const selectionIssues: string[] = [];
  for (const { product, quantity } of evaluation.resolvedItems) {
    const size = selectedSizes[product.id] ?? product.sizes[0] ?? 'OS';
    if (!product.active) {
      selectionIssues.push(`«${product.name}» одоогоор идэвхгүй байна.`);
    } else if (!product.unlimitedStock) {
      const avail = getSizeStock(product, size);
      if (avail < quantity) {
        selectionIssues.push(
          avail <= 0
            ? `«${product.name}» (${size}) дууссан байна — өөр размер сонгоно уу.`
            : `«${product.name}» (${size}) үлдэгдэл ердөө ${avail}ш байна (багцад ${quantity}ш хэрэгтэй).`
        );
      }
    }
  }

  const canAdd =
    evaluation.available &&
    evaluation.resolvedItems.length > 0 &&
    selectionIssues.length === 0;

  const handleConfirm = () => {
    if (!canAdd) return;
    const selections = evaluation.resolvedItems.map(({ product, quantity }) => ({
      product,
      size: selectedSizes[product.id] ?? getFirstAvailableSize(product),
      quantity,
    }));
    onAddBundleToBag(bundle, selections);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="bundle-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-md border border-[rgba(132,124,250,0.3)] bg-[#09081B] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[rgba(132,124,250,0.16)] px-6 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-pixel inline-flex items-center gap-1.5 text-[10px] tracking-[0.14em] text-[#A9A0FF]">
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                БАГЦ САНАЛ
              </span>
              {evaluation.savingsPct > 0 && (
                <span className="font-mono-data inline-flex items-center gap-1 rounded bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  -{evaluation.savingsPct}%
                </span>
              )}
            </div>
            <h2
              id="bundle-modal-title"
              className="font-display mt-1 text-xl font-semibold text-[#F2F0FA] sm:text-2xl"
            >
              {bundle.name}
            </h2>
            {bundle.description && (
              <p className="mt-1 text-xs leading-relaxed text-[#9B9BC2]">
                {bundle.description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Багцын цонх хаах"
            className="rounded p-1.5 text-[#9B9BC2] hover:text-[#F2F0FA] cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Member Items & Size Selectors */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          <p className="text-xs text-[#A4A4C8]">
            Багцад орсон хувцас бүрийн өөрт тохирох хэмжээг сонгоно уу:
          </p>

          {evaluation.resolvedItems.map(({ product, quantity }) => {
            const currentSize = selectedSizes[product.id] ?? product.sizes[0] ?? 'OS';
            const sizes = product.sizes.length > 0 ? product.sizes : ['OS'];
            const isUnlimited = Boolean(product.unlimitedStock);

            return (
              <div
                key={product.id}
                className="flex flex-col gap-3 rounded-md border border-[rgba(132,124,250,0.2)] bg-[#050512] p-4 sm:flex-row sm:items-center"
              >
                <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded border border-[rgba(132,124,250,0.22)] bg-[radial-gradient(circle_at_50%_46%,#322E6B_0%,#19173A_48%,#09091A_80%,#04040E_100%)] p-1.5">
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
                    <MotifRenderer motifType={product.motifType} className="h-12 w-12" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#F2F0FA]">
                        {quantity > 1 && (
                          <span className="font-mono-data mr-1.5 text-[#A9A0FF]">
                            {quantity}×
                          </span>
                        )}
                        {product.name}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#8E8EB4]">
                        {product.fabricSpec}
                      </p>
                    </div>
                    <span className="font-mono-data text-xs text-[#9B9BC2] line-through">
                      {formatCurrency(product.price * quantity)}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    {sizes.map((size) => {
                      const avail = isUnlimited ? Number.MAX_SAFE_INTEGER : getSizeStock(product, size);
                      const disabled = !isUnlimited && avail < quantity;
                      const active = currentSize === size;
                      return (
                        <button
                          key={size}
                          type="button"
                          disabled={disabled}
                          onClick={() =>
                            setSelectedSizes((prev) => ({ ...prev, [product.id]: size }))
                          }
                          className={`inline-flex items-center gap-1 rounded border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-35 ${
                            active
                              ? 'border-[#B8B0FF] bg-[#8E82FA] font-semibold text-[#04030D]'
                              : 'border-[rgba(132,124,250,0.24)] bg-[#0A0920] text-[#D8D4F2] hover:border-[#A9A0FF]'
                          }`}
                        >
                          {active && <Check className="h-3 w-3" aria-hidden="true" />}
                          <span>{size}</span>
                        </button>
                      );
                    })}
                    {!isUnlimited && (
                      <span className="ml-1 font-mono-data text-[10px] text-[#8E8EB4]">
                        ({getSizeStock(product, currentSize)}ш үлдсэн)
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {(!evaluation.available || selectionIssues.length > 0) && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded border border-amber-500/35 bg-amber-950/25 px-3.5 py-2.5 text-xs text-amber-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
              <div className="space-y-0.5">
                {evaluation.unavailableReason && <p>{evaluation.unavailableReason}</p>}
                {selectionIssues.map((issue) => (
                  <p key={issue}>{issue}</p>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-[rgba(132,124,250,0.18)] bg-[#060614] px-6 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              {evaluation.regularPrice > bundle.bundlePrice && (
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-mono-data text-[#8E8EB4] line-through">
                    {formatCurrency(evaluation.regularPrice)}
                  </span>
                  <span className="font-mono-data font-medium text-emerald-300">
                    Хэмнэлт: {formatCurrency(evaluation.savingsAmount)}
                  </span>
                </div>
              )}
              <p className="font-mono-data text-xl font-bold text-[#F2F0FA]">
                {formatCurrency(bundle.bundlePrice)}
              </p>
            </div>

            <button
              type="button"
              disabled={!canAdd}
              onClick={handleConfirm}
              className="inline-flex items-center justify-center gap-2 rounded-md bg-[#8E82FA] px-5 py-3 text-xs font-semibold text-[#04030D] hover:bg-[#B8B0FF] disabled:cursor-not-allowed disabled:opacity-45 transition-colors cursor-pointer"
            >
              <Layers className="h-4 w-4" aria-hidden="true" />
              <span>Багцаар сагсанд нэмэх</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
