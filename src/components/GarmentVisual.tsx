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
}

const trimmedImageCache = new Map<string, string>();

function colorDist(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number
): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * Automatically trims excessive empty transparent or uniform solid margins
 * baked into garment cutouts so every clothing piece fills its frame cleanly.
 */
function computeTrimmedImageUrl(img: HTMLImageElement, cacheKey: string): string {
  const cached = trimmedImageCache.get(cacheKey);
  if (cached) return cached;

  const naturalW = img.naturalWidth || img.width;
  const naturalH = img.naturalHeight || img.height;
  if (!naturalW || !naturalH) return cacheKey;

  const sampleMax = 360;
  const sampleScale = Math.min(1, sampleMax / Math.max(naturalW, naturalH));
  const sw = Math.max(1, Math.round(naturalW * sampleScale));
  const sh = Math.max(1, Math.round(naturalH * sampleScale));

  const sampleCanvas = document.createElement('canvas');
  sampleCanvas.width = sw;
  sampleCanvas.height = sh;
  const sctx = sampleCanvas.getContext('2d', { willReadFrequently: true });
  if (!sctx) return cacheKey;

  let data: Uint8ClampedArray;
  try {
    sctx.drawImage(img, 0, 0, sw, sh);
    data = sctx.getImageData(0, 0, sw, sh).data;
  } catch {
    // Cross-origin tainted canvas: keep original image safely
    trimmedImageCache.set(cacheKey, cacheKey);
    return cacheKey;
  }

  let borderTransparentCount = 0;
  let borderTotal = 0;
  for (let x = 0; x < sw; x += 1) {
    borderTotal += 2;
    if (data[x * 4 + 3] < 24) borderTransparentCount += 1;
    if (data[((sh - 1) * sw + x) * 4 + 3] < 24) borderTransparentCount += 1;
  }
  for (let y = 1; y < sh - 1; y += 1) {
    borderTotal += 2;
    if (data[y * sw * 4 + 3] < 24) borderTransparentCount += 1;
    if (data[(y * sw + (sw - 1)) * 4 + 3] < 24) borderTransparentCount += 1;
  }

  const useAlphaTrim = borderTransparentCount / Math.max(1, borderTotal) > 0.7;

  let minX = sw;
  let minY = sh;
  let maxX = -1;
  let maxY = -1;

  if (useAlphaTrim) {
    for (let y = 0; y < sh; y += 1) {
      for (let x = 0; x < sw; x += 1) {
        if (data[(y * sw + x) * 4 + 3] > 20) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
  } else {
    // Detect uniform solid studio backdrop (white/black/gray flat-lays)
    const corners: Array<[number, number, number]> = [
      [0, 0, 0],
      [sw - 1, 0, 0],
      [0, sh - 1, 0],
      [sw - 1, sh - 1, 0],
    ].map(([cx, cy]) => {
      const off = (cy * sw + cx) * 4;
      return [data[off], data[off + 1], data[off + 2]];
    });

    const ref = corners[0];
    const cornersMatch = corners.every((c) => colorDist(c[0], c[1], c[2], ref[0], ref[1], ref[2]) <= 26);
    if (!cornersMatch) {
      trimmedImageCache.set(cacheKey, cacheKey);
      return cacheKey;
    }

    let uniformBorderCount = 0;
    for (let x = 0; x < sw; x += 1) {
      const top = x * 4;
      const bot = ((sh - 1) * sw + x) * 4;
      if (colorDist(data[top], data[top + 1], data[top + 2], ref[0], ref[1], ref[2]) <= 28) {
        uniformBorderCount += 1;
      }
      if (colorDist(data[bot], data[bot + 1], data[bot + 2], ref[0], ref[1], ref[2]) <= 28) {
        uniformBorderCount += 1;
      }
    }
    for (let y = 1; y < sh - 1; y += 1) {
      const left = y * sw * 4;
      const right = (y * sw + (sw - 1)) * 4;
      if (colorDist(data[left], data[left + 1], data[left + 2], ref[0], ref[1], ref[2]) <= 28) {
        uniformBorderCount += 1;
      }
      if (colorDist(data[right], data[right + 1], data[right + 2], ref[0], ref[1], ref[2]) <= 28) {
        uniformBorderCount += 1;
      }
    }

    if (uniformBorderCount / Math.max(1, borderTotal) < 0.88) {
      trimmedImageCache.set(cacheKey, cacheKey);
      return cacheKey;
    }

    for (let y = 0; y < sh; y += 1) {
      for (let x = 0; x < sw; x += 1) {
        const off = (y * sw + x) * 4;
        if (colorDist(data[off], data[off + 1], data[off + 2], ref[0], ref[1], ref[2]) > 26) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
  }

  if (maxX <= minX || maxY <= minY) {
    trimmedImageCache.set(cacheKey, cacheKey);
    return cacheKey;
  }

  const contentW = maxX - minX + 1;
  const contentH = maxY - minY + 1;
  const wRatio = contentW / sw;
  const hRatio = contentH / sh;

  // Skip trimming if already tight or if detection looks like a tiny speck
  if ((wRatio > 0.92 && hRatio > 0.92) || wRatio < 0.14 || hRatio < 0.14) {
    trimmedImageCache.set(cacheKey, cacheKey);
    return cacheKey;
  }

  const invScale = 1 / sampleScale;
  const padX = Math.round(contentW * invScale * 0.025);
  const padY = Math.round(contentH * invScale * 0.025);
  const cropX = Math.max(0, Math.floor(minX * invScale) - padX);
  const cropY = Math.max(0, Math.floor(minY * invScale) - padY);
  const cropRight = Math.min(naturalW, Math.ceil((maxX + 1) * invScale) + padX);
  const cropBottom = Math.min(naturalH, Math.ceil((maxY + 1) * invScale) + padY);
  const cropW = Math.max(1, cropRight - cropX);
  const cropH = Math.max(1, cropBottom - cropY);

  const outMax = 900;
  const outScale = Math.min(1, outMax / Math.max(cropW, cropH));
  const outW = Math.max(1, Math.round(cropW * outScale));
  const outH = Math.max(1, Math.round(cropH * outScale));

  const outCanvas = document.createElement('canvas');
  outCanvas.width = outW;
  outCanvas.height = outH;
  const octx = outCanvas.getContext('2d');
  if (!octx) return cacheKey;

  try {
    octx.drawImage(img, cropX, cropY, cropW, cropH, 0, 0, outW, outH);
    const trimmedUrl = outCanvas.toDataURL(useAlphaTrim ? 'image/webp' : 'image/jpeg', 0.9);
    const result = trimmedUrl.startsWith('data:image/') ? trimmedUrl : cacheKey;
    trimmedImageCache.set(cacheKey, result);
    return result;
  } catch {
    trimmedImageCache.set(cacheKey, cacheKey);
    return cacheKey;
  }
}

export const GarmentVisual: React.FC<GarmentVisualProps> = ({
  garmentType,
  motifType,
  imageUrl,
  hoverImageUrl,
  alt,
  mode = 'garment',
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [hoverImgFailed, setHoverImgFailed] = useState(false);
  const [displaySrc, setDisplaySrc] = useState<string | undefined>(() =>
    imageUrl ? trimmedImageCache.get(imageUrl) ?? imageUrl : undefined
  );
  const [displayHoverSrc, setDisplayHoverSrc] = useState<string | undefined>(() =>
    hoverImageUrl ? trimmedImageCache.get(hoverImageUrl) ?? hoverImageUrl : undefined
  );

  useEffect(() => {
    setImgFailed(false);
    if (!imageUrl) {
      setDisplaySrc(undefined);
      return;
    }
    setDisplaySrc(trimmedImageCache.get(imageUrl) ?? imageUrl);
  }, [imageUrl]);

  useEffect(() => {
    setHoverImgFailed(false);
    if (!hoverImageUrl) {
      setDisplayHoverSrc(undefined);
      return;
    }
    setDisplayHoverSrc(trimmedImageCache.get(hoverImageUrl) ?? hoverImageUrl);
  }, [hoverImageUrl]);

  const handleImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    if (!imageUrl || trimmedImageCache.has(imageUrl)) return;
    const trimmed = computeTrimmedImageUrl(e.currentTarget, imageUrl);
    if (trimmed !== imageUrl) {
      setDisplaySrc(trimmed);
    }
  };

  const handleHoverImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    if (!hoverImageUrl || trimmedImageCache.has(hoverImageUrl)) return;
    const trimmed = computeTrimmedImageUrl(e.currentTarget, hoverImageUrl);
    if (trimmed !== hoverImageUrl) {
      setDisplayHoverSrc(trimmed);
    }
  };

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

  const hasPrimaryImage = Boolean(displaySrc && displaySrc.trim().length > 0 && !imgFailed);
  const hasHoverImage = Boolean(
    displayHoverSrc && displayHoverSrc.trim().length > 0 && !hoverImgFailed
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
            src={displaySrc}
            alt={alt}
            referrerPolicy="no-referrer"
            onLoad={handleImageLoad}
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
            src={displayHoverSrc}
            alt=""
            referrerPolicy="no-referrer"
            onLoad={handleHoverImageLoad}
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
