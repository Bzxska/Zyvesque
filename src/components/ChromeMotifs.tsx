import React, { useId, useState } from 'react';
import type { MotifType } from '../types/store';

interface MotifProps {
  className?: string;
}

export const STORE_LOGO_SRC = '/assets/aistudio/image_131a1e21.png';

export const StoreLogo: React.FC<{
  className?: string;
  alt?: string;
}> = ({ className = 'h-10 w-10', alt = 'Zyvesque Орбит Дэлгүүрийн Лого' }) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (imgFailed) {
    return <LiquidOrbEmblem className={className} />;
  }

  return (
    <span className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full ${className}`}>
      <img
        src={STORE_LOGO_SRC}
        alt={alt}
        onError={() => setImgFailed(true)}
        style={{
          maskImage: 'radial-gradient(circle at 50% 50%, #000000 54%, rgba(0,0,0,0.72) 63%, transparent 72%)',
          WebkitMaskImage:
            'radial-gradient(circle at 50% 50%, #000000 54%, rgba(0,0,0,0.72) 63%, transparent 72%)',
        }}
        className="h-full w-full scale-[1.22] select-none object-contain mix-blend-screen drop-shadow-[0_0_14px_rgba(82,66,245,0.72)]"
      />
    </span>
  );
};

export const WORDMARK_LOGO_SRC = '/assets/aistudio/image_a708069f.png';

export const ZyvesqueWordmark: React.FC<{
  className?: string;
  label?: string;
}> = ({ className = 'h-10 w-auto', label = 'Zyvesque' }) => {
  const uid = useId().replace(/:/g, '');
  return (
    <svg
      viewBox="24 118 975 396"
      className={`select-none overflow-visible ${className}`}
      role="img"
      aria-label={label}
    >
      <defs>
        <filter id={`${uid}-extract`} colorInterpolationFilters="sRGB">
          <feColorMatrix
            type="matrix"
            values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  -0.38 -0.38 -0.38 0 1.08"
          />
        </filter>
        <mask id={`${uid}-wordmark-mask`}>
          <image
            href={WORDMARK_LOGO_SRC}
            x="0"
            y="0"
            width="1024"
            height="572"
            filter={`url(#${uid}-extract)`}
          />
        </mask>
        <linearGradient id={`${uid}-zyv-face`} x1="8%" y1="0%" x2="92%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="20%" stopColor="#DCD9FF" />
          <stop offset="50%" stopColor="#5848F2" />
          <stop offset="78%" stopColor="#2617C4" />
          <stop offset="100%" stopColor="#EFE0F7" />
        </linearGradient>
        <linearGradient id={`${uid}-zyv-sheen`} x1="0%" y1="0%" x2="100%" y2="35%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.38" />
          <stop offset="35%" stopColor="#DCD9FF" stopOpacity="0.06" />
          <stop offset="68%" stopColor="#7E72FA" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#EFE0F7" stopOpacity="0.32" />
        </linearGradient>
        <filter id={`${uid}-glow`} x="-10%" y="-18%" width="120%" height="136%">
          <feGaussianBlur stdDeviation="5" result="blur" />
          <feColorMatrix
            type="matrix"
            values="0.38 0 1 0 0.08  0.28 0.22 0.96 0 0.06  0.96 0.45 1 0 0.26  0 0 0 0.62 0"
            result="indigoGlow"
          />
          <feMerge>
            <feMergeNode in="indigoGlow" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <g filter={`url(#${uid}-glow)`}>
        <g mask={`url(#${uid}-wordmark-mask)`}>
          <rect
            x="24"
            y="118"
            width="975"
            height="396"
            fill={`url(#${uid}-zyv-face)`}
          />
          <rect
            x="24"
            y="118"
            width="975"
            height="396"
            fill={`url(#${uid}-zyv-sheen)`}
          />
        </g>
      </g>
    </svg>
  );
};

export const NAV_LOGO_SRC = '/assets/aistudio/image_08293cf1.png';

