import React from 'react';

const MICRO_STARS: Array<{ x: string; y: string; size: number; opacity: number; twinkle?: 'a' | 'b' }> = [
  { x: '4%', y: '7%', size: 2, opacity: 0.75, twinkle: 'a' },
  { x: '9%', y: '18%', size: 1.5, opacity: 0.45 },
  { x: '14%', y: '42%', size: 2, opacity: 0.65, twinkle: 'b' },
  { x: '18%', y: '82%', size: 1.5, opacity: 0.5 },
  { x: '23%', y: '12%', size: 2.5, opacity: 0.8, twinkle: 'a' },
  { x: '27%', y: '64%', size: 1.5, opacity: 0.45 },
  { x: '31%', y: '29%', size: 2, opacity: 0.6 },
  { x: '37%', y: '76%', size: 2, opacity: 0.7, twinkle: 'b' },
  { x: '42%', y: '9%', size: 1.5, opacity: 0.55 },
  { x: '48%', y: '22%', size: 2, opacity: 0.5, twinkle: 'a' },
  { x: '53%', y: '88%', size: 2, opacity: 0.6 },
  { x: '59%', y: '14%', size: 1.5, opacity: 0.45 },
  { x: '63%', y: '48%', size: 2.5, opacity: 0.75, twinkle: 'b' },
  { x: '68%', y: '72%', size: 1.5, opacity: 0.5 },
  { x: '73%', y: '19%', size: 2, opacity: 0.85, twinkle: 'a' },
  { x: '78%', y: '56%', size: 1.5, opacity: 0.45 },
  { x: '84%', y: '11%', size: 2, opacity: 0.7 },
  { x: '88%', y: '34%', size: 2.5, opacity: 0.8, twinkle: 'b' },
  { x: '93%', y: '67%', size: 1.5, opacity: 0.55 },
  { x: '96%', y: '24%', size: 2, opacity: 0.7, twinkle: 'a' },
  { x: '7%', y: '54%', size: 1.5, opacity: 0.5 },
  { x: '34%', y: '92%', size: 1.5, opacity: 0.55 },
  { x: '81%', y: '85%', size: 2, opacity: 0.75, twinkle: 'a' },
  { x: '46%', y: '58%', size: 1.5, opacity: 0.4 },
];

const Y2K_SPARKLE_STARS: Array<{
  x: string;
  y: string;
  size: number;
  tone: string;
  twinkle: 'a' | 'b';
}> = [
  { x: '6%', y: '15%', size: 20, tone: '#EAE8FF', twinkle: 'a' },
  { x: '29%', y: '21%', size: 14, tone: '#A9A0FF', twinkle: 'b' },
  { x: '56%', y: '8%', size: 18, tone: '#FFFFFF', twinkle: 'a' },
  { x: '89%', y: '16%', size: 24, tone: '#EFE0F7', twinkle: 'b' },
  { x: '94%', y: '47%', size: 16, tone: '#9A90FF', twinkle: 'a' },
  { x: '11%', y: '71%', size: 22, tone: '#C6C0FF', twinkle: 'b' },
  { x: '76%', y: '78%', size: 18, tone: '#FFFFFF', twinkle: 'a' },
  { x: '41%', y: '86%', size: 14, tone: '#7869F8', twinkle: 'b' },
];

