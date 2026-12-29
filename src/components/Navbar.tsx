import React from 'react';
import { MessageSquare, Moon, Sun } from 'lucide-react';
import type { ViewRoute } from '../types.ts';
import { BloodDropletLogo, PulseUnderline } from './PixelArtwork.tsx';

interface NavbarProps {
  route: ViewRoute;
  onNavigate: (route: ViewRoute) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  onOpenCli: () => void;
}

const NAV_ITEMS: Array<{ label: string; page: ViewRoute['page'] }> = [
  { label: 'Apps', page: 'catalog' },
  { label: 'Alternatives', page: 'alternatives' },
  { label: 'Compare', page: 'compare' },
  { label: 'For agents', page: 'agents' },
  { label: 'About', page: 'about' },
];

export function Navbar({
  route,
  onNavigate,
  isDark,
  onToggleTheme,
  onOpenCli,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 w-full border-b border-border/80 bg-bg/92 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-4 px-5 sm:px-6">
        {/* Zone 1: Brand mark */}
        <button
          type="button"
          onClick={() => onNavigate({ page: 'landing' })}
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-md"
        >
          <BloodDropletLogo className="w-6 h-6 shrink-0" />
          <span className="text-[19px] font-semibold tracking-[-0.03em] text-on-surface">
            bloodhub
          </span>
        </button>

        {/* Zone 2: Primary navigation */}
        <nav className="hidden md:flex items-center gap-6 lg:gap-7" aria-label="Primary">
          {NAV_ITEMS.map((item) => {
            const active =
              route.page === item.page || (route.page === 'app' && item.page === 'catalog');
            return (
              <button
                key={item.page}
                type="button"
                onClick={() => onNavigate({ page: item.page } as ViewRoute)}
                className={`relative py-1 text-[14px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-sm ${
                  active ? 'text-on-surface' : 'text-text hover:text-on-surface'
                }`}
              >
                {item.label}
                {active && (
                  <span className="pointer-events-none absolute -bottom-2.5 left-1/2 -translate-x-1/2">
                    <PulseUnderline className="w-11 h-3" />
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Utilities + Primary CTA */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            className="flex h-9 w-9 items-center justify-center rounded-full text-text hover:bg-surface-elevated hover:text-on-surface transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => onNavigate({ page: 'about' })}
            aria-label="Community info"
            title="Community & contributing"
            className="hidden sm:flex h-9 w-9 items-center justify-center rounded-full text-text hover:bg-surface-elevated hover:text-on-surface transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <MessageSquare className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onOpenCli}
            className="inline-flex h-9 items-center rounded-full bg-primary px-4 text-[13px] font-semibold text-white hover:bg-tertiary transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tertiary"
          >
            Get BloodHub
          </button>
        </div>
      </div>

      {/* Compact mobile nav row */}
      <nav className="flex md:hidden items-center gap-4 overflow-x-auto border-t border-border/60 px-5 py-2" aria-label="Mobile">
        {NAV_ITEMS.map((item) => {
          const active =
            route.page === item.page || (route.page === 'app' && item.page === 'catalog');
          return (
            <button
              key={item.page}
              type="button"
              onClick={() => onNavigate({ page: item.page } as ViewRoute)}
              className={`text-[13px] font-medium whitespace-nowrap shrink-0 ${
                active ? 'text-primary' : 'text-text'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
