import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Search, Terminal, X } from 'lucide-react';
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
import { ScanStackModal } from './components/ScanStackModal.tsx';
import { GetCliModal } from './components/GetCliModal.tsx';
import { WhyBloodHub } from './components/WhyBloodHub.tsx';
import { fetchWithRetry } from './utils/fetchWithRetry.ts';
import { REPO_URL } from '../core/src/site.ts';

// Each page is downloaded the first time it is opened.
const CatalogView = lazy(() => import('./components/CatalogView.tsx').then((m) => ({ default: m.CatalogView })));
const AppDetailView = lazy(() => import('./components/AppDetailView.tsx').then((m) => ({ default: m.AppDetailView })));
const AlternativesView = lazy(() => import('./components/AlternativesView.tsx').then((m) => ({ default: m.AlternativesView })));
const CompareView = lazy(() => import('./components/CompareView.tsx').then((m) => ({ default: m.CompareView })));
const AgentsView = lazy(() => import('./components/AgentsView.tsx').then((m) => ({ default: m.AgentsView })));
const AboutView = lazy(() => import('./components/AboutView.tsx').then((m) => ({ default: m.AboutView })));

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
  const [heroSearchOpen, setHeroSearchOpen] = useState(false);
  const [heroActiveIndex, setHeroActiveIndex] = useState(-1);
  const [index, setIndex] = useState<RegistryIndexSummary | null>(null);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [features, setFeatures] = useState<FeatureRecord[]>([]);
  const [scanOpen, setScanOpen] = useState(false);
  const [cliOpen, setCliOpen] = useState(false);
  const [indexError, setIndexError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const heroSearchRef = useRef<HTMLInputElement>(null);
  const heroSearchBoxRef = useRef<HTMLDivElement>(null);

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
    setIndexError(null);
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
        setIndexError((err as Error).message);
      });
  }, [reloadKey]);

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
        setHeroSearchOpen(true);
        setHeroActiveIndex(-1);
      } else if (e.key === 'Escape' && heroSearchOpen) {
        setHeroSearchOpen(false);
        setHeroActiveIndex(-1);
        heroSearchRef.current?.blur();
      }
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [route.page, heroSearchOpen]);

  useEffect(() => {
    if (!heroSearchOpen) return;
    function handleOutsideClick(e: MouseEvent) {
      if (heroSearchBoxRef.current && !heroSearchBoxRef.current.contains(e.target as Node)) {
        setHeroSearchOpen(false);
        setHeroActiveIndex(-1);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [heroSearchOpen]);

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

  const cleanHeroQuery = heroQuery.trim().replace(/^\/+/, '').trim();

  function submitHeroSearch(e: React.FormEvent) {
    e.preventDefault();
    const preview = heroSearchMatches.slice(0, 3);
    if (heroSearchOpen && heroActiveIndex >= 0 && preview[heroActiveIndex]) {
      setHeroSearchOpen(false);
      navigate({ page: 'app', id: preview[heroActiveIndex].app.id });
      return;
    }
    setHeroSearchOpen(false);
    navigate({ page: 'catalog', query: cleanHeroQuery || undefined });
  }

  const totalApps = index?.apps.length ?? 0;
  const heroSearchMatches = useMemo(() => {
    const apps = index?.apps ?? [];
    const q = cleanHeroQuery.toLowerCase();
    const results: Array<{
      app: (typeof apps)[number];
      score: number;
      matchedAltName: string | null;
    }> = [];

    for (const app of apps) {
      const blockedPenalty = app.blocked_reason ? -1000 : 0;
      if (!q) {
        results.push({
          app,
          score: blockedPenalty + (app.alternatives_to.length > 0 ? 10 : 0),
          matchedAltName: app.alternatives_to[0]?.name ?? null,
        });
        continue;
      }

      const idLower = app.id.toLowerCase();
      const nameLower = app.name.toLowerCase();
      const catLower = app.category.toLowerCase();
      const descLower = app.description.toLowerCase();
      const matchedAlt = app.alternatives_to.find(
        (alt) => alt.id.toLowerCase().includes(q) || alt.name.toLowerCase().includes(q)
      );

      let score = 0;
      if (idLower === q || nameLower === q) score += 220;
      else if (matchedAlt && (matchedAlt.id.toLowerCase() === q || matchedAlt.name.toLowerCase() === q)) score += 200;
      else if (idLower.includes(q) || nameLower.includes(q)) score += 110;
      else if (matchedAlt) score += 90;
      else if (catLower.includes(q)) score += 45;
      else if (descLower.includes(q)) score += 25;
      else continue;

      results.push({
        app,
        score: score + blockedPenalty,
        matchedAltName: matchedAlt?.name ?? app.alternatives_to[0]?.name ?? null,
      });
    }

    results.sort((a, b) => {
      const aBlocked = Boolean(a.app.blocked_reason);
      const bBlocked = Boolean(b.app.blocked_reason);
      if (aBlocked !== bBlocked) return aBlocked ? 1 : -1;
      return b.score - a.score || b.app.stars - a.app.stars || a.app.id.localeCompare(b.app.id);
    });
    return results;
  }, [index, cleanHeroQuery]);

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
                      ? `The BloodHub store lists ${totalApps} open-source projects from the Blood ecosystem, with prebuilt archives for ${platformSummary}${unknownPlatformCount > 0 ? ` (${unknownPlatformCount} source-only)` : ''}.`
                      : `The BloodHub store lists ${totalApps} open-source projects from the Blood ecosystem.`}
                  </p>

                  <form onSubmit={submitHeroSearch} className="relative z-30 mt-8 h-14 max-w-xl">
                    <div
                      ref={heroSearchBoxRef}
                      className={`absolute inset-x-0 top-0 rounded-[14px] border bg-surface transition-colors ${
                        heroSearchOpen ? 'border-primary shadow-xl' : 'border-border-strong'
                      }`}
                    >
                      <Search className="pointer-events-none absolute left-4 top-[28px] h-5 w-5 -translate-y-1/2 text-muted" />
                      <input
                        ref={heroSearchRef}
                        type="text"
                        value={heroQuery}
                        onChange={(e) => {
                          const nextVal = e.target.value;
                          setHeroQuery(nextVal);
                          setHeroActiveIndex(-1);
                          if (nextVal.length > 0) {
                            setHeroSearchOpen(true);
                          } else {
                            setHeroSearchOpen(false);
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === '/') {
                            setHeroSearchOpen(true);
                            return;
                          }
                          if (!heroSearchOpen) return;
                          const maxIdx = Math.min(3, heroSearchMatches.length) - 1;
                          if (e.key === 'ArrowDown' && maxIdx >= 0) {
                            e.preventDefault();
                            setHeroActiveIndex((i) => (i < maxIdx ? i + 1 : 0));
                          } else if (e.key === 'ArrowUp' && maxIdx >= 0) {
                            e.preventDefault();
                            setHeroActiveIndex((i) => (i > 0 ? i - 1 : maxIdx));
                          }
                        }}
                        placeholder="Search a program you use, like grep or pip"
                        aria-expanded={heroSearchOpen}
                        aria-controls="hero-search-results"
                        aria-autocomplete="list"
                        className="h-14 w-full rounded-[14px] bg-transparent pl-12 pr-14 text-[16px] text-on-surface placeholder:text-muted focus:outline-none"
                      />
                      {heroQuery.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => {
                            setHeroQuery('');
                            setHeroActiveIndex(-1);
                            setHeroSearchOpen(false);
                            heroSearchRef.current?.focus();
                          }}
                          aria-label="Clear search"
                          className="absolute right-3 top-[28px] flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-[8px] text-muted hover:bg-surface-elevated hover:text-on-surface transition-colors"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      ) : (
                        <kbd className="pointer-events-none absolute right-4 top-[28px] -translate-y-1/2 rounded-[7px] border border-border-strong bg-surface-elevated px-2.5 py-1 font-mono text-[12px] text-muted">
                          /
                        </kbd>
                      )}

                      {heroSearchOpen && (
                        <div
                          id="hero-search-results"
                          role="listbox"
                          className="border-t border-border px-2.5 py-2"
                        >
                          {heroSearchMatches.length > 0 && (
                            <ul className="space-y-0.5">
                              {heroSearchMatches.slice(0, 3).map(({ app, matchedAltName }, idx) => {
                                const categoryLabel =
                                  app.category.charAt(0).toUpperCase() + app.category.slice(1);
                                const active = idx === heroActiveIndex;
                                return (
                                  <li key={app.id} role="option" aria-selected={active}>
                                    <button
                                      type="button"
                                      onMouseEnter={() => setHeroActiveIndex(idx)}
                                      onClick={() => {
                                        setHeroSearchOpen(false);
                                        navigate({ page: 'app', id: app.id });
                                      }}
                                      className={`flex w-full items-center gap-3 rounded-[10px] px-2.5 py-2 text-left transition-colors ${
                                        active ? 'bg-surface-elevated' : 'hover:bg-surface-elevated'
                                      }`}
                                    >
                                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[7px] border border-border bg-bg">
                                        <AppGlyph id={app.id} className="h-4.5 w-4.5" />
                                      </span>
                                      <span className="min-w-0 truncate text-[15px]">
                                        <span className="font-semibold text-on-surface">
                                          {app.name}
                                        </span>{' '}
                                        {app.blocked_reason ? (
                                          <span className="text-[13px] font-medium text-error">
                                            Blocked
                                          </span>
                                        ) : matchedAltName ? (
                                          <span className="text-[14px] text-muted">
                                            for {matchedAltName}
                                          </span>
                                        ) : (
                                          <span className="text-[14px] text-muted">
                                            {categoryLabel}
                                          </span>
                                        )}
                                      </span>
                                    </button>
                                  </li>
                                );
                              })}
                            </ul>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              setHeroSearchOpen(false);
                              navigate({
                                page: 'catalog',
                                query:
                                  heroSearchMatches.length > 0 && cleanHeroQuery
                                    ? cleanHeroQuery
                                    : undefined,
                              });
                            }}
                            className={`${heroSearchMatches.length > 0 ? 'mt-1' : ''} inline-flex items-center gap-1.5 rounded-[8px] px-2.5 py-2 text-[14px] font-semibold text-primary hover:text-tertiary transition-colors tabular-nums`}
                          >
                            <span>
                              See all{' '}
                              {heroSearchMatches.length > 0 ? heroSearchMatches.length : totalApps}{' '}
                              {(heroSearchMatches.length > 0 ? heroSearchMatches.length : totalApps) === 1
                                ? 'result'
                                : 'results'}
                            </span>
                            <ArrowRight className="h-4 w-4" />
                          </button>
                        </div>
                      )}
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

            {/* Pixel-Art Server Rack & Pulse Skyline */}
            <div className="w-full">
              <PixelServerSkyline />
            </div>

            {/* Why BloodHub Section */}
            <WhyBloodHub onNavigate={navigate} />
          </div>
        )}

        <Suspense fallback={<p className="min-h-[60vh] py-20 text-center text-[14px] text-muted">Loading...</p>}>
        {route.page === 'catalog' && (
          <CatalogView
            initialQuery={route.query}
            initialCategory={route.category}
            apps={index?.apps ?? []}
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

        {(route.page === 'alternatives' || route.page === 'compare') && !index && (
          <div className="mx-auto w-full max-w-[1200px] px-5 py-20 text-center sm:px-6">
            {indexError ? (
              <div role="alert">
                <p className="text-[15px] text-error">Could not load the registry. {indexError}</p>
                <button
                  type="button"
                  onClick={() => setReloadKey((k) => k + 1)}
                  className="mt-4 inline-flex h-10 items-center rounded-[10px] bg-on-surface px-4 text-[14px] font-semibold text-bg hover:opacity-90"
                >
                  Retry
                </button>
              </div>
            ) : (
              <p className="text-[14px] text-muted">Loading registry...</p>
            )}
          </div>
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
        </Suspense>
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
            <a
              href={REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-on-surface transition-colors"
            >
              GitHub
            </a>
            {index && (
              <span className="font-mono text-[12px]">data updated {index.generated_at.slice(0, 10)}</span>
            )}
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
