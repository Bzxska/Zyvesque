import React from 'react';
import { Check, Landmark, ShieldAlert, ShieldCheck, ShoppingBag, Truck } from 'lucide-react';
import type { SiteContent, StoreConfig } from '../types/store';
import { hasVisibleText } from '../utils/storeLogic';
import {
  ChromeChainStarMotif,
  ChromeSpikeStar,
  FluidIridescentWave,
  LiquidOrbEmblem,
  ReticleCrest,
  WireframeEyeGlyph,
} from './ChromeMotifs';
import { EditableText } from './VisualTextEditor';

interface LookbookSectionProps {
  siteContent: SiteContent;
  storeConfig: StoreConfig;
}

export const LookbookSection: React.FC<LookbookSectionProps> = ({
  siteContent,
  storeConfig,
}) => {
  const hasLookbookTitle =
    hasVisibleText(siteContent.lookbookTitle) || hasVisibleText(siteContent.lookbookScript);
  const hasStep2BankRows =
    hasVisibleText(siteContent.guideStep2BankLabel) ||
    hasVisibleText(siteContent.guideStep2AccountLabel) ||
    hasVisibleText(siteContent.guideStep2HolderLabel);
  const hasStep2MemoBox =
    hasVisibleText(siteContent.guideStep2MemoTitle) ||
    hasVisibleText(siteContent.guideStep2MemoExample) ||
    hasVisibleText(siteContent.guideStep2MemoHint);
  const hasStep2Footer =
    hasVisibleText(siteContent.guideStep2FooterLeft) ||
    hasVisibleText(siteContent.guideStep2FooterRight);
  const hasStep2Card =
    hasVisibleText(siteContent.guideStep2Badge) ||
    hasStep2BankRows ||
    hasStep2MemoBox ||
    hasStep2Footer;

  const hasStep1Card =
    hasVisibleText(siteContent.guideStep1Badge) ||
    hasVisibleText(siteContent.guideStep1CardTitle) ||
    hasVisibleText(siteContent.guideStep1CardNote);
  const hasStep3Card =
    hasVisibleText(siteContent.guideStep3Badge) ||
    hasVisibleText(siteContent.guideStep3Check1) ||
    hasVisibleText(siteContent.guideStep3Check2) ||
    hasVisibleText(siteContent.guideStep3CardNote);

  const hasPolicyCard1 =
    hasVisibleText(siteContent.returnPolicyEligibilityTitle) ||
    hasVisibleText(siteContent.returnPolicyEligibilityBody);
  const hasPolicyCard2 =
    hasVisibleText(siteContent.returnPolicyNonReturnableTitle) ||
    hasVisibleText(siteContent.returnPolicyNonReturnableBody);
  const hasPolicyCard3 =
    hasVisibleText(siteContent.returnPolicyContactTitle) ||
    hasVisibleText(siteContent.returnPolicyContactBody);
  const hasPolicyTitle = hasVisibleText(siteContent.noRefundPolicyTitle);
  const hasReturnPolicySection =
    hasPolicyTitle || hasPolicyCard1 || hasPolicyCard2 || hasPolicyCard3;

  return (
    <section
      id="lookbook"
      className="border-t border-[rgba(132,124,250,0.18)] bg-[#040412]/50 backdrop-blur-sm"
    >
      <div className="mx-auto max-w-[1280px] px-6 py-16">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          {/* Left: Editable Buying Guide Steps */}
          <div className="lg:col-span-5">
            <EditableText
              as="p"
              field="lookbookKicker"
              className="font-pixel text-[11px] tracking-[0.14em] text-[#C6C0FF]"
            />
            {hasLookbookTitle && (
              <h2 className="font-display text-balance mt-3 text-3xl font-semibold text-[#F2F0FA]">
                <EditableText field="lookbookTitle" />{' '}
                <EditableText
                  field="lookbookScript"
                  className="font-display italic font-semibold text-[#EFE0F7]"
                />
              </h2>
            )}
            <EditableText
              as="p"
              field="lookbookIntro"
              className="mt-4 text-sm leading-relaxed text-[#A4A4C8]"
            />

            {/* Visual Sculptural Chrome Composition with Rural Delivery Notice */}
            <div className="reticle-frame cosmic-glass relative mt-7 flex min-h-[260px] flex-col items-center justify-between overflow-hidden rounded-md border border-[rgba(132,124,250,0.22)] bg-[radial-gradient(circle_at_50%_54%,rgba(88,72,242,0.24),rgba(7,6,22,0.88)_72%)] px-6 pt-4 pb-6">
              {/* Top notice */}
              {hasVisibleText(siteContent.lookbookRuralNotice) && (
                <div className="relative z-10 flex w-full items-center justify-center gap-2 border-b border-[rgba(132,124,250,0.16)] pb-3">
                  <Truck className="h-3.5 w-3.5 shrink-0 text-[#A9A0FF]" aria-hidden="true" />
                  <EditableText
                    as="p"
                    field="lookbookRuralNotice"
                    className="text-xs font-semibold tracking-wide text-[#EFE0F7]"
                  />
                </div>
              )}

              {/* Subtle perspective wireframe grid floor */}
              <div aria-hidden="true" className="y2k-perspective-grid pointer-events-none absolute inset-x-0 bottom-0 h-28 opacity-25" />

              {/* Orbital concentric rings */}
              <svg
                viewBox="0 0 360 220"
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full opacity-65"
              >
                <ellipse
                  cx="180"
                  cy="118"
                  rx="148"
                  ry="48"
                  transform="rotate(-14 180 118)"
                  fill="none"
                  stroke="#8E82FA"
                  strokeOpacity="0.38"
                  strokeWidth="1"
                  strokeDasharray="4 6"
                />
                <ellipse
                  cx="180"
                  cy="118"
                  rx="116"
                  ry="82"
                  transform="rotate(18 180 118)"
                  fill="none"
                  stroke="#EFE0F7"
                  strokeOpacity="0.22"
                  strokeWidth="1"
                />
                <circle
                  cx="62"
                  cy="54"
                  r="2"
                  fill="#EFE0F7"
                  opacity="0.7"
                />
                <circle
                  cx="306"
                  cy="176"
                  r="2.5"
                  fill="#A9A0FF"
                  opacity="0.75"
                />
              </svg>

              {/* Floating chrome artifact objects */}
              <div aria-hidden="true" className="relative z-10 my-4 flex w-full items-center justify-between gap-3 px-2 sm:px-4">
                <div className="flex flex-col items-center gap-4">
                  <div className="y2k-float-slow flex h-16 w-16 items-center justify-center rounded-full border border-[rgba(132,124,250,0.28)] bg-[#060616]/80 p-2 shadow-[0_8px_24px_rgba(60,44,224,0.32)]">
                    <ChromeSpikeStar className="h-11 w-11" />
                  </div>
                  <WireframeEyeGlyph className="h-5 w-11 text-[#A9A0FF]/70" />
                </div>

                <div className="relative flex items-center justify-center">
                  <div className="y2k-orbit-slow pointer-events-none absolute h-40 w-40 rounded-full border border-dashed border-[#A9A0FF]/35" />
                  <div className="y2k-orbit-reverse pointer-events-none absolute h-32 w-32 rounded-full border border-[#5848F2]/40" />
                  <div className="relative flex h-28 w-28 items-center justify-center rounded-full border border-[rgba(169,160,255,0.35)] bg-[#070618]/90 p-2 shadow-[0_0_40px_rgba(88,72,242,0.45)]">
                    <LiquidOrbEmblem className="h-24 w-24" />
                  </div>
                </div>

                <div className="flex flex-col items-center gap-4">
                  <div className="y2k-float-slow flex h-16 w-16 items-center justify-center rounded-full border border-[rgba(132,124,250,0.28)] bg-[#060616]/80 p-2 shadow-[0_8px_24px_rgba(60,44,224,0.32)]">
                    <ChromeChainStarMotif className="h-11 w-11" />
                  </div>
                  <div className="flex items-center gap-2">
                    <ReticleCrest className="h-8 w-8 opacity-80" />
                    <FluidIridescentWave className="h-8 w-8 opacity-85" />
                  </div>
                </div>
              </div>

              {/* Bottom hairline geometric checker strip */}
              <div aria-hidden="true" className="checker-strip pointer-events-none absolute bottom-3 left-6 right-6 h-1.5 opacity-45" />
            </div>
          </div>

          {/* Right: Visual 3-Step Buying Flow Cards */}
          {(hasStep2Card || hasStep1Card || hasStep3Card) && (
            <div className="grid grid-cols-12 gap-4 lg:col-span-7">
              {/* Step 02 Featured Card: Bank Transfer + Name & Phone Memo */}
              {hasStep2Card && (
                <div className="cosmic-glass col-span-12 flex flex-col justify-between rounded-md border border-[rgba(132,124,250,0.28)] p-6 sm:col-span-7">
                  {hasVisibleText(siteContent.guideStep2Badge) && (
                    <div className="flex items-center justify-between gap-2">
                      <EditableText
                        field="guideStep2Badge"
                        className="font-pixel text-[10px] tracking-widest text-[#C6C0FF]"
                      />
                      <Landmark className="h-4 w-4 text-[#A9A0FF]" aria-hidden="true" />
                    </div>
                  )}

                  {(hasStep2BankRows || hasStep2MemoBox) && (
                    <div className="my-5 space-y-3">
                      {hasStep2BankRows && (
                        <div className="rounded border border-[rgba(132,124,250,0.22)] bg-[#060616]/90 p-3.5 text-xs">
                          {hasVisibleText(siteContent.guideStep2BankLabel) && (
                            <div className="flex items-center justify-between text-[#9B9BC2]">
                              <EditableText field="guideStep2BankLabel" />
                              <span className="font-semibold text-[#F2F0FA]">{storeConfig.bankName}</span>
                            </div>
                          )}
                          {hasVisibleText(siteContent.guideStep2AccountLabel) && (
                            <div className="mt-2 flex items-center justify-between text-[#9B9BC2]">
                              <EditableText field="guideStep2AccountLabel" />
                              <span className="font-mono-data font-semibold text-[#A9A0FF]">
                                {storeConfig.accountNumber}
                              </span>
                            </div>
                          )}
                          {hasVisibleText(siteContent.guideStep2HolderLabel) && (
                            <div className="mt-2 flex items-center justify-between text-[#9B9BC2]">
                              <EditableText field="guideStep2HolderLabel" />
                              <span className="font-medium text-[#F2F0FA]">{storeConfig.accountHolder}</span>
                            </div>
                          )}
                        </div>
                      )}

                      {hasStep2MemoBox && (
                        <div className="rounded border border-amber-400/35 bg-amber-500/10 p-3.5">
                          <EditableText
                            as="p"
                            field="guideStep2MemoTitle"
                            className="text-[10px] font-semibold uppercase tracking-wider text-amber-300"
                          />
                          {hasVisibleText(siteContent.guideStep2MemoExample) && (
                            <div className="mt-2 flex items-center justify-between rounded border border-amber-400/25 bg-[#050512]/85 px-3 py-2">
                              <EditableText
                                field="guideStep2MemoExample"
                                className="font-mono-data text-xs font-semibold text-[#F2F0FA]"
                              />
                            </div>
                          )}
                          <EditableText
                            as="p"
                            field="guideStep2MemoHint"
                            className="mt-2 text-[11px] leading-relaxed text-amber-100/80"
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {hasStep2Footer && (
                    <div className="flex items-center justify-between border-t border-[rgba(132,124,250,0.18)] pt-3 text-xs">
                      <EditableText field="guideStep2FooterLeft" className="font-medium text-[#F2F0FA]" />
                      <EditableText
                        field="guideStep2FooterRight"
                        className="font-mono-data text-[#A9A0FF]"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Step 01 & Step 03 Stacked Cards */}
              {(hasStep1Card || hasStep3Card) && (
                <div className="col-span-12 grid grid-rows-2 gap-4 sm:col-span-5">
                  {/* Step 01: Pick Product & Size */}
                  {hasStep1Card && (
                    <div className="cosmic-panel flex flex-col justify-between rounded-md border border-[rgba(132,124,250,0.22)] p-5">
                      {hasVisibleText(siteContent.guideStep1Badge) && (
                        <div className="flex items-center justify-between">
                          <EditableText
                            field="guideStep1Badge"
                            className="font-pixel text-[10px] tracking-widest text-[#C6C0FF]"
                          />
                          <ShoppingBag className="h-4 w-4 text-[#A9A0FF]" aria-hidden="true" />
                        </div>
                      )}

                      <div className="my-3">
                        <EditableText
                          as="p"
                          field="guideStep1CardTitle"
                          className="font-display text-base font-semibold text-[#F2F0FA]"
                        />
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

                      <EditableText
                        as="p"
                        field="guideStep1CardNote"
                        className="text-[11px] leading-relaxed text-[#A4A4C8]"
                      />
                    </div>
                  )}

                  {/* Step 03: Verify & Dispatch */}
                  {hasStep3Card && (
                    <div className="cosmic-panel flex flex-col justify-between rounded-md border border-[rgba(132,124,250,0.22)] p-5">
                      {hasVisibleText(siteContent.guideStep3Badge) && (
                        <div className="flex items-center justify-between">
                          <EditableText
                            field="guideStep3Badge"
                            className="font-pixel text-[10px] tracking-widest text-[#C6C0FF]"
                          />
                          <Truck className="h-4 w-4 text-[#A9A0FF]" aria-hidden="true" />
                        </div>
                      )}

                      {(hasVisibleText(siteContent.guideStep3Check1) ||
                        hasVisibleText(siteContent.guideStep3Check2)) && (
                        <div className="my-3 space-y-2">
                          {hasVisibleText(siteContent.guideStep3Check1) && (
                            <div className="flex items-center gap-2 text-xs text-[#E2E0F5]">
                              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300">
                                <Check className="h-3 w-3" aria-hidden="true" />
                              </span>
                              <EditableText field="guideStep3Check1" />
                            </div>
                          )}
                          {hasVisibleText(siteContent.guideStep3Check2) && (
                            <div className="flex items-center gap-2 text-xs text-[#E2E0F5]">
                              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#8E82FA]/20 text-[#C6C0FF]">
                                <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                              </span>
                              <EditableText field="guideStep3Check2" />
                            </div>
                          )}
                        </div>
                      )}

                      <EditableText
                        as="p"
                        field="guideStep3CardNote"
                        className="text-[11px] leading-relaxed text-[#A4A4C8]"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Return Policy & Contact Section */}
        {hasReturnPolicySection && (
          <div
            id="return-policy"
            className="cosmic-panel mt-10 rounded-md border border-[rgba(132,124,250,0.24)] p-6"
          >
            {hasPolicyTitle && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgba(132,124,250,0.16)] pb-4">
                <div className="flex items-center gap-2.5">
                  <ShieldAlert className="h-4 w-4 shrink-0 text-[#A9A0FF]" aria-hidden="true" />
                  <EditableText
                    as="h3"
                    field="noRefundPolicyTitle"
                    className="font-display text-xl font-semibold text-[#F2F0FA]"
                  />
                </div>
              </div>
            )}

            {(hasPolicyCard1 || hasPolicyCard2 || hasPolicyCard3) && (
              <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-3">
                {hasPolicyCard1 && (
                  <div className="rounded border border-[rgba(132,124,250,0.16)] bg-[#060616]/75 p-4">
                    <EditableText
                      as="h4"
                      field="returnPolicyEligibilityTitle"
                      className="text-xs font-semibold text-[#EFE0F7]"
                    />
                    <EditableText
                      as="p"
                      field="returnPolicyEligibilityBody"
                      className="mt-2 whitespace-pre-line text-xs leading-relaxed text-[#B4B4D8]"
                    />
                  </div>
                )}

                {hasPolicyCard2 && (
                  <div className="rounded border border-[rgba(132,124,250,0.16)] bg-[#060616]/75 p-4">
                    <EditableText
                      as="h4"
                      field="returnPolicyNonReturnableTitle"
                      className="text-xs font-semibold text-[#EFE0F7]"
                    />
                    <EditableText
                      as="p"
                      field="returnPolicyNonReturnableBody"
                      className="mt-2 whitespace-pre-line text-xs leading-relaxed text-[#B4B4D8]"
                    />
                  </div>
                )}

                {hasPolicyCard3 && (
                  <div className="rounded border border-[rgba(132,124,250,0.16)] bg-[#060616]/75 p-4">
                    <EditableText
                      as="h4"
                      field="returnPolicyContactTitle"
                      className="text-xs font-semibold text-[#EFE0F7]"
                    />
                    <EditableText
                      as="p"
                      field="returnPolicyContactBody"
                      className="mt-2 whitespace-pre-line text-xs leading-relaxed text-[#B4B4D8]"
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
