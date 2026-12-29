import React from 'react';

/**
 * Faceted geometric crimson droplet logo mark (inline SVG, never breaks).
 */
export function BloodDropletLogo({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path d="M16 2L26.5 16.5C28.8 22.8 23.8 30 16 30C8.2 30 3.2 22.8 5.5 16.5L16 2Z" fill="#B31222" />
      <path d="M16 2L26.5 16.5L16 20L16 2Z" fill="#FF3B4E" />
      <path d="M16 2L5.5 16.5L16 20L16 2Z" fill="#E6192E" />
      <path d="M5.5 16.5C3.2 22.8 8.2 30 16 30L16 20L5.5 16.5Z" fill="#C41426" />
      <path d="M26.5 16.5C28.8 22.8 23.8 30 16 30L16 20L26.5 16.5Z" fill="#8C0D1A" />
      <path d="M16 20L26.5 16.5L21 26L16 30V20Z" fill="#E6192E" fillOpacity="0.65" />
    </svg>
  );
}

/**
 * Subtle crimson heartbeat pulse underline used beneath the active nav item.
 */
export function PulseUnderline({ className = 'w-11 h-3' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 12" fill="none" className={className} aria-hidden="true">
      <path
        d="M0 7H16L19 2L23 10L26.5 5.5L29 7H48"
        stroke="#E6192E"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Crisp pixel-art crimson top border trim for featured & catalog cards.
 */
export function PixelCardTrim({ seed = 0, className = 'w-full h-3' }: { seed?: number; className?: string }) {
  const cols = 38;
  const rows = 3;
  const rects: React.ReactNode[] = [];
  const palette = ['#E6192E', '#FF3B4E', '#B81324', '#7A0D18', '#3F1218'];

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const hash = ((c * 37 + r * 17 + seed * 53) ^ (c * 13 + seed * 7)) >>> 0;
      const mod = hash % 10;
      if (r === 0) {
        const fill = palette[mod % 3];
        rects.push(<rect key={`${r}-${c}`} x={c * 8} y={0} width={8} height={4} fill={fill} />);
      } else if (r === 1 && mod < 7) {
        const fill = palette[mod % 4];
        rects.push(<rect key={`${r}-${c}`} x={c * 8} y={4} width={8} height={4} fill={fill} />);
      } else if (r === 2 && mod < 4) {
        const fill = palette[(mod % 3) + 1];
        rects.push(<rect key={`${r}-${c}`} x={c * 8} y={8} width={8} height={4} fill={fill} />);
      }
    }
  }

  return (
    <svg
      viewBox={`0 0 ${cols * 8} ${rows * 4}`}
      preserveAspectRatio="none"
      shapeRendering="crispEdges"
      className={className}
      aria-hidden="true"
    >
      <rect x={0} y={0} width={cols * 8} height={4} fill="#5C0E18" />
      {rects}
    </svg>
  );
}

/**
 * Default inline SVG glyph for Blood applications.
 */
export function AppGlyph({ className = 'w-9 h-9' }: { id: string; className?: string }) {
  return <BloodDropletLogo className={className} />;
}

/**
 * High-detail pixel-art server skyline served from standalone cleaned SVG assets for light and dark themes,
 * backed by a rising bottom-to-top crimson glow matching the BloodHub reference aesthetic.
 */
export function PixelServerSkyline({ className = '' }: { className?: string }) {
  return (
    <div className={`relative w-full select-none ${className}`}>
      {/* Broad vertical bottom-to-top crimson atmospheric wash rising behind the skyline into the lower hero */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 z-0 h-[336px] sm:h-[400px] lg:h-[448px] bg-[linear-gradient(to_top,rgba(230,25,46,0.22)_0%,rgba(230,25,46,0.11)_34%,rgba(252,232,234,0.13)_65%,transparent_100%)] dark:bg-[linear-gradient(to_top,rgba(155,16,30,0.38)_0%,rgba(110,12,22,0.19)_36%,rgba(55,8,14,0.07)_68%,transparent_100%)]"
        aria-hidden="true"
      />
      {/* Focused center-bottom crimson bloom right behind the server racks */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 z-0 h-[368px] sm:h-[432px] lg:h-[480px] bg-[radial-gradient(ellipse_62%_68%_at_48%_92%,rgba(230,25,46,0.27)_0%,rgba(240,86,102,0.13)_42%,rgba(252,232,234,0.05)_72%,transparent_100%)] dark:bg-[radial-gradient(ellipse_62%_68%_at_48%_92%,rgba(220,24,44,0.35)_0%,rgba(130,12,24,0.18)_44%,rgba(42,6,12,0.06)_72%,transparent_100%)]"
        aria-hidden="true"
      />
      <img
        src="/server-skyline-light.svg"
        alt=""
        aria-hidden="true"
        className="relative z-10 block dark:hidden w-full h-auto min-h-[120px] object-cover object-bottom [image-rendering:pixelated]"
      />
      <img
        src="/server-skyline.svg"
        alt=""
        aria-hidden="true"
        className="relative z-10 hidden dark:block w-full h-auto min-h-[120px] object-cover object-bottom [image-rendering:pixelated]"
      />
    </div>
  );
}

