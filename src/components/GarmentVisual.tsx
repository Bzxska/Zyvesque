import React, { useEffect, useState } from 'react';
import type { GarmentType, MotifType } from '../types/store';
import { MotifRenderer, WireframeEyeGlyph } from './ChromeMotifs';

interface GarmentVisualProps {
  garmentType: GarmentType;
  motifType: MotifType;
  imageUrl?: string;
  hoverImageUrl?: string;
  alt: string;
  mode?: 'garment' | 'motif';
  className?: string;
  /** Set true only for above-the-fold hero/first-row product visuals. */
  eager?: boolean;
}

export const GarmentVisual: React.FC<GarmentVisualProps> = ({
  garmentType,
  motifType,
  imageUrl,
  hoverImageUrl,
  alt,
  mode = 'garment',
  className = '',
  eager = false,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [hoverImgFailed, setHoverImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [imageUrl]);

  useEffect(() => {
    setHoverImgFailed(false);
  }, [hoverImageUrl]);

  if (mode === 'motif') {
    return (
      <div
        className={`relative flex flex-col items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_50%_45%,rgba(74,58,240,0.3),#050512_74%)] p-8 ${className}`}
      >
        <div className="pointer-events-none absolute inset-4 reticle-frame" aria-hidden="true" />
        <div className="mb-4 flex w-full max-w-[220px] items-center justify-between text-[#A9A0FF]/55">
          <WireframeEyeGlyph className="h-5 w-10" />
          <div className="checker-strip h-2.5 w-16" aria-hidden="true" />
          <WireframeEyeGlyph className="h-5 w-10" />
        </div>
        <MotifRenderer motifType={motifType} className="h-56 w-56 drop-shadow-[0_14px_32px_rgba(74,58,240,0.5)]" />
        <p className="font-pixel mt-4 text-[10px] tracking-[0.2em] text-[#C6C0FF]">
          {motifType.toUpperCase()} БЭЛГЭДЭЛ СУДАЛГАА
        </p>
      </div>
    );
  }

  const hasPrimaryImage = Boolean(imageUrl && imageUrl.trim().length > 0 && !imgFailed);
  const hasHoverImage = Boolean(
    hoverImageUrl && hoverImageUrl.trim().length > 0 && !hoverImgFailed
  );

  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_50%_46%,#322E6B_0%,#19173A_42%,#09091A_72%,#04040E_100%)] ${className}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_46%,rgba(148,140,255,0.2)_0%,transparent_54%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#04040E]/70 to-transparent"
      />

      <div
        className={`relative z-10 flex h-full w-full items-center justify-center p-3 transition-opacity duration-300 sm:p-4 ${
          hasHoverImage ? 'group-hover:opacity-0' : ''
        }`}
      >
        {hasPrimaryImage ? (
          <img
            src={imageUrl}
            alt={alt}
            loading={eager ? 'eager' : 'lazy'}
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-contain drop-shadow-[0_16px_26px_rgba(2,2,10,0.65)] transition-transform duration-300 group-hover:scale-[1.04]"
          />
        ) : (
          <GarmentSilhouette garmentType={garmentType} motifType={motifType} alt={alt} />
        )}
      </div>

      {hasHoverImage && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-3 opacity-0 transition-opacity duration-300 group-hover:opacity-100 sm:p-4"
        >
          <img
            src={hoverImageUrl}
            alt=""
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setHoverImgFailed(true)}
            className="h-full w-full object-contain drop-shadow-[0_16px_26px_rgba(2,2,10,0.65)] transition-transform duration-300 group-hover:scale-[1.04]"
          />
        </div>
      )}
    </div>
  );
};

