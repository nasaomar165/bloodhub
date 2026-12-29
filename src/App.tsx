import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Search, Terminal } from 'lucide-react';
import type {
  CategoryRecord,
  FeatureRecord,
  RegistryIndexSummary,
  ViewRoute,
} from './types.ts';
import { Navbar } from './components/Navbar.tsx';
import {
  AppGlyph,
  BloodDropletLogo,
  PixelCardTrim,
  PixelServerSkyline,
} from './components/PixelArtwork.tsx';
import { CatalogView } from './components/CatalogView.tsx';
import { AppDetailView } from './components/AppDetailView.tsx';
import { AlternativesView } from './components/AlternativesView.tsx';
import { CompareView } from './components/CompareView.tsx';
import { AgentsView } from './components/AgentsView.tsx';
import { AboutView } from './components/AboutView.tsx';
import { ScanStackModal } from './components/ScanStackModal.tsx';
import { GetCliModal } from './components/GetCliModal.tsx';
import { fetchWithRetry } from './utils/fetchWithRetry.ts';

function parseRouteFromLocation(): ViewRoute {
  const rawPath = window.location.pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(window.location.search);

  if (rawPath === '/') return { page: 'landing' };
  if (rawPath === '/apps') {
    return {
      page: 'catalog',
      query: params.get('q') ?? undefined,
      category: params.get('category') ?? undefined,
    };
  }
  if (rawPath.startsWith('/apps/')) {
    const id = decodeURIComponent(rawPath.slice('/apps/'.length));
    if (id && !id.includes('/')) return { page: 'app', id };
  }
  if (rawPath === '/alternatives') {
    return { page: 'alternatives', program: params.get('program') ?? undefined };
  }
  if (rawPath.startsWith('/alternatives/')) {
    const program = decodeURIComponent(rawPath.slice('/alternatives/'.length));
    if (program && !program.includes('/')) return { page: 'alternatives', program };
  }
  if (rawPath === '/compare') {
    const appsParam = params.get('apps');
    const apps = appsParam ? appsParam.split(',').map((s) => s.trim()).filter(Boolean) : undefined;
    return { page: 'compare', apps };
  }
  if (rawPath === '/agents') return { page: 'agents' };
  if (rawPath === '/about') return { page: 'about' };
  return { page: 'landing' };
}

function buildUrlForRoute(next: ViewRoute): string {
  switch (next.page) {
    case 'landing':
      return '/';
    case 'catalog': {
      const params = new URLSearchParams();
      if (next.query) params.set('q', next.query);
      if (next.category) params.set('category', next.category);
      const qs = params.toString();
      return qs ? `/apps?${qs}` : '/apps';
    }
    case 'app':
      return `/apps/${encodeURIComponent(next.id)}/`;
    case 'alternatives':
      return next.program ? `/alternatives/${encodeURIComponent(next.program)}` : '/alternatives';
    case 'compare': {
      if (next.apps && next.apps.length > 0) {
        return `/compare?apps=${next.apps.map(encodeURIComponent).join(',')}`;
      }
      return '/compare';
    }
    case 'agents':
      return '/agents';
    case 'about':
      return '/about';
  }
}

