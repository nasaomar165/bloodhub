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
 * Minimalist crimson inline SVG glyphs tailored to what each Blood application does.
 */
export function AppGlyph({ id, className = 'w-9 h-9' }: { id: string; className?: string }) {
  switch (id) {
    // Film / video / recording / streaming
    case 'bloodshot':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <rect x="6" y="13" width="28" height="20" rx="3" stroke="#E6192E" strokeWidth="2.4" />
          <path d="M6 13L10 7H30L34 13" stroke="#E6192E" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M13 7L16 13M22 7L25 13" stroke="#FF3B4E" strokeWidth="2" strokeLinecap="round" />
          <path d="M17 19L26 23L17 27V19Z" fill="#FF3B4E" />
        </svg>
      );
    case 'bloodmotion':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <rect x="5" y="9" width="24" height="18" rx="3" stroke="#E6192E" strokeWidth="2.4" />
          <path d="M11 21L15 15L19 19L23 14" stroke="#FF3B4E" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M29 18L35 14V26L29 22" stroke="#E6192E" strokeWidth="2.3" strokeLinejoin="round" />
          <path d="M9 32H25" stroke="#FF3B4E" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="15" cy="32" r="2.2" fill="#E6192E" />
        </svg>
      );
    case 'clot':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <rect x="5" y="8" width="30" height="24" rx="4" stroke="#E6192E" strokeWidth="2.4" />
          <circle cx="20" cy="20" r="7.5" stroke="#E6192E" strokeWidth="2.2" />
          <circle cx="20" cy="20" r="4" fill="#FF3B4E" />
        </svg>
      );
    case 'torrential':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <circle cx="20" cy="20" r="13.5" stroke="#E6192E" strokeWidth="2.4" />
          <path d="M17 14L27 20L17 26V14Z" fill="#FF3B4E" />
          <path d="M20 4V9M20 31V36" stroke="#FF3B4E" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );

    // Browsers / scraping / automation
    case 'blood-browser':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <circle cx="20" cy="20" r="13" stroke="#E6192E" strokeWidth="2.4" />
          <ellipse cx="20" cy="20" rx="6" ry="13" stroke="#FF3B4E" strokeWidth="2" />
          <path d="M7.5 16H32.5M7.5 24H32.5" stroke="#E6192E" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'bloodwright':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <rect x="5" y="8" width="30" height="24" rx="3.5" stroke="#E6192E" strokeWidth="2.4" />
          <path d="M5 14H35" stroke="#E6192E" strokeWidth="2.2" />
          <path d="M14 23L18 27L26 19" stroke="#FF3B4E" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'firecrawl-blood':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <path
            d="M20 5C20 5 30 13 30 22.5C30 28.5 25.5 33 20 33C14.5 33 10 28.5 10 22.5C10 18 12.8 14 14.5 12C14.5 12 14.5 16 17.5 17C16.5 12.5 20 5 20 5Z"
            stroke="#E6192E"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path
            d="M20 19C20 19 24 22.5 24 26C24 28.2 22.2 30 20 30C17.8 30 16 28.2 16 26C16 22.5 20 19 20 19Z"
            fill="#FF3B4E"
          />
        </svg>
      );

    // 3D / CAD / graphics / wallpapers
    case 'baku':
    case 'blood-blender':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <path d="M20 6L32 13V27L20 34L8 27V13L20 6Z" stroke="#E6192E" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M8 13L20 20L32 13" stroke="#FF3B4E" strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M20 20V34" stroke="#E6192E" strokeWidth="2.2" />
          <circle cx="20" cy="20" r="2.8" fill="#FF3B4E" />
        </svg>
      );
    case 'threeblood':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <path d="M20 6L34 30H6L20 6Z" stroke="#E6192E" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M20 6L20 30M13 18L27 18" stroke="#FF3B4E" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'kicad-blood':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <rect x="11" y="11" width="18" height="18" rx="2.5" stroke="#E6192E" strokeWidth="2.4" />
          <rect x="16" y="16" width="8" height="8" rx="1" fill="#FF3B4E" />
          <path d="M15 6V11M20 6V11M25 6V11M15 29V34M20 29V34M25 29V34M6 15H11M6 20H11M6 25H11M29 15H34M29 20H34M29 25H34" stroke="#E6192E" strokeWidth="2.1" strokeLinecap="round" />
        </svg>
      );
    case 'raylib-blood':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <rect x="6" y="12" width="28" height="17" rx="5" stroke="#E6192E" strokeWidth="2.4" />
          <path d="M12 20.5H18M15 17.5V23.5" stroke="#FF3B4E" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="25.5" cy="19" r="1.8" fill="#FF3B4E" />
          <circle cx="28.5" cy="22" r="1.8" fill="#E6192E" />
        </svg>
      );
    case 'dormer':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <rect x="6" y="10" width="20" height="20" rx="3" stroke="#E6192E" strokeWidth="2.3" />
          <rect x="14" y="6" width="20" height="20" rx="3" stroke="#FF3B4E" strokeWidth="2.3" />
          <circle cx="24" cy="16" r="3" fill="#FF3B4E" />
        </svg>
      );
    case 'sanguina':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <rect x="5" y="8" width="30" height="22" rx="3.5" stroke="#E6192E" strokeWidth="2.4" />
          <path d="M7 26L15 18L22 24L27 20L33 26" stroke="#FF3B4E" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="26.5" cy="14" r="2.3" fill="#FF3B4E" />
          <path d="M14 34H26" stroke="#E6192E" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );

    // Mobile / UI frameworks
    case 'blood-native':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <rect x="11" y="5" width="18" height="30" rx="4" stroke="#E6192E" strokeWidth="2.4" />
          <path d="M17 9H23" stroke="#FF3B4E" strokeWidth="2" strokeLinecap="round" />
          <circle cx="20" cy="30" r="1.8" fill="#FF3B4E" />
          <path d="M15 20L18 16L21 22L24 18" stroke="#FF3B4E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'vorma':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <path d="M20 6L34 13.5L20 21L6 13.5L20 6Z" stroke="#FF3B4E" strokeWidth="2.3" strokeLinejoin="round" />
          <path d="M6 20L20 27.5L34 20" stroke="#E6192E" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M6 26.5L20 34L34 26.5" stroke="#E6192E" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'ferroui':
    case 'bloodui':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <rect x="6" y="7" width="12" height="12" rx="2.5" stroke="#E6192E" strokeWidth="2.3" />
          <rect x="22" y="7" width="12" height="12" rx="2.5" fill="#FF3B4E" fillOpacity="0.22" stroke="#FF3B4E" strokeWidth="2.3" />
          <rect x="6" y="23" width="28" height="10" rx="2.5" stroke="#E6192E" strokeWidth="2.3" />
        </svg>
      );

    // Disk / containers / VMs / displays
    case 'cyriltovena-leech':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <circle cx="20" cy="20" r="13" stroke="#E6192E" strokeWidth="2.4" />
          <path d="M20 7V20L30 27" stroke="#FF3B4E" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="20" cy="20" r="3.5" fill="#FF3B4E" />
        </svg>
      );
    case 'boxcrane':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <rect x="6" y="13" width="28" height="19" rx="3" stroke="#E6192E" strokeWidth="2.4" />
          <path d="M13 13V9C13 7.5 14 6.5 15.5 6.5H24.5C26 6.5 27 7.5 27 9V13" stroke="#FF3B4E" strokeWidth="2.2" />
          <path d="M13 19V26M20 19V26M27 19V26" stroke="#FF3B4E" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'bpack':
    case 'thorn':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <path d="M20 6L33 13V27L20 34L7 27V13L20 6Z" stroke="#E6192E" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M7 13L20 20L33 13M20 20V34" stroke="#E6192E" strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M13.5 9.5L26.5 16.5" stroke="#FF3B4E" strokeWidth="2.1" strokeLinecap="round" />
        </svg>
      );
    case 'bloodvm':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <rect x="7" y="7" width="26" height="26" rx="4" stroke="#E6192E" strokeWidth="2.4" />
          <path d="M22 11L14 21H20L18 29L26 19H20L22 11Z" fill="#FF3B4E" />
        </svg>
      );
    case 'libwayland-blood':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <rect x="6" y="8" width="19" height="15" rx="2.5" stroke="#E6192E" strokeWidth="2.4" />
          <rect x="15" y="17" width="19" height="15" rx="2.5" fill="#FF3B4E" fillOpacity="0.18" stroke="#FF3B4E" strokeWidth="2.4" />
        </svg>
      );

    // Mail / music / office / remote desktop / canvas
    case 'crypt':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <rect x="5" y="9" width="30" height="22" rx="3.5" stroke="#E6192E" strokeWidth="2.4" />
          <path d="M6.5 11.5L20 22L33.5 11.5" stroke="#FF3B4E" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'bloodify':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <circle cx="20" cy="20" r="13.5" stroke="#E6192E" strokeWidth="2.4" />
          <path d="M12.5 16.5C17.5 14.5 23 15 27.5 17.5" stroke="#FF3B4E" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M13.5 21.5C17.5 20 22 20.3 25.5 22.3" stroke="#FF3B4E" strokeWidth="2.3" strokeLinecap="round" />
          <path d="M15 26C18 25 21.2 25.3 23.8 26.8" stroke="#E6192E" strokeWidth="2.1" strokeLinecap="round" />
        </svg>
      );
    case 'blood-office':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <rect x="8" y="6" width="24" height="28" rx="3" stroke="#E6192E" strokeWidth="2.4" />
          <path d="M13 13H27M13 19H27M13 25H21" stroke="#FF3B4E" strokeWidth="2.2" strokeLinecap="round" />
          <rect x="23" y="23" width="4.5" height="4.5" rx="1" fill="#FF3B4E" />
        </svg>
      );
    case 'blooddesk':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <rect x="5" y="7" width="21" height="15" rx="2.5" stroke="#E6192E" strokeWidth="2.3" />
          <rect x="14" y="18" width="21" height="15" rx="2.5" stroke="#FF3B4E" strokeWidth="2.3" />
          <path d="M21 25.5H28M25.5 23L28 25.5L25.5 28" stroke="#FF3B4E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'napkin-canvas':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <rect x="5" y="6" width="30" height="28" rx="4" stroke="#E6192E" strokeWidth="2.4" />
          <rect x="10" y="11" width="11" height="11" rx="2" fill="#FF3B4E" fillOpacity="0.24" stroke="#FF3B4E" strokeWidth="2" />
          <rect x="24" y="11" width="6" height="18" rx="1.5" stroke="#E6192E" strokeWidth="2" />
          <rect x="10" y="25" width="11" height="4" rx="1.5" fill="#E6192E" />
        </svg>
      );

    // Databases / search / map clusters
    case 'bloodql':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <ellipse cx="20" cy="11" rx="11" ry="4.5" stroke="#E6192E" strokeWidth="2.4" />
          <path d="M9 11V28C9 30.5 13.9 32.5 20 32.5C26.1 32.5 31 30.5 31 28V11" stroke="#E6192E" strokeWidth="2.4" />
          <path d="M9 19.5C9 22 13.9 24 20 24C26.1 24 31 22 31 19.5" stroke="#FF3B4E" strokeWidth="2.1" />
        </svg>
      );
    case 'blooddb':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <ellipse cx="17" cy="11" rx="9" ry="4" stroke="#E6192E" strokeWidth="2.3" />
          <path d="M8 11V27C8 29.2 12 31 17 31C22 31 26 29.2 26 27V11" stroke="#E6192E" strokeWidth="2.3" />
          <circle cx="30" cy="14" r="3" stroke="#FF3B4E" strokeWidth="2.1" />
          <circle cx="30" cy="27" r="3" fill="#FF3B4E" />
          <path d="M30 17V24" stroke="#FF3B4E" strokeWidth="2" />
        </svg>
      );
    case 'pulse':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <rect x="6" y="7" width="28" height="26" rx="5" stroke="#E6192E" strokeWidth="2.4" />
          <path d="M9 21H14L17 13L21 27L24.5 18L26.5 21H31" stroke="#FF3B4E" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'blood-supercluster':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <circle cx="14" cy="15" r="4" fill="#E6192E" />
          <circle cx="27" cy="13" r="5" stroke="#FF3B4E" strokeWidth="2.3" />
          <circle cx="21" cy="27" r="6" stroke="#E6192E" strokeWidth="2.3" />
          <circle cx="21" cy="27" r="2.2" fill="#FF3B4E" />
          <path d="M17.5 14.5L22 13.8M16 18.5L18.5 22M25 17.5L23.5 21.5" stroke="#FF3B4E" strokeWidth="1.8" />
        </svg>
      );
    case 'dora':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <circle cx="17" cy="17" r="9.5" stroke="#E6192E" strokeWidth="2.4" />
          <circle cx="14.5" cy="15" r="1.8" fill="#FF3B4E" />
          <circle cx="20" cy="19.5" r="1.8" fill="#FF3B4E" />
          <path d="M15.8 16.2L18.8 18.5" stroke="#FF3B4E" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M24 24L32.5 32.5" stroke="#E6192E" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );

    // Dev tools / compilers / LLMs / agents / CLI / git / Python
    case 'heman10x-ngu-llama.blood':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <circle cx="20" cy="20" r="12" stroke="#E6192E" strokeWidth="2.3" />
          <circle cx="20" cy="12" r="2.3" fill="#FF3B4E" />
          <circle cx="13" cy="24" r="2.3" fill="#FF3B4E" />
          <circle cx="27" cy="24" r="2.3" fill="#FF3B4E" />
          <path d="M20 14.3L14.3 22.3M20 14.3L25.7 22.3M15.3 24H24.7" stroke="#FF3B4E" strokeWidth="2" />
        </svg>
      );
    case 'bloody-tsc':
    case 'php-blood':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <path d="M14 11L6 20L14 29" stroke="#E6192E" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M26 11L34 20L26 29" stroke="#E6192E" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M22.5 9L17.5 31" stroke="#FF3B4E" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    case 'v8-blood':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <path d="M20 6L33 13V27L20 34L7 27V13L20 6Z" stroke="#E6192E" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M15 14L20 26L25 14" stroke="#FF3B4E" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'blood-web':
    case 'wirelab':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <rect x="6" y="7" width="28" height="10" rx="2.5" stroke="#E6192E" strokeWidth="2.3" />
          <rect x="6" y="23" width="28" height="10" rx="2.5" stroke="#E6192E" strokeWidth="2.3" />
          <circle cx="12" cy="12" r="2" fill="#FF3B4E" />
          <circle cx="12" cy="28" r="2" fill="#FF3B4E" />
          <path d="M18 12H29M18 28H29M20 17V23" stroke="#FF3B4E" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'bit':
    case 'bh':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <circle cx="13" cy="10" r="3.5" stroke="#E6192E" strokeWidth="2.3" />
          <circle cx="13" cy="30" r="3.5" stroke="#E6192E" strokeWidth="2.3" />
          <circle cx="27" cy="17" r="3.5" stroke="#FF3B4E" strokeWidth="2.3" />
          <path d="M13 13.5V26.5M27 20.5C27 25 20 25 16.5 28" stroke="#E6192E" strokeWidth="2.3" strokeLinecap="round" />
        </svg>
      );
    case 'bpip':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <path d="M20 6L33 13V27L20 34L7 27V13L20 6Z" stroke="#E6192E" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M20 14V26M15 21L20 26L25 21" stroke="#FF3B4E" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'uv-blood':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <path d="M22.5 5L11 22H19.5L17.5 35L29 18H20.5L22.5 5Z" stroke="#E6192E" strokeWidth="2.4" fill="#FF3B4E" fillOpacity="0.24" strokeLinejoin="round" />
        </svg>
      );
    case 'batuin':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <circle cx="20" cy="20" r="13" stroke="#E6192E" strokeWidth="2.4" />
          <path d="M20 12V20L26 23.5" stroke="#FF3B4E" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'batatui':
    case 'b3code':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <rect x="5" y="7" width="30" height="26" rx="4" stroke="#E6192E" strokeWidth="2.4" />
          <path d="M5 14H35M20 14V33" stroke="#E6192E" strokeWidth="2.1" />
          <path d="M10 20L13.5 23L10 26" stroke="#FF3B4E" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M24.5 20.5H30M24.5 25.5H28.5" stroke="#FF3B4E" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'bliggity':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <rect x="5" y="8" width="30" height="24" rx="4" stroke="#E6192E" strokeWidth="2.4" />
          <path d="M12 15L18 20L12 25" stroke="#FF3B4E" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M21 25H28" stroke="#E6192E" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    case 'pi-blood':
    case 'bloodborne':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <path d="M9 12H31" stroke="#E6192E" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M15 12V29M25 12V26C25 28 26.5 29.5 28.5 29.5" stroke="#FF3B4E" strokeWidth="2.8" strokeLinecap="round" />
        </svg>
      );
    case 'btorrent':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <circle cx="20" cy="9" r="3.5" stroke="#FF3B4E" strokeWidth="2.2" />
          <circle cx="10" cy="29" r="3.5" stroke="#E6192E" strokeWidth="2.2" />
          <circle cx="30" cy="29" r="3.5" stroke="#E6192E" strokeWidth="2.2" />
          <path d="M18.3 12.2L11.7 25.8M21.7 12.2L28.3 25.8M13.5 29H26.5" stroke="#E6192E" strokeWidth="2.1" />
        </svg>
      );
    case 'blood-anything':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <path d="M30 16A11 11 0 0 0 11.5 13L9 15.5" stroke="#E6192E" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M10 24A11 11 0 0 0 28.5 27L31 24.5" stroke="#FF3B4E" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M9 10.5V15.5H14" stroke="#E6192E" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M31 29.5V24.5H26" stroke="#FF3B4E" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    default:
      return <BloodDropletLogo className={className} />;
  }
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
        loading="lazy"
        decoding="async"
        alt=""
        aria-hidden="true"
        className="relative z-10 block dark:hidden w-full h-auto min-h-[120px] object-cover object-bottom [image-rendering:pixelated]"
      />
      <img
        src="/server-skyline.svg"
        loading="lazy"
        decoding="async"
        alt=""
        aria-hidden="true"
        className="relative z-10 hidden dark:block w-full h-auto min-h-[120px] object-cover object-bottom [image-rendering:pixelated]"
      />
    </div>
  );
}