const GarmentSilhouette: React.FC<{
  garmentType: GarmentType;
  motifType: MotifType;
  alt: string;
}> = ({ garmentType, motifType, alt }) => {
  if (garmentType === 'cargo') {
    return (
      <div className="relative flex h-full w-full items-center justify-center">
        <svg
          viewBox="38 18 164 224"
          className="h-full w-full object-contain drop-shadow-[0_22px_30px_rgba(0,0,0,0.75)] transition-transform duration-300 group-hover:scale-[1.04]"
          role="img"
          aria-label={alt}
        >
          <defs>
            <linearGradient id={`cargo-fab-${motifType}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#191838" />
              <stop offset="55%" stopColor="#100F26" />
              <stop offset="100%" stopColor="#070716" />
            </linearGradient>
          </defs>
          <path
            d="M62 24 H178 L195 236 H140 L122 106 H118 L100 236 H45 Z"
            fill={`url(#cargo-fab-${motifType})`}
            stroke="#3C3978"
            strokeWidth="1.75"
          />
          <rect x="64" y="24" width="112" height="15" fill="#0B0A1F" stroke="#3C3978" strokeWidth="1.5" />
          <line x1="120" y1="39" x2="120" y2="98" stroke="#786BF8" strokeWidth="1.25" strokeDasharray="3 3" opacity="0.72" />
          <path d="M56 190 Q78 184 102 190" fill="none" stroke="#312E64" strokeWidth="1.5" />
          <path d="M138 190 Q162 184 184 190" fill="none" stroke="#312E64" strokeWidth="1.5" />
          <rect x="57" y="118" width="48" height="62" rx="3" fill="#12112B" stroke="#5D52CC" strokeWidth="1.4" />
          <rect x="135" y="118" width="48" height="62" rx="3" fill="#12112B" stroke="#5D52CC" strokeWidth="1.4" />
          <line x1="57" y1="130" x2="105" y2="130" stroke="#5D52CC" strokeWidth="1.2" />
          <line x1="135" y1="130" x2="183" y2="130" stroke="#5D52CC" strokeWidth="1.2" />
        </svg>
        <div className="pointer-events-none absolute flex h-[18%] w-[18%] -translate-x-[68%] translate-y-[26%] items-center justify-center">
          <MotifRenderer motifType={motifType} className="h-full w-full opacity-90" />
        </div>
      </div>
    );
  }

  if (garmentType === 'cap' || garmentType === 'beanie') {
    return (
      <div className="relative flex h-full w-full items-center justify-center">
        <svg
          viewBox="24 62 200 112"
          className="h-full w-full object-contain drop-shadow-[0_22px_30px_rgba(0,0,0,0.75)] transition-transform duration-300 group-hover:scale-[1.04]"
          role="img"
          aria-label={alt}
        >
          <defs>
            <linearGradient id={`cap-fab-${motifType}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1D1B40" />
              <stop offset="100%" stopColor="#09081B" />
            </linearGradient>
          </defs>
          <path
            d="M52 132 C52 66, 188 66, 188 132 L214 152 C170 165, 68 165, 34 148 Z"
            fill={`url(#cap-fab-${motifType})`}
            stroke="#4C4498"
            strokeWidth="1.75"
          />
          <path d="M52 132 Q120 144 188 132" fill="none" stroke="#786BF8" strokeWidth="1.2" opacity="0.6" />
          <path d="M90 74 Q120 120 150 74" fill="none" stroke="#3E3978" strokeWidth="1.25" />
        </svg>
        <div className="pointer-events-none absolute flex h-[24%] w-[24%] -translate-y-[16%] items-center justify-center">
          <MotifRenderer motifType={motifType} className="h-full w-full opacity-95" />
        </div>
      </div>
    );
  }

  if (garmentType === 'tee') {
    return (
      <div className="relative flex h-full w-full items-center justify-center">
        <svg
          viewBox="20 26 220 214"
          className="h-full w-full object-contain drop-shadow-[0_22px_30px_rgba(0,0,0,0.75)] transition-transform duration-300 group-hover:scale-[1.04]"
          role="img"
          aria-label={alt}
        >
          <defs>
            <linearGradient id={`tee-fab-${motifType}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#181736" />
              <stop offset="55%" stopColor="#0E0E24" />
              <stop offset="100%" stopColor="#070715" />
            </linearGradient>
          </defs>
          <path
            d="M84 34 L106 34 C112 48, 148 48, 154 34 L176 34 L232 78 L208 118 L186 104 L186 232 L74 232 L74 104 L52 118 L28 78 Z"
            fill={`url(#tee-fab-${motifType})`}
            stroke="#423C84"
            strokeWidth="1.75"
          />
          <path d="M102 34 C112 54, 148 54, 158 34" fill="none" stroke="#6B5EE0" strokeWidth="3.5" />
          <line x1="75" y1="224" x2="185" y2="224" stroke="#312D63" strokeWidth="1" strokeDasharray="3 2" />
        </svg>
        <div className="pointer-events-none absolute flex h-[34%] w-[34%] translate-y-[4%] items-center justify-center">
          <MotifRenderer motifType={motifType} className="h-full w-full opacity-95" />
        </div>
      </div>
    );
  }

  const isJacket = garmentType === 'jacket';
  return (
    <div className="relative flex h-full w-full items-center justify-center">
      <svg
        viewBox="18 12 224 228"
        className="h-full w-full object-contain drop-shadow-[0_22px_30px_rgba(0,0,0,0.75)] transition-transform duration-300 group-hover:scale-[1.04]"
        role="img"
        aria-label={alt}
      >
        <defs>
          <linearGradient id={`top-fab-${motifType}-${garmentType}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={isJacket ? '#1C1B3E' : '#171635'} />
            <stop offset="55%" stopColor="#0E0E24" />
            <stop offset="100%" stopColor="#070715" />
          </linearGradient>
        </defs>
        <path
          d={
            isJacket
              ? 'M96 34 L130 50 L164 34 L158 58 L102 58 Z'
              : 'M92 46 C92 12, 168 12, 168 46 L154 62 L106 62 Z'
          }
          fill="#0E0D24"
          stroke="#4C4498"
          strokeWidth="1.75"
        />
        <path
          d="M84 48 L106 58 L154 58 L176 48 L234 94 L218 186 L190 180 L186 106 L186 232 L74 232 L74 106 L70 180 L42 186 L26 94 Z"
          fill={`url(#top-fab-${motifType}-${garmentType})`}
          stroke="#463E8C"
          strokeWidth="1.75"
        />
        <rect x="74" y="220" width="112" height="12" fill="#0B0A1F" stroke="#36306D" strokeWidth="1" />
        <path d="M42 186 L70 180 L68 190 L40 194 Z" fill="#0B0A1F" stroke="#36306D" strokeWidth="1" />
        <path d="M218 186 L190 180 L192 190 L220 194 Z" fill="#0B0A1F" stroke="#36306D" strokeWidth="1" />
        {isJacket ? (
          <>
            <line x1="130" y1="56" x2="130" y2="232" stroke="#A9A0FF" strokeWidth="1.5" opacity="0.52" />
            <rect x="126" y="64" width="8" height="12" rx="1.5" fill="#A9A0FF" opacity="0.88" />
          </>
        ) : (
          <>
            <line x1="118" y1="60" x2="118" y2="92" stroke="#A9A0FF" strokeWidth="1.5" opacity="0.7" />
            <line x1="142" y1="60" x2="142" y2="92" stroke="#A9A0FF" strokeWidth="1.5" opacity="0.7" />
            <path d="M90 184 H170 L178 218 H82 Z" fill="#0D0C22" stroke="#383270" strokeWidth="1.4" />
          </>
        )}
      </svg>
      <div className="pointer-events-none absolute flex h-[32%] w-[32%] translate-y-[4%] items-center justify-center">
        <MotifRenderer motifType={motifType} className="h-full w-full opacity-95" />
      </div>
    </div>
  );
};