export const ZyvesqueNavbarLogo: React.FC<{
  className?: string;
  alt?: string;
}> = ({ className = 'h-11 w-auto', alt = 'Zyvesque Лого' }) => {
  const uid = useId().replace(/:/g, '');
  return (
    <svg
      viewBox="144 187 443 323"
      className={`select-none overflow-visible ${className}`}
      role="img"
      aria-label={alt}
    >
      <defs>
        <filter id={`${uid}-nav-grade`} x="-14%" y="-18%" width="128%" height="136%" colorInterpolationFilters="sRGB">
          {/* Remove pure black background and harmonize chrome reflections with cobalt-periwinkle-pearl palette */}
          <feColorMatrix
            type="matrix"
            values="0.65 0.05 0.30 0 0  0.50 0.35 0.15 0 0  0.12 0.18 0.95 0 0  0.52 0.52 0.52 0 -0.05"
            result="graded"
          />
          <feGaussianBlur in="graded" stdDeviation="3.5" result="blur" />
          <feColorMatrix
            in="blur"
            type="matrix"
            values="0.42 0 1 0 0.08  0.30 0.22 0.96 0 0.06  0.96 0.45 1 0 0.24  0 0 0 0.55 0"
            result="indigoGlow"
          />
          <feMerge>
            <feMergeNode in="indigoGlow" />
            <feMergeNode in="graded" />
          </feMerge>
        </filter>
      </defs>
      <image
        href={NAV_LOGO_SRC}
        x="0"
        y="0"
        width="736"
        height="736"
        filter={`url(#${uid}-nav-grade)`}
      />
    </svg>
  );
};

export const ChromeSpikeStar: React.FC<MotifProps> = ({ className = 'w-48 h-48' }) => {
  const uid = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 240 240" className={className} role="img" aria-label="Шингэн хром өргөст од бэлгэдэл">
      <defs>
        <radialGradient id={`${uid}-glow`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#5848F2" stopOpacity="0.48" />
          <stop offset="65%" stopColor="#2617C4" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#02020A" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${uid}-metal`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="28%" stopColor="#DCD9FF" />
          <stop offset="56%" stopColor="#6D5EF8" />
          <stop offset="82%" stopColor="#1D1288" />
          <stop offset="100%" stopColor="#EFE0F7" />
        </linearGradient>
        <linearGradient id={`${uid}-inner`} x1="100%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="45%" stopColor="#9A90FF" />
          <stop offset="100%" stopColor="#160F5E" />
        </linearGradient>
      </defs>
      <circle cx="120" cy="120" r="106" fill={`url(#${uid}-glow)`} />
      {/* 12-point organic liquid chrome spikes */}
      <path
        d="M120 12 L134 72 L182 28 L152 84 L218 74 L164 112 L226 142 L158 144 L194 202 L138 164 L126 228 L108 164 L54 208 L86 148 L18 146 L76 112 L24 68 L88 86 L62 24 L106 72 Z"
        fill={`url(#${uid}-metal)`}
        stroke="#FFFFFF"
        strokeOpacity="0.65"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      {/* Sculpted hollow rings inside core */}
      <ellipse cx="102" cy="106" rx="14" ry="18" fill="#050512" stroke={`url(#${uid}-inner)`} strokeWidth="3" />
      <ellipse cx="138" cy="108" rx="14" ry="18" fill="#050512" stroke={`url(#${uid}-inner)`} strokeWidth="3" />
      <ellipse cx="120" cy="144" rx="18" ry="10" fill="#050512" stroke={`url(#${uid}-inner)`} strokeWidth="2.5" />
      {/* Specular highlights */}
      <path d="M120 26 L124 62 L117 62 Z" fill="#FFFFFF" opacity="0.8" />
      <path d="M52 138 L88 122 L85 129 Z" fill="#FFFFFF" opacity="0.55" />
    </svg>
  );
};