export const SpaceBackdrop: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#02020A]"
    >
      {/* Deep Space Radial Nebula Clouds */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: `
            radial-gradient(ellipse 68% 52% at 14% 12%, rgba(44, 30, 216, 0.28) 0%, rgba(18, 12, 108, 0.1) 48%, transparent 74%),
            radial-gradient(ellipse 58% 46% at 86% 18%, rgba(74, 58, 240, 0.18) 0%, rgba(28, 20, 120, 0.09) 46%, transparent 72%),
            radial-gradient(ellipse 74% 50% at 52% 86%, rgba(48, 36, 198, 0.24) 0%, rgba(16, 12, 68, 0.12) 48%, transparent 78%),
            radial-gradient(circle at 50% 45%, rgba(10, 10, 34, 0.68) 0%, rgba(2, 2, 10, 1) 82%)
          `,
        }}
      />

      {/* Dotted Y2K Pixel Star Clusters */}
      <div
        className="absolute inset-0 opacity-35"
        style={{
          backgroundImage:
            'radial-gradient(rgba(155, 148, 255, 0.45) 1px, transparent 1px), radial-gradient(rgba(78, 62, 242, 0.38) 1px, transparent 1px)',
          backgroundSize: '128px 128px, 196px 196px',
          backgroundPosition: '0 0, 64px 48px',
        }}
      />

      {/* Orbital Rings & Celestial Wireframes */}
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full opacity-30 sm:opacity-55"
      >
        <defs>
          <linearGradient id="space-orbit-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.42" />
            <stop offset="50%" stopColor="#A9A0FF" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#4838E8" stopOpacity="0.08" />
          </linearGradient>
          <linearGradient id="space-ring-grad" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#EFE0F7" stopOpacity="0.34" />
            <stop offset="55%" stopColor="#5848F2" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#5848F2" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Sweeping planetary orbital ellipses */}
        <ellipse
          cx="760"
          cy="430"
          rx="720"
          ry="230"
          transform="rotate(-14 760 430)"
          fill="none"
          stroke="url(#space-orbit-grad)"
          strokeWidth="1.2"
        />
        <ellipse
          cx="760"
          cy="430"
          rx="540"
          ry="165"
          transform="rotate(-14 760 430)"
          fill="none"
          stroke="#6A5CF6"
          strokeOpacity="0.22"
          strokeWidth="0.9"
          strokeDasharray="6 10"
        />
        <ellipse
          cx="680"
          cy="460"
          rx="650"
          ry="205"
          transform="rotate(11 680 460)"
          fill="none"
          stroke="url(#space-ring-grad)"
          strokeWidth="1.1"
        />

        {/* Distant Ringed Cyber-Planet Silhouette Top-Right */}
        <g transform="translate(1235 150)" opacity="0.44">
          <circle cx="0" cy="0" r="46" fill="none" stroke="#A9A0FF" strokeOpacity="0.35" strokeWidth="1" />
          <ellipse cx="0" cy="0" rx="86" ry="18" transform="rotate(-22)" fill="none" stroke="#EFE0F7" strokeOpacity="0.45" strokeWidth="1.2" />
          <ellipse cx="0" cy="0" rx="46" ry="16" fill="none" stroke="#6A5CF6" strokeOpacity="0.32" strokeWidth="0.8" />
        </g>

        {/* Y2K Crosshair Reticle Marks in Outer Space */}
        <g stroke="#A9A0FF" strokeOpacity="0.32" strokeWidth="1">
          <path d="M90 250 H112 M101 239 V261" />
          <path d="M1325 650 H1347 M1336 639 V661" />
          <path d="M260 760 H276 M268 752 V768" />
        </g>
      </svg>

      {/* Subtle Corner Coordinate HUD Labels */}
      <span className="font-pixel absolute left-6 top-20 hidden text-[9px] tracking-[0.22em] text-[#A9A0FF]/30 xl:block">
        СЕКТОР 04 // ОРБИТ 365
      </span>
      <span className="font-pixel absolute right-6 bottom-6 hidden text-[9px] tracking-[0.22em] text-[#A9A0FF]/30 xl:block">
        Y2K САНСАР // ZYV-NET
      </span>

      {/* Crisp Micro-Stars */}
      {MICRO_STARS.map((star, idx) => (
        <span
          key={idx}
          className={`absolute rounded-full bg-white ${
            star.twinkle === 'a'
              ? 'y2k-twinkle-a'
              : star.twinkle === 'b'
                ? 'y2k-twinkle-b'
                : ''
          }`}
          style={{
            left: star.x,
            top: star.y,
            width: `${star.size}px`,
            height: `${star.size}px`,
            opacity: star.opacity,
            boxShadow: star.size >= 2 ? '0 0 8px rgba(146, 138, 255, 0.85)' : undefined,
          }}
        />
      ))}

      {/* Glowing 4-Point Y2K Starbursts (desktop/tablet only to keep mobile controls clean) */}
      {Y2K_SPARKLE_STARS.map((spark, idx) => (
        <svg
          key={idx}
          viewBox="0 0 40 40"
          className={`absolute hidden sm:block ${spark.twinkle === 'a' ? 'y2k-twinkle-a' : 'y2k-twinkle-b'}`}
          style={{
            left: spark.x,
            top: spark.y,
            width: `${spark.size}px`,
            height: `${spark.size}px`,
            filter: `drop-shadow(0 0 8px ${spark.tone})`,
          }}
        >
          <path
            d="M20 0 L22.6 16.2 L40 20 L22.6 23.8 L20 40 L17.4 23.8 L0 20 L17.4 16.2 Z"
            fill={spark.tone}
          />
        </svg>
      ))}

      {/* Diagonal Cosmic Comet Streaks */}
      <div
        className="y2k-comet-streak absolute right-[18%] top-[14%] h-[1.5px] w-28 rounded-full bg-gradient-to-r from-white via-[#A9A0FF] to-transparent"
      />
      <div
        className="y2k-comet-streak-delayed absolute right-[48%] top-[34%] h-[1px] w-20 rounded-full bg-gradient-to-r from-white via-[#6D5EF8] to-transparent"
      />

      {/* Y2K Wireframe Perspective Horizon Grid at Lower Space */}
      <div
        className="absolute inset-x-0 bottom-0 h-[34vh] overflow-hidden opacity-55"
        style={{
          maskImage: 'linear-gradient(to top, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.35) 55%, transparent 100%)',
          WebkitMaskImage:
            'linear-gradient(to top, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.35) 55%, transparent 100%)',
        }}
      >
        <div className="y2k-perspective-grid h-[220%] w-full" />
      </div>

      {/* Subtle Y2K Scanline Sheen */}
      <div className="y2k-scanlines absolute inset-0 opacity-20 sm:opacity-45" />
    </div>
  );
};
