import React, { useEffect, useState } from 'react';
import { ArrowRight, Flame, X } from 'lucide-react';
import type { SiteContent } from '../types/store';
import {
  computeDropCountdown,
  hasVisibleText,
  isDropBannerActive,
} from '../utils/storeLogic';

interface DropCountdownBannerProps {
  siteContent: SiteContent;
  onOpenCollectionPage: () => void;
}

function padTwo(value: number): string {
  return String(Math.max(0, Math.floor(value))).padStart(2, '0');
}

export const DropCountdownBanner: React.FC<DropCountdownBannerProps> = ({
  siteContent,
  onOpenCollectionPage,
}) => {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [dismissed, setDismissed] = useState(false);

  const active = isDropBannerActive(siteContent);

  useEffect(() => {
    if (!active) return;
    setDismissed(false);
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [active, siteContent.dropBannerTargetIso]);

  if (!active || dismissed) return null;

  const countdown = computeDropCountdown(siteContent.dropBannerTargetIso, nowMs);
  const badgeText = siteContent.dropBannerBadge.trim();
  const titleText = countdown.valid && countdown.expired
    ? siteContent.dropBannerExpiredText.trim() || siteContent.dropBannerTitle.trim()
    : siteContent.dropBannerTitle.trim();
  const ctaText = siteContent.dropBannerCtaLabel.trim();

  if (!badgeText && !titleText && !countdown.valid) return null;

  return (
    <div
      role="region"
      aria-label="Хязгаарлагдмал нээлтийн тоолуур"
      className="relative z-40 border-b border-[rgba(148,140,255,0.34)] bg-gradient-to-r from-[#090720] via-[#171244] to-[#090720] text-[#F2F0FA]"
    >
      <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-center gap-x-4 gap-y-2 px-9 py-2.5 text-xs sm:justify-between sm:px-10">
        {/* Left: Badge + Headline */}
        <div className="flex flex-wrap items-center justify-center gap-2 text-center sm:justify-start sm:text-left">
          {hasVisibleText(badgeText) && (
            <span className="inline-flex items-center gap-1.5 rounded border border-[#A9A0FF]/45 bg-[#5848F2]/28 px-2 py-0.5 font-pixel text-[10px] tracking-[0.12em] text-[#EFE0F7]">
              <Flame className="h-3 w-3 text-[#C2BAFF]" aria-hidden="true" />
              <span>{badgeText}</span>
            </span>
          )}
          {hasVisibleText(titleText) && (
            <p className="text-xs font-medium text-[#ECE9FF] sm:text-[13px]">{titleText}</p>
          )}
        </div>

        {/* Right: Live Countdown Digits + Optional CTA */}
        <div className="flex flex-wrap items-center justify-center gap-3">
          {countdown.valid && !countdown.expired && (
            <div
              aria-live="off"
              className="inline-flex items-center gap-1.5 font-mono-data"
            >
              {(
                [
                  [countdown.days, 'өдөр'],
                  [countdown.hours, 'цаг'],
                  [countdown.minutes, 'мин'],
                  [countdown.seconds, 'сек'],
                ] as const
              ).map(([num, unit], idx) => (
                <React.Fragment key={unit}>
                  {idx > 0 && (
                    <span className="text-[#8E82FA] font-bold" aria-hidden="true">
                      :
                    </span>
                  )}
                  <div className="inline-flex items-baseline gap-1 rounded border border-[rgba(148,140,255,0.32)] bg-[#050414]/90 px-2 py-1 shadow-[0_0_12px_rgba(88,72,242,0.22)]">
                    <span className="tabular-nums text-xs font-bold text-white sm:text-sm">
                      {padTwo(num)}
                    </span>
                    <span className="text-[10px] text-[#A9A0FF]">{unit}</span>
                  </div>
                </React.Fragment>
              ))}
            </div>
          )}

          {hasVisibleText(ctaText) && (
            <button
              type="button"
              onClick={onOpenCollectionPage}
              className="inline-flex items-center gap-1 rounded border border-[#B8B0FF]/55 bg-[#8E82FA]/22 px-3 py-1 text-[11px] font-semibold text-[#F6F4FF] hover:bg-[#8E82FA] hover:text-[#04030D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{ctaText}</span>
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label="Тоолуурын баннер хаах"
        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#A4A4C8] hover:text-white transition-colors cursor-pointer"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
};
