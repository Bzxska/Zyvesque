import React from 'react';
import { Check, Landmark, ShieldAlert, ShieldCheck, ShoppingBag, Truck } from 'lucide-react';
import type { SiteContent, StoreConfig } from '../types/store';

interface LookbookSectionProps {
  siteContent: SiteContent;
  storeConfig: StoreConfig;
}

export const LookbookSection: React.FC<LookbookSectionProps> = ({
  siteContent,
  storeConfig,
}) => {
  return (
    <section
      id="lookbook"
      className="border-t border-[rgba(132,124,250,0.18)] bg-[#040412]/50 backdrop-blur-sm"
    >
      <div className="mx-auto max-w-[1280px] px-6 py-16">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          {/* Left: Editable Buying Guide Steps */}
          <div className="lg:col-span-5">
            <p className="font-pixel text-[11px] tracking-[0.14em] text-[#C6C0FF]">
              {siteContent.lookbookKicker}
            </p>
            <h2 className="font-display text-balance mt-3 text-3xl font-semibold text-[#F2F0FA]">
              {siteContent.lookbookTitle}{' '}
              <span className="font-display italic font-semibold text-[#EFE0F7]">
                {siteContent.lookbookScript}
              </span>
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-[#A4A4C8]">
              {siteContent.lookbookIntro}
            </p>

            <ol className="mt-8 space-y-5 border-t border-[rgba(132,124,250,0.18)] pt-6">
              <li>
                <p className="text-sm font-semibold text-[#F2F0FA]">
                  {siteContent.lookbookStep1Title}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#A4A4C8]">
                  {siteContent.lookbookStep1Body}
                </p>
              </li>
              <li>
                <p className="text-sm font-semibold text-[#F2F0FA]">
                  {siteContent.lookbookStep2Title}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#A4A4C8]">
                  {siteContent.lookbookStep2Body}
                </p>
              </li>
              <li>
                <p className="text-sm font-semibold text-[#F2F0FA]">
                  {siteContent.lookbookStep3Title}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#A4A4C8]">
                  {siteContent.lookbookStep3Body}
                </p>
              </li>
            </ol>
          </div>

          {/* Right: Visual 3-Step Buying Flow Cards */}
          <div className="grid grid-cols-12 gap-4 lg:col-span-7">
            {/* Step 02 Featured Card: Bank Transfer + Name & Phone Memo */}
            <div className="cosmic-glass col-span-12 flex flex-col justify-between rounded-md border border-[rgba(132,124,250,0.28)] p-6 sm:col-span-7">
              <div className="flex items-center justify-between gap-2">
                <span className="font-pixel text-[10px] tracking-widest text-[#C6C0FF]">
                  {siteContent.guideStep2Badge}
                </span>
                <Landmark className="h-4 w-4 text-[#A9A0FF]" aria-hidden="true" />
              </div>

              <div className="my-5 space-y-3">
                <div className="rounded border border-[rgba(132,124,250,0.22)] bg-[#060616]/90 p-3.5 text-xs">
                  <div className="flex items-center justify-between text-[#9B9BC2]">
                    <span>{siteContent.guideStep2BankLabel}</span>
                    <span className="font-semibold text-[#F2F0FA]">{storeConfig.bankName}</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[#9B9BC2]">
                    <span>{siteContent.guideStep2AccountLabel}</span>
                    <span className="font-mono-data font-semibold text-[#A9A0FF]">
                      {storeConfig.accountNumber}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[#9B9BC2]">
                    <span>{siteContent.guideStep2HolderLabel}</span>
                    <span className="font-medium text-[#F2F0FA]">{storeConfig.accountHolder}</span>
                  </div>
                </div>

                <div className="rounded border border-amber-400/35 bg-amber-500/10 p-3.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                    {siteContent.guideStep2MemoTitle}
                  </p>
                  <div className="mt-2 flex items-center justify-between rounded border border-amber-400/25 bg-[#050512]/85 px-3 py-2">
                    <span className="font-mono-data text-xs font-semibold text-[#F2F0FA]">
                      {siteContent.guideStep2MemoExample}
                    </span>
                  </div>
                  <p className="mt-2 text-[11px] leading-relaxed text-amber-100/80">
                    {siteContent.guideStep2MemoHint}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-[rgba(132,124,250,0.18)] pt-3 text-xs">
                <span className="font-medium text-[#F2F0FA]">{siteContent.guideStep2FooterLeft}</span>
                <span className="font-mono-data text-[#A9A0FF]">{siteContent.guideStep2FooterRight}</span>
              </div>
            </div>

            {/* Step 01 & Step 03 Stacked Cards */}
            <div className="col-span-12 grid grid-rows-2 gap-4 sm:col-span-5">
              {/* Step 01: Pick Product & Size */}
              <div className="cosmic-panel flex flex-col justify-between rounded-md border border-[rgba(132,124,250,0.22)] p-5">
                <div className="flex items-center justify-between">
                  <span className="font-pixel text-[10px] tracking-widest text-[#C6C0FF]">
                    {siteContent.guideStep1Badge}
                  </span>
                  <ShoppingBag className="h-4 w-4 text-[#A9A0FF]" aria-hidden="true" />
                </div>

                <div className="my-3">
                  <p className="font-display text-base font-semibold text-[#F2F0FA]">
                    {siteContent.guideStep1CardTitle}
                  </p>
                  <div className="mt-2.5 flex items-center gap-1.5">
                    {['S', 'M', 'L', 'XL'].map((size) => (
                      <span
                        key={size}
                        className={`font-mono-data rounded border px-2.5 py-1 text-[11px] font-semibold ${
                          size === 'L'
                            ? 'border-[#B8B0FF] bg-[#8E82FA] text-[#04030D]'
                            : 'border-[rgba(132,124,250,0.22)] bg-[#050512] text-[#9B9BC2]'
                        }`}
                      >
                        {size}
                      </span>
                    ))}
                  </div>
                </div>

                <p className="text-[11px] leading-relaxed text-[#A4A4C8]">
                  {siteContent.guideStep1CardNote}
                </p>
              </div>

              {/* Step 03: Verify & Dispatch */}
              <div className="cosmic-panel flex flex-col justify-between rounded-md border border-[rgba(132,124,250,0.22)] p-5">
                <div className="flex items-center justify-between">
                  <span className="font-pixel text-[10px] tracking-widest text-[#C6C0FF]">
                    {siteContent.guideStep3Badge}
                  </span>
                  <Truck className="h-4 w-4 text-[#A9A0FF]" aria-hidden="true" />
                </div>

                <div className="my-3 space-y-2">
                  <div className="flex items-center gap-2 text-xs text-[#E2E0F5]">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300">
                      <Check className="h-3 w-3" aria-hidden="true" />
                    </span>
                    <span>{siteContent.guideStep3Check1}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-[#E2E0F5]">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#8E82FA]/20 text-[#C6C0FF]">
                      <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                    </span>
                    <span>{siteContent.guideStep3Check2}</span>
                  </div>
                </div>

                <p className="text-[11px] leading-relaxed text-[#A4A4C8]">
                  {siteContent.guideStep3CardNote}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* No Refund Policy Notice */}
        <div className="cosmic-panel mt-8 flex flex-col gap-2 rounded-md border border-[rgba(132,124,250,0.24)] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="h-4 w-4 shrink-0 text-[#A9A0FF]" aria-hidden="true" />
            <span className="text-xs font-semibold text-[#EFE0F7]">
              {siteContent.noRefundPolicyTitle}
            </span>
          </div>
          <p className="text-xs leading-relaxed text-[#A4A4C8] sm:max-w-2xl sm:text-right">
            {siteContent.noRefundPolicyText}
          </p>
        </div>
      </div>
    </section>
  );
};