export const LiquidOrbEmblem: React.FC<MotifProps> = ({ className = 'w-48 h-48' }) => {
  const uid = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 240 240" className={className} role="img" aria-label="Орбитын хром шингэн бөмбөрцөг">
      <defs>
        <radialGradient id={`${uid}-sphere`} cx="36%" cy="30%" r="68%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="22%" stopColor="#C6C0FF" />
          <stop offset="52%" stopColor="#3C2CE0" />
          <stop offset="86%" stopColor="#120B56" />
          <stop offset="100%" stopColor="#EFE0F7" />
        </radialGradient>
        <linearGradient id={`${uid}-lobe`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="50%" stopColor="#5848F2" />
          <stop offset="100%" stopColor="#09081B" />
        </linearGradient>
      </defs>
      <circle cx="120" cy="120" r="88" fill="#040410" stroke={`url(#${uid}-sphere)`} strokeWidth="4" />
      {/* Top fluid lobe */}
      <path
        d="M52 84 C74 36, 160 28, 194 78 C210 106, 198 148, 174 156 C152 162, 146 122, 118 114 C92 106, 40 112, 52 84 Z"
        fill={`url(#${uid}-sphere)`}
        opacity="0.92"
      />
      {/* Organic chrome cutouts */}
      <path d="M98 62 C116 54, 134 62, 126 76 C118 88, 92 78, 98 62 Z" fill="#050512" stroke="#F2F0FA" strokeWidth="1.2" />
      <path d="M144 66 C164 62, 180 82, 172 104 C164 118, 138 92, 144 66 Z" fill="#050512" stroke="#F2F0FA" strokeWidth="1.2" />
      <path d="M74 148 C96 140, 116 156, 110 174 C102 188, 66 168, 74 148 Z" fill={`url(#${uid}-lobe)`} stroke="#FFFFFF" strokeWidth="1" />
      <path d="M126 172 C148 164, 168 182, 152 196 C136 206, 114 186, 126 172 Z" fill={`url(#${uid}-lobe)`} stroke="#FFFFFF" strokeWidth="1" />
      {/* 4-point specular sparkles */}
      <path d="M46 58 L49 69 L60 72 L49 75 L46 86 L43 75 L32 72 L43 69 Z" fill="#FFFFFF" />
      <path d="M188 168 L190 178 L200 180 L190 182 L188 192 L186 182 L176 180 L186 178 Z" fill="#FFFFFF" />
    </svg>
  );
};

export const ChromeChainStarMotif: React.FC<MotifProps> = ({ className = 'w-48 h-48' }) => {
  const uid = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 240 240" className={className} role="img" aria-label="Хром гинж ба оддын дэлбэрэлт сүлд">
      <defs>
        <linearGradient id={`${uid}-chrome`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="40%" stopColor="#B8B0FF" />
          <stop offset="72%" stopColor="#2A1BC8" />
          <stop offset="100%" stopColor="#EFE0F7" />
        </linearGradient>
      </defs>
      {/* Orbital ring */}
      <ellipse
        cx="120"
        cy="124"
        rx="88"
        ry="34"
        transform="rotate(-14 120 124)"
        fill="none"
        stroke={`url(#${uid}-chrome)`}
        strokeWidth="4"
      />
      {/* Interlocking chrome chain links */}
      <rect x="46" y="102" width="38" height="20" rx="10" transform="rotate(-24 65 112)" fill="none" stroke={`url(#${uid}-chrome)`} strokeWidth="4.5" />
      <rect x="156" y="102" width="38" height="20" rx="10" transform="rotate(24 175 112)" fill="none" stroke={`url(#${uid}-chrome)`} strokeWidth="4.5" />
      {/* Sharp gothic cross-star centerpiece */}
      <path
        d="M120 34 L132 96 L186 84 L138 120 L176 176 L120 140 L64 176 L102 120 L54 84 L108 96 Z"
        fill={`url(#${uid}-chrome)`}
        stroke="#FFFFFF"
        strokeWidth="1.2"
      />
      {/* Hanging 4-point sparkles */}
      <path d="M84 44 L86 52 L94 54 L86 56 L84 64 L82 56 L74 54 L82 52 Z" fill="#FFFFFF" />
      <path d="M164 166 L166 174 L174 176 L166 178 L164 186 L162 178 L154 176 L162 174 Z" fill="#EFE0F7" />
    </svg>
  );
};

