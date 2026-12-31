import React, { useEffect, useState } from 'react';
import { Github, MessageSquare, Moon, Star, Sun } from 'lucide-react';
import type { ViewRoute } from '../types.ts';
import { BloodDropletLogo, PulseUnderline } from './PixelArtwork.tsx';
import { REPO_URL } from '../../core/src/site.ts';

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
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-40 w-full pointer-events-none transition-[padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
        scrolled ? 'px-3 pt-3 sm:px-4 sm:pt-3.5' : 'px-0 pt-0'
      }`}
    >
      <div
        className={`pointer-events-auto mx-auto border transition-[max-width,border-radius,background-color,border-color,box-shadow,backdrop-filter] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
          scrolled
            ? 'max-w-[840px] rounded-[20px] md:rounded-full border-black/10 bg-white/60 backdrop-blur-xl backdrop-saturate-150 shadow-[0_10px_32px_rgba(13,12,13,0.10),inset_0_1px_0_rgba(255,255,255,0.75)] dark:border-white/14 dark:bg-[#161517]/55 dark:shadow-[0_14px_42px_rgba(0,0,0,0.58),inset_0_1px_0_rgba(255,255,255,0.12)]'
            : 'max-w-full rounded-none border-transparent border-b-border/80 bg-bg/85 backdrop-blur-md'
        }`}
      >
        <div
          className={`mx-auto flex items-center justify-between transition-[max-width,height,padding,gap] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
            scrolled
              ? 'max-w-[840px] h-[52px] pl-4 pr-2 sm:pl-5 sm:pr-2 gap-3 md:gap-5'
              : 'max-w-[1200px] h-16 px-5 sm:px-6 gap-4'
          }`}
        >
          {/* Zone 1: Brand mark */}
          <button
            type="button"
            onClick={() => onNavigate({ page: 'landing' })}
            className="flex items-center gap-2 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-md"
          >
            <BloodDropletLogo
              className={`shrink-0 transition-[width,height] duration-300 motion-reduce:transition-none ${
                scrolled ? 'w-5 h-5' : 'w-6 h-6'
              }`}
            />
            <span
              className={`font-semibold tracking-[-0.03em] text-on-surface transition-[font-size] duration-300 motion-reduce:transition-none ${
                scrolled ? 'text-[17px]' : 'text-[19px]'
              }`}
            >
              bloodhub
            </span>
          </button>

          {/* Zone 2: Primary navigation */}
          <nav
            className={`hidden md:flex items-center transition-[gap] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
              scrolled ? 'gap-4 lg:gap-5' : 'gap-6 lg:gap-7'
            }`}
            aria-label="Primary"
          >
            {NAV_ITEMS.map((item) => {
              const active =
                route.page === item.page || (route.page === 'app' && item.page === 'catalog');
              return (
                <button
                  key={item.page}
                  type="button"
                  onClick={() => onNavigate({ page: item.page } as ViewRoute)}
                  className={`relative py-1 font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-sm ${
                    scrolled ? 'text-[13.5px]' : 'text-[14px]'
                  } ${active ? 'text-on-surface' : 'text-text hover:text-on-surface'}`}
                >
                  {item.label}
                  {active && (
                    <span
                      className={`pointer-events-none absolute left-1/2 -translate-x-1/2 transition-[bottom] duration-300 motion-reduce:transition-none ${
                        scrolled ? '-bottom-1.5' : '-bottom-2.5'
                      }`}
                    >
                      <PulseUnderline className="w-10 h-2.5" />
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Utilities + Primary CTA */}
          <div
            className={`flex items-center shrink-0 transition-[gap] duration-300 motion-reduce:transition-none ${
              scrolled ? 'gap-1.5' : 'gap-2.5 max-[399px]:gap-1.5'
            }`}
          >
            <a
              href={REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Star BloodHub on GitHub"
              title="Star BloodHub on GitHub"
              className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-border-strong bg-transparent px-3 max-[399px]:px-2 text-[13px] font-semibold text-on-surface hover:bg-surface-elevated transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <Github className="h-4 w-4" />
              <span className={scrolled ? 'hidden' : 'hidden sm:inline'}>Star</span>
              <Star className="h-3.5 w-3.5 fill-orange-500 text-orange-500 max-[399px]:hidden" />
            </a>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              className="flex h-8 w-8 items-center justify-center rounded-full text-text hover:bg-surface-elevated hover:text-on-surface transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => onNavigate({ page: 'about' })}
              aria-label="Community info"
              title="Community & contributing"
              className={`hidden h-8 w-8 items-center justify-center rounded-full text-text hover:bg-surface-elevated hover:text-on-surface transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                scrolled ? 'lg:flex' : 'sm:flex'
              }`}
            >
              <MessageSquare className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onOpenCli}
              className={`inline-flex items-center rounded-full bg-primary font-semibold text-white hover:bg-tertiary transition-all duration-300 motion-reduce:transition-none whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tertiary ${
                scrolled ? 'h-8.5 px-3.5 text-[12.5px]' : 'h-9 px-4 text-[13px]'
              }`}
            >
              Get BloodHub
            </button>
          </div>
        </div>

        {/* Compact mobile nav row */}
        <nav
          className={`flex md:hidden items-center justify-between gap-2 overflow-x-auto scrollbar-none px-4 transition-[padding,border-color] duration-300 motion-reduce:transition-none ${
            scrolled ? 'border-t border-border/50 py-1.5' : 'border-t border-border/60 py-2'
          }`}
          aria-label="Mobile"
        >
          {NAV_ITEMS.map((item) => {
            const active =
              route.page === item.page || (route.page === 'app' && item.page === 'catalog');
            return (
              <button
                key={item.page}
                type="button"
                onClick={() => onNavigate({ page: item.page } as ViewRoute)}
                className={`text-[12.5px] font-medium whitespace-nowrap shrink-0 ${
                  active ? 'text-primary' : 'text-text'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
