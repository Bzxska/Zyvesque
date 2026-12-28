import React from 'react';
import { ArrowRight } from 'lucide-react';
import type { SiteContent } from '../types/store';
import { hasVisibleText } from '../utils/storeLogic';
import {
  ChromeChainStarMotif,
  ChromeSpikeStar,
  StoreLogo,
  WireframeEyeGlyph,
  ZyvesqueWordmark,
} from './ChromeMotifs';
import { EditableText, useVisualEditor } from './VisualTextEditor';

interface HeroSectionProps {
  siteContent: SiteContent;
  onExploreCollection: () => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  siteContent,
  onExploreCollection,
}) => {
  const { isEditMode, selectField } = useVisualEditor();

  const hasHeroTitle =
    hasVisibleText(siteContent.heroTitlePrefix) ||
    hasVisibleText(siteContent.heroTitleHighlight) ||
    hasVisibleText(siteContent.heroTitleScript);
  const hasBannerCard =
    hasVisibleText(siteContent.heroRightTag) || hasVisibleText(siteContent.heroRightNote);

  return (
    <section className="relative overflow-hidden border-b border-[rgba(132,124,250,0.18)] bg-transparent">
      {/* Ambient Radial Spotlight Centered Behind the Monument */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 mx-auto h-[460px] max-w-[980px] bg-[radial-gradient(circle_at_50%_38%,rgba(88,72,242,0.28),rgba(28,18,144,0.11)_48%,transparent_75%)]"
      />

      <div className="relative mx-auto max-w-[1160px] px-6 pt-10 pb-8 sm:pt-12 sm:pb-10 lg:pt-14 lg:pb-10">
        <div className="mx-auto flex flex-col items-center text-center">
          {/* Top Release Pill */}
          {hasVisibleText(siteContent.heroRightLabel) && (
            <div
              onClick={isEditMode ? () => selectField('heroRightLabel') : undefined}
              className={`enter-fade enter-stagger-1 cosmic-glass mb-6 inline-flex items-center gap-2.5 rounded-full border border-[rgba(132,124,250,0.32)] px-4 py-1.5 text-[11px] tracking-[0.14em] text-[#EFE0F7] ${
                isEditMode ? 'cursor-pointer' : ''
              }`}
            >
              <WireframeEyeGlyph className="h-3.5 w-6 text-[#A9A0FF]" />
              <EditableText field="heroRightLabel" className="font-pixel uppercase" />
              <WireframeEyeGlyph className="h-3.5 w-6 text-[#A9A0FF]" />
            </div>
          )}

          {/* Centered Cosmic Orbital Emblem & Wordmark */}
          <div className="enter-emblem enter-stagger-1 relative flex w-full max-w-[760px] items-center justify-center">
            {/* Left Floating Chrome Motif Accent (Desktop) */}
            <div
              aria-hidden="true"
              className="cosmic-panel hidden h-24 w-24 shrink-0 items-center justify-center rounded-full border border-[rgba(132,124,250,0.26)] p-3 md:flex"
            >
              <ChromeSpikeStar className="h-16 w-16 drop-shadow-[0_8px_20px_rgba(74,58,240,0.52)]" />
            </div>

            {/* Central Orbital Crest + Wordmark Stack */}
            <div className="relative mx-auto flex flex-col items-center px-4">
              <div className="relative flex h-40 w-40 items-center justify-center sm:h-44 sm:w-44">
                <svg
                  viewBox="0 0 240 240"
                  aria-hidden="true"
                  className="y2k-orbit-slow pointer-events-none absolute inset-0 h-full w-full opacity-80"
                >
                  <circle
                    cx="120"
                    cy="120"
                    r="110"
                    fill="none"
                    stroke="#A9A0FF"
                    strokeOpacity="0.4"
                    strokeWidth="1"
                    strokeDasharray="5 7"
                  />
                  <ellipse
                    cx="120"
                    cy="120"
                    rx="114"
                    ry="40"
                    transform="rotate(-24 120 120)"
                    fill="none"
                    stroke="#EFE0F7"
                    strokeOpacity="0.48"
                    strokeWidth="1.2"
                  />
                </svg>
                <svg
                  viewBox="0 0 240 240"
                  aria-hidden="true"
                  className="y2k-orbit-reverse pointer-events-none absolute inset-3 h-[calc(100%-24px)] w-[calc(100%-24px)] opacity-65"
                >
                  <ellipse
                    cx="120"
                    cy="120"
                    rx="102"
                    ry="34"
                    transform="rotate(28 120 120)"
                    fill="none"
                    stroke="#5848F2"
                    strokeOpacity="0.55"
                    strokeWidth="1"
                  />
                </svg>
                <StoreLogo className="y2k-float-slow relative z-10 h-28 w-28 drop-shadow-[0_14px_38px_rgba(74,58,240,0.65)] sm:h-32 sm:w-32" />
              </div>

              <div className="-mt-4 relative z-20 flex flex-col items-center">
                <ZyvesqueWordmark className="h-auto w-full max-w-[320px] drop-shadow-[0_12px_34px_rgba(74,58,240,0.55)] sm:max-w-[380px]" />
                {hasVisibleText(siteContent.heroShowcaseFooter) && (
                  <div
                    onClick={isEditMode ? () => selectField('heroShowcaseFooter') : undefined}
                    className={`mt-1.5 flex items-center gap-3 ${isEditMode ? 'cursor-pointer' : ''}`}
                  >
                    <div className="checker-strip h-2 w-12 opacity-75" aria-hidden="true" />
                    <EditableText
                      field="heroShowcaseFooter"
                      className="font-mono-data text-[11px] tracking-[0.18em] text-[#C6C0FF]"
                    />
                    <div className="checker-strip h-2 w-12 opacity-75" aria-hidden="true" />
                  </div>
                )}
              </div>
            </div>

            {/* Right Floating Chrome Chain Star Accent (Desktop) */}
            <div
              aria-hidden="true"
              className="cosmic-panel hidden h-24 w-24 shrink-0 items-center justify-center rounded-full border border-[rgba(132,124,250,0.26)] p-3 md:flex"
            >
              <ChromeChainStarMotif className="h-16 w-16 drop-shadow-[0_8px_20px_rgba(74,58,240,0.52)]" />
            </div>
          </div>

          {/* Centered Display Headline */}
          {hasHeroTitle && (
            <h1 className="enter-fade enter-stagger-2 font-display text-balance mx-auto mt-4 sm:mt-5 max-w-4xl text-center text-[clamp(2.25rem,4.6vw,4rem)] font-semibold leading-[1.06] tracking-tight text-[#F2F0FA]">
              {hasVisibleText(siteContent.heroTitlePrefix) && (
                <>
                  <EditableText field="heroTitlePrefix" />{' '}
                </>
              )}
              {hasVisibleText(siteContent.heroTitleHighlight) && (
                <EditableText
                  field="heroTitleHighlight"
                  className="chrome-text uppercase tracking-[0.04em]"
                />
              )}
              <EditableText
                field="heroTitleScript"
                className="mt-1 block font-display italic font-semibold text-[#EFE0F7]"
              />
            </h1>
          )}

          {/* Centered Single Editorial Quote */}
          <EditableText
            as="p"
            field="heroSubtitle"
            className="enter-fade enter-stagger-2 font-display italic mx-auto mt-3 sm:mt-4 max-w-2xl text-center text-lg leading-relaxed tracking-[0.01em] text-[#C8C5E8] sm:text-xl"
          />

          {/* Centered Primary Action Button */}
          {hasVisibleText(siteContent.heroPrimaryCta) && (
            <div className="enter-fade enter-stagger-3 mt-5 sm:mt-6 flex items-center justify-center">
              <button
                type="button"
                onClick={(e) => {
                  if (isEditMode) {
                    e.preventDefault();
                    selectField('heroPrimaryCta');
                    return;
                  }
                  onExploreCollection();
                }}
                className="font-pixel inline-flex items-center gap-2.5 rounded-md bg-gradient-to-r from-[#8477F6] via-[#988CFF] to-[#C2BAFF] px-7 py-3.5 text-xs tracking-wide text-[#04030D] hover:from-[#ACA2FF] hover:to-[#EDE9FF] transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A9A0FF]"
              >
                <EditableText field="heroPrimaryCta" />
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Centered Mongolian Origin & First Release Banner Card */}
          {hasBannerCard && (
            <div
              onClick={
                isEditMode
                  ? () =>
                      selectField(
                        hasVisibleText(siteContent.heroRightTag) ? 'heroRightTag' : 'heroRightNote'
                      )
                  : undefined
              }
              className="enter-fade enter-stagger-3 reticle-frame cosmic-glass mx-auto mt-6 w-full max-w-3xl rounded-md border border-[rgba(132,124,250,0.28)] px-3 py-2.5 sm:px-5 sm:py-3"
            >
              <div className="flex flex-row items-center gap-2.5 sm:gap-4">
                {hasVisibleText(siteContent.heroRightTag) && (
                  <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
                    <ChromeChainStarMotif className="h-4 w-4 shrink-0 sm:h-6 sm:w-6" />
                    <div className="font-pixel rounded border border-[rgba(169,160,255,0.35)] bg-[#5848F2]/20 px-1.5 py-1 text-center text-[8px] leading-[1.35] tracking-[0.02em] text-[#EFE0F7] sm:px-2.5 sm:py-1.5 sm:text-[10px] sm:tracking-[0.1em]">
                      {isEditMode ? (
                        <EditableText field="heroRightTag" className="whitespace-pre-line" />
                      ) : siteContent.heroRightTag.includes('\n') ? (
                        <span className="whitespace-pre-line">{siteContent.heroRightTag}</span>
                      ) : siteContent.heroRightTag.trim().split(/\s+/).length === 2 ? (
                        (() => {
                          const [first, second] = siteContent.heroRightTag.trim().split(/\s+/);
                          return (
                            <>
                              <span className="block whitespace-nowrap">{first}</span>
                              <span className="block whitespace-nowrap">{second}</span>
                            </>
                          );
                        })()
                      ) : (
                        <EditableText field="heroRightTag" />
                      )}
                    </div>
                  </div>
                )}
                {hasVisibleText(siteContent.heroRightTag) &&
                  hasVisibleText(siteContent.heroRightNote) && (
                    <div
                      aria-hidden="true"
                      className="h-8 w-px shrink-0 bg-[rgba(132,124,250,0.24)] sm:h-9"
                    />
                  )}
                {hasVisibleText(siteContent.heroRightNote) && (
                  <div className="min-w-0 flex-1 text-left text-[11px] leading-[1.4] text-[#E2E0F5] sm:text-right sm:text-sm sm:leading-normal">
                    <EditableText as="p" field="heroRightNote" />
                    {!siteContent.heroRightNote.includes('Орон нутаг') && (
                      <p className="mt-0.5 font-medium text-[#C6C0FF] sm:mt-1">
                        Орон нутагруу хүргэнэ.
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Centered Instagram Link */}
          {hasVisibleText(siteContent.instagramUrl) && hasVisibleText(siteContent.instagramHandle) && (
            <div className="enter-fade enter-stagger-4 mt-4 flex items-center justify-center text-xs text-[#A4A4C8]">
              <a
                href={siteContent.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => {
                  if (isEditMode) {
                    e.preventDefault();
                    selectField('instagramHandle');
                  }
                }}
                className="inline-flex items-center gap-1.5 font-medium text-[#EFE0F7] hover:text-[#A9A0FF] transition-colors whitespace-nowrap"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-3.5 w-3.5 text-[#A9A0FF]"
                  aria-hidden="true"
                >
                  <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                </svg>
                <span>
                  Instagram: <EditableText field="instagramHandle" />
                </span>
              </a>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