export const FluidIridescentWave: React.FC<MotifProps> = ({ className = 'w-48 h-48' }) => {
  const uid = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 240 240" className={className} role="img" aria-label="Солонгорсон шингэн тууз график">
      <defs>
        <linearGradient id={`${uid}-wave1`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="28%" stopColor="#9A90FF" />
          <stop offset="60%" stopColor="#2617C4" />
          <stop offset="100%" stopColor="#0D0936" />
        </linearGradient>
        <linearGradient id={`${uid}-wave2`} x1="100%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#EFE0F7" />
          <stop offset="45%" stopColor="#5848F2" />
          <stop offset="100%" stopColor="#140D54" />
        </linearGradient>
      </defs>
      <path
        d="M28 172 C46 92, 108 42, 168 54 C216 64, 214 128, 164 140 C118 150, 96 198, 56 204 C32 208, 22 194, 28 172 Z"
        fill={`url(#${uid}-wave1)`}
        opacity="0.92"
      />
      <path
        d="M52 72 C92 38, 152 68, 188 122 C214 162, 184 206, 134 192 C94 180, 102 126, 62 114 C36 106, 36 86, 52 72 Z"
        fill={`url(#${uid}-wave2)`}
        opacity="0.78"
        stroke="#FFFFFF"
        strokeOpacity="0.45"
        strokeWidth="1.2"
      />
      <circle cx="120" cy="120" r="24" fill="#050512" stroke="#A9A0FF" strokeWidth="2.5" />
      <circle cx="120" cy="120" r="9" fill="#FFFFFF" opacity="0.85" />
    </svg>
  );
};

export const WireframeEyeGlyph: React.FC<MotifProps> = ({ className = 'w-14 h-8' }) => (
  <svg viewBox="0 0 120 60" className={className} aria-hidden="true">
    <ellipse cx="60" cy="30" rx="54" ry="22" fill="none" stroke="currentColor" strokeWidth="1.4" />
    <ellipse cx="60" cy="30" rx="36" ry="22" fill="none" stroke="currentColor" strokeWidth="1.1" opacity="0.7" />
    <ellipse cx="60" cy="30" rx="54" ry="11" fill="none" stroke="currentColor" strokeWidth="1.1" opacity="0.7" />
    <circle cx="60" cy="30" r="9" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="1.5" />
  </svg>
);

export const ReticleCrest: React.FC<MotifProps> = ({ className = 'w-48 h-48' }) => {
  const uid = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 240 240" className={className} role="img" aria-label="Шөнийн торлог бөмбөрцгийн сүлд">
      <defs>
        <linearGradient id={`${uid}-ret`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="50%" stopColor="#A9A0FF" />
          <stop offset="100%" stopColor="#3C2CE0" />
        </linearGradient>
      </defs>
      {/* Corner reticle brackets */}
      <path d="M36 64 V36 H64 M176 36 H204 V64 M36 176 V204 H64 M176 204 H204 V176" fill="none" stroke="#A9A0FF" strokeWidth="2" />
      {/* Wireframe globe */}
      <circle cx="120" cy="120" r="54" fill="none" stroke={`url(#${uid}-ret)`} strokeWidth="2" />
      <ellipse cx="120" cy="120" rx="54" ry="20" fill="none" stroke="#6D5EF8" strokeWidth="1.4" />
      <ellipse cx="120" cy="120" rx="22" ry="54" fill="none" stroke="#6D5EF8" strokeWidth="1.4" />
      <line x1="66" y1="120" x2="174" y2="120" stroke="#A9A0FF" strokeWidth="1.2" />
      {/* 4-point star glint */}
      <path d="M168 58 L170 67 L179 69 L170 71 L168 80 L166 71 L157 69 L166 67 Z" fill="#FFFFFF" />
    </svg>
  );
};

export const MotifRenderer: React.FC<{ motifType: MotifType; className?: string }> = ({
  motifType,
  className,
}) => {
  switch (motifType) {
    case 'spike':
      return <ChromeSpikeStar className={className} />;
    case 'orb':
      return <LiquidOrbEmblem className={className} />;
    case 'chain':
      return <ChromeChainStarMotif className={className} />;
    case 'fluid':
      return <FluidIridescentWave className={className} />;
    case 'reticle':
      return <ReticleCrest className={className} />;
    case 'crest':
    default:
      return <ChromeChainStarMotif className={className} />;
  }
};