export default function App() {
  const [route, setRoute] = useState<ViewRoute>(() => parseRouteFromLocation());
  const [isDark, setIsDark] = useState(() => {
    try {
      const saved = window.localStorage.getItem('bloodhub-theme');
      if (saved === 'light') return false;
      if (saved === 'dark') return true;
    } catch {
      // Ignore storage access errors
    }
    return true;
  });
  const [heroQuery, setHeroQuery] = useState('');
  const [index, setIndex] = useState<RegistryIndexSummary | null>(null);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [features, setFeatures] = useState<FeatureRecord[]>([]);
  const [scanOpen, setScanOpen] = useState(false);
  const [cliOpen, setCliOpen] = useState(false);
  const heroSearchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      window.localStorage.setItem('bloodhub-theme', isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage access errors
    }
  }, [isDark]);

  useEffect(() => {
    Promise.all([
      fetchWithRetry('/v1/index.json', { cache: 'no-store' }).then((r) => {
        if (!r.ok) throw new Error(`Index request failed (${r.status})`);
        return r.json();
      }),
      fetchWithRetry('/v1/categories', { cache: 'no-store' }).then((r) => {
        if (!r.ok) throw new Error(`Categories request failed (${r.status})`);
        return r.json();
      }),
      fetchWithRetry('/v1/features', { cache: 'no-store' }).then((r) => {
        if (!r.ok) throw new Error(`Features request failed (${r.status})`);
        return r.json();
      }),
    ])
      .then(([idx, cats, feats]) => {
        setIndex(idx as RegistryIndexSummary);
        setCategories((cats as { items: CategoryRecord[] }).items ?? []);
        setFeatures((feats as { items: FeatureRecord[] }).items ?? []);
      })
      .catch((err) => {
        console.error('[BloodHub] Failed to load registry index:', err);
      });
  }, []);

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (
        route.page === 'landing' &&
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        heroSearchRef.current?.focus();
      }
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [route.page]);

  useEffect(() => {
    function onPopState() {
      setRoute(parseRouteFromLocation());
    }
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  function navigate(next: ViewRoute) {
    const nextUrl = buildUrlForRoute(next);
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    if (nextUrl !== currentUrl) {
      window.history.pushState(null, '', nextUrl);
    }
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function submitHeroSearch(e: React.FormEvent) {
    e.preventDefault();
    navigate({ page: 'catalog', query: heroQuery.trim() });
  }

  const totalApps = index?.apps.length ?? 0;
  const popularPicks = useMemo(() => {
    const apps = index?.apps ?? [];
    return [...apps]
      .filter((app) => app.kind === 'application')
      .sort((a, b) => b.stars - a.stars)
      .slice(0, 6);
  }, [index]);

  const { platformSummary, unknownPlatformCount } = useMemo(() => {
    const apps = index?.apps ?? [];
    const seen = new Set<string>();
    let unknownCount = 0;
    for (const app of apps) {
      if (!app.platforms || app.platforms.length === 0) {
        unknownCount += 1;
      } else {
        for (const p of app.platforms) seen.add(p);
      }
    }
    const order = ['windows', 'macos', 'linux'];
    const labels: Record<string, string> = {
      windows: 'Windows',
      macos: 'macOS',
      linux: 'Linux',
    };
    const sorted = order.filter((p) => seen.has(p)).map((p) => labels[p] ?? p);
    let summary = '';
    if (sorted.length === 1) summary = sorted[0];
    else if (sorted.length === 2) summary = `${sorted[0]} and ${sorted[1]}`;
    else if (sorted.length > 2) summary = `${sorted.slice(0, -1).join(', ')} and ${sorted[sorted.length - 1]}`;
    return { platformSummary: summary, unknownPlatformCount: unknownCount };
  }, [index]);

  return (
    <div className="min-h-screen flex flex-col bg-bg text-on-surface transition-colors duration-200">
      <Navbar
        route={route}
        onNavigate={navigate}
        isDark={isDark}
        onToggleTheme={() => setIsDark((v) => !v)}
        onOpenCli={() => setCliOpen(true)}
      />

      <main className="flex-1 flex flex-col min-w-0">
        {route.page === 'landing' && (
          <div className="relative flex flex-1 flex-col justify-between overflow-hidden">
            {/* Hero Section */}
            <section className="relative z-10 mx-auto w-full min-w-0 max-w-[1200px] px-5 pt-10 pb-10 sm:px-6 lg:pt-14 lg:pb-12">
              <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
                {/* Left Column */}
                <div className="lg:col-span-7">
                  <h1 className="hero-headline text-[42px] sm:text-[54px] lg:text-[60px] font-semibold leading-[1.03] tracking-[-0.035em] text-on-surface">
                    There&apos;s a{' '}
                    <span className="inline-flex items-center align-middle -mt-1.5 mr-1">
                      <BloodDropletLogo className="w-9 h-9 sm:w-11 sm:h-11" />
                    </span>
                    <span className="text-primary">Blood</span>
                    <br />
                    alternative for that.
                  </h1>

                  <p className="mt-5 max-w-lg text-[17px] leading-[1.55] text-text">
                    {platformSummary
                      ? `The BloodHub store lists ${totalApps} open-source projects written in Blood, with prebuilt archives for ${platformSummary}${unknownPlatformCount > 0 ? ` (${unknownPlatformCount} source-only)` : ''}.`
                      : `The BloodHub store lists ${totalApps} open-source projects written in Blood.`}
                  </p>

                  <form onSubmit={submitHeroSearch} className="mt-8 max-w-xl">
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" />
                      <input
                        ref={heroSearchRef}
                        type="text"
                        value={heroQuery}
                        onChange={(e) => setHeroQuery(e.target.value)}
                        placeholder="Search a program you use, like grep or pip"
                        className="h-14 w-full rounded-[12px] border border-border-strong bg-surface pl-12 pr-14 text-[16px] text-on-surface placeholder:text-muted focus:border-primary focus:outline-none transition-colors"
                      />
                      <kbd className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 rounded-[7px] border border-border-strong bg-surface-elevated px-2.5 py-1 font-mono text-[12px] text-muted">
                        /
                      </kbd>
                    </div>
                  </form>

                  <div className="mt-5 flex flex-wrap items-center gap-6 text-[15px]">
                    <button
                      type="button"
                      onClick={() => navigate({ page: 'catalog' })}
                      className="inline-flex items-center gap-1.5 font-medium text-primary hover:text-tertiary transition-colors"
                    >
                      <span>Browse all {totalApps} apps</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setCliOpen(true)}
                      className="inline-flex items-center gap-2 font-medium text-text hover:text-on-surface transition-colors"
                    >
                      <Terminal className="h-4 w-4" />
                      <span>Get the CLI</span>
                    </button>
                  </div>
                </div>

                {/* Right Column: Popular Picks Card */}
                <div className="lg:col-span-5">
                  <div className="overflow-hidden rounded-[18px] border border-border bg-surface">
                    <PixelCardTrim seed={1} className="w-full h-3.5 block" />
                    <div className="p-6">
                      <div className="flex items-center justify-between gap-4">
                        <h2 className="text-[15px] font-semibold text-on-surface">
                          Popular picks today
                        </h2>
                        <button
                          type="button"
                          onClick={() => navigate({ page: 'catalog' })}
                          className="text-[13.5px] font-medium text-primary hover:text-tertiary transition-colors whitespace-nowrap"
                        >
                          See all {totalApps}
                        </button>
                      </div>

                      <div className="mt-5 grid grid-cols-3 gap-x-4 gap-y-6">
                        {popularPicks.map((app) => {
                          const target = app.alternatives_to[0]?.name ?? app.category;
                          return (
                            <button
                              key={app.id}
                              type="button"
                              onClick={() => navigate({ page: 'app', id: app.id })}
                              className="group flex flex-col items-center rounded-[12px] px-2 py-2.5 text-center hover:bg-surface-elevated transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            >
                              <AppGlyph
                                id={app.id}
                                className="h-10 w-10 transition-transform duration-150 group-hover:scale-105"
                              />
                              <span className="mt-2.5 text-[14px] font-semibold text-on-surface">
                                {app.name}
                              </span>
                              <span className="mt-0.5 text-[12px] text-muted truncate max-w-full">
                                for {target}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      <div className="mt-6 flex flex-col gap-3 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-[13px] leading-snug text-text">
                          <strong className="font-semibold text-on-surface">
                            Infuse your stack.
                          </strong>{' '}
                          Find a Blood alternative for every program you use.
                        </p>
                        <button
                          type="button"
                          onClick={() => setScanOpen(true)}
                          className="inline-flex h-11 items-center justify-center gap-1.5 rounded-[12px] bg-on-surface px-4 text-[14px] font-semibold text-bg hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
                        >
                          <span>Scan stack</span>
                          <ArrowRight className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Bottom Anchored Pixel-Art Server Rack & Pulse Skyline */}
            <div className="mt-auto w-full">
              <PixelServerSkyline />
            </div>
          </div>
        )}

        {route.page === 'catalog' && (
          <CatalogView
            initialQuery={route.query}
            initialCategory={route.category}
            categories={categories}
            features={features}
            totalApps={totalApps}
            unknownPlatformCount={unknownPlatformCount}
            onNavigate={navigate}
          />
        )}

        {route.page === 'app' && (
          <AppDetailView id={route.id} onNavigate={navigate} />
        )}

        {route.page === 'alternatives' && index && (
          <AlternativesView
            index={index}
            initialProgram={route.program}
            onNavigate={navigate}
          />
        )}

        {route.page === 'compare' && index && (
          <CompareView
            index={index}
            initialApps={route.apps}
            onNavigate={navigate}
          />
        )}

        {route.page === 'agents' && <AgentsView />}

        {route.page === 'about' && <AboutView />}
      </main>

      {/* Attribution Footer */}
      <footer className="border-t border-border bg-bg py-5">
        <div className="mx-auto flex max-w-[1200px] flex-col items-center justify-between gap-2 px-5 text-[13px] text-muted sm:flex-row sm:px-6">
          <span>Inspired by Rustyard — built for the Blood community.</span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => navigate({ page: 'agents' })}
              className="hover:text-on-surface transition-colors"
            >
              API &amp; MCP
            </button>
            <button
              type="button"
              onClick={() => navigate({ page: 'about' })}
              className="hover:text-on-surface transition-colors"
            >
              Add an app
            </button>
            <span className="font-mono text-[12px]">schema=1 · offline snapshot</span>
          </div>
        </div>
      </footer>

      <ScanStackModal
        open={scanOpen}
        onClose={() => setScanOpen(false)}
        onNavigate={navigate}
      />
      <GetCliModal open={cliOpen} onClose={() => setCliOpen(false)} />
    </div>
  );
}
