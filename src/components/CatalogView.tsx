import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  Monitor,
  Search,
  Star,
} from 'lucide-react';
import type {
  CategoryRecord,
  FeatureRecord,
  IndexAppSummary,
  Os,
  SearchResponse,
  ViewRoute,
} from '../types.ts';
import { AppGlyph, PixelCardTrim } from './PixelArtwork.tsx';
import { fetchWithRetry } from '../utils/fetchWithRetry.ts';

interface CatalogViewProps {
  initialQuery?: string;
  initialCategory?: string;
  apps: IndexAppSummary[];
  categories: CategoryRecord[];
  features: FeatureRecord[];
  totalApps: number;
  unknownPlatformCount: number;
  onNavigate: (route: ViewRoute) => void;
}

const OS_OPTIONS: Array<{ id: Os | 'all'; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'windows', label: 'Win' },
  { id: 'macos', label: 'Mac' },
  { id: 'linux', label: 'Linux' },
];

const PAGE_SIZE = 24;

export function CatalogView({
  initialQuery = '',
  initialCategory = '',
  apps,
  categories,
  features,
  totalApps,
  unknownPlatformCount,
  onNavigate,
}: CatalogViewProps) {
  const [query, setQuery] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery);
  const [category, setCategory] = useState(initialCategory);
  const [os, setOs] = useState<Os | 'all'>('all');
  const [selectedNeeds, setSelectedNeeds] = useState<string[]>([]);
  const [includeUnknown, setIncludeUnknown] = useState(false);
  const [sort, setSort] = useState<'suggested' | 'stars' | 'name' | 'updated'>('suggested');
  const [featuresOpen, setFeaturesOpen] = useState(false);
  const [dropdownAlign, setDropdownAlign] = useState<'left' | 'right'>('right');
  const [response, setResponse] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const searchRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setQuery(initialQuery);
    setDebouncedQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    setCategory(initialCategory);
  }, [initialCategory]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        searchRef.current?.focus();
      }
      if (e.key === 'Escape') {
        setFeaturesOpen(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setFeaturesOpen(false);
      }
    }
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  useEffect(() => {
    if (!featuresOpen || !dropdownRef.current) return;
    function updateAlign() {
      if (!dropdownRef.current) return;
      const rect = dropdownRef.current.getBoundingClientRect();
      const menuWidth = Math.min(288, window.innerWidth - 40);
      const fitsRightEdge = rect.right >= menuWidth + 16;
      const fitsLeftEdge = rect.left + menuWidth <= window.innerWidth - 16;
      setDropdownAlign(!fitsLeftEdge && fitsRightEdge ? 'right' : 'left');
    }
    updateAlign();
    window.addEventListener('resize', updateAlign);
    return () => window.removeEventListener('resize', updateAlign);
  }, [featuresOpen]);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams();
    params.set('q', debouncedQuery);
    if (category) params.set('category', category);
    if (os !== 'all') {
      params.set('os', os);
      params.set('os_only', 'true');
    }
    if (selectedNeeds.length > 0) {
      params.set('need', selectedNeeds.join(','));
      if (includeUnknown) params.set('include_unknown', 'true');
    }
    params.set('sort', sort);
    params.set('limit', '500');

    setLoading(true);
    setError(null);
    fetchWithRetry(`/v1/search?${params.toString()}`, {
      signal: controller.signal,
      cache: 'no-store',
    })
      .then(async (res) => {
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(body.error ?? `Request failed (${res.status})`);
        }
        return (await res.json()) as SearchResponse;
      })
      .then((data) => {
        setResponse(data);
        setLoading(false);
      })
      .catch((err) => {
        if ((err as Error).name === 'AbortError') return;
        setError((err as Error).message);
        setLoading(false);
      });

    return () => controller.abort();
  }, [debouncedQuery, category, os, selectedNeeds, includeUnknown, sort]);

  // A new search or filter starts again from the first page.
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [debouncedQuery, category, os, selectedNeeds, includeUnknown, sort]);

  const items = response?.items ?? [];
  const unknownLeftOut = response?.features.unknown_left_out ?? 0;

  const { activeTotalApps, categoryCounts, featureCounts } = useMemo(() => {
    if (apps.length === 0) {
      const catMap = new Map<string, number>();
      for (const cat of categories) catMap.set(cat.id, cat.apps);
      const featMap = new Map<string, number>();
      for (const feat of features) featMap.set(feat.id, feat.apps);
      return {
        activeTotalApps: totalApps,
        categoryCounts: catMap,
        featureCounts: featMap,
      };
    }

    const osApps = os === 'all' ? apps : apps.filter((app) => app.platforms.includes(os));
    const catMap = new Map<string, number>();
    const featMap = new Map<string, number>();

    for (const app of osApps) {
      catMap.set(app.category, (catMap.get(app.category) ?? 0) + 1);
      const matchedFeatures = new Set<string>();
      for (const claim of app.claims ?? []) {
        if (claim.state === 'yes' || claim.state === 'partial' || claim.state === 'plugin') {
          matchedFeatures.add(claim.feature);
        }
      }
      for (const fid of matchedFeatures) {
        featMap.set(fid, (featMap.get(fid) ?? 0) + 1);
      }
    }

    return {
      activeTotalApps: osApps.length,
      categoryCounts: catMap,
      featureCounts: featMap,
    };
  }, [apps, categories, features, os, totalApps]);

  const formatStars = useMemo(
    () => (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n)),
    []
  );

  function toggleNeed(fid: string) {
    setSelectedNeeds((prev) =>
      prev.includes(fid) ? prev.filter((x) => x !== fid) : [...prev, fid]
    );
  }

  function resetAll() {
    setQuery('');
    setDebouncedQuery('');
    setCategory('');
    setOs('all');
    setSelectedNeeds([]);
    setIncludeUnknown(false);
    setSort('suggested');
  }

  return (
    <section className="mx-auto w-full min-w-0 max-w-[1200px] px-5 pt-10 pb-20 sm:px-6">
      <div className="max-w-2xl">
        <h1 className="hero-headline text-[38px] sm:text-[46px] font-semibold leading-[1.08] tracking-[-0.03em] text-on-surface">
          The catalog,
          <br />
          filtered your way.
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-text">
          BloodHub checks where software comes from, not what it does. Being open source or written
          in Blood does not make software safe.
        </p>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="mt-7 flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            ref={searchRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search apps, or a program you use (grep, pip, uv, atuin...)"
            className="h-11 w-full rounded-[12px] border border-border-strong bg-surface pl-11 pr-12 text-[14px] text-on-surface placeholder:text-muted focus:border-primary focus:outline-none transition-colors"
          />
          <kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded-[6px] border border-border-strong bg-surface-elevated px-2 py-0.5 font-mono text-[11px] text-muted">
            /
          </kbd>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* OS Filter Segmented Bar */}
          <div
            className="inline-flex h-11 items-center gap-1 rounded-[12px] border border-border-strong bg-surface p-1"
            role="group"
            aria-label="Filter by operating system"
          >
            {OS_OPTIONS.map((opt) => {
              const active = os === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setOs(opt.id)}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-[8px] px-2.5 text-[12.5px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-surface-elevated text-on-surface border border-border-strong'
                      : 'text-text hover:text-on-surface'
                  }`}
                >
                  {opt.id === 'all' && <Monitor className="h-3.5 w-3.5" />}
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>

          {/* Features Multi-select */}
          <div ref={dropdownRef} className="relative">
            <button
              type="button"
              onClick={() => setFeaturesOpen((v) => !v)}
              className={`inline-flex h-11 items-center gap-2 rounded-[12px] border px-3.5 text-[13.5px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                selectedNeeds.length > 0
                  ? 'border-primary bg-accent-soft text-on-surface'
                  : 'border-border-strong bg-surface text-on-surface hover:bg-surface-elevated'
              }`}
            >
              <span>
                Features{selectedNeeds.length > 0 ? ` (${selectedNeeds.length})` : ''}
              </span>
              <ChevronDown className="h-4 w-4 text-muted" />
            </button>

            {featuresOpen && (
              <div
                className={`absolute z-30 mt-2 w-[min(18rem,calc(100vw-2.5rem))] overflow-hidden rounded-[14px] border border-border-strong bg-surface shadow-2xl ${
                  dropdownAlign === 'right' ? 'right-0' : 'left-0'
                }`}
              >
                <div className="max-h-72 overflow-y-auto p-2">
                  {features.map((feat) => {
                    const checked = selectedNeeds.includes(feat.id);
                    return (
                      <button
                        key={feat.id}
                        type="button"
                        onClick={() => toggleNeed(feat.id)}
                        className={`flex w-full items-center justify-between gap-2 rounded-[8px] px-3 py-2 text-left text-[13px] transition-colors ${
                          checked
                            ? 'bg-accent-soft text-on-surface'
                            : 'text-text hover:bg-surface-elevated hover:text-on-surface'
                        }`}
                      >
                        <span className="truncate">{feat.name}</span>
                        <span className="font-mono text-[11px] text-muted tabular-nums shrink-0">
                          {featureCounts.get(feat.id) ?? 0}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center justify-between border-t border-border px-3 py-2.5 text-[12px]">
                  <label className="flex items-center gap-2 text-text cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeUnknown}
                      onChange={(e) => setIncludeUnknown(e.target.checked)}
                      className="accent-primary"
                    />
                    <span>Include unknown</span>
                  </label>
                  {selectedNeeds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedNeeds([])}
                      className="text-primary hover:underline"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Sort Select */}
          <label className="inline-flex h-11 items-center gap-2 rounded-[12px] border border-border-strong bg-surface px-3.5 text-[13px] text-muted">
            <span className="whitespace-nowrap">Sort:</span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as typeof sort)}
              className="bg-transparent font-medium text-on-surface focus:outline-none cursor-pointer"
            >
              <option value="suggested" className="bg-surface text-on-surface">
                Suggested
              </option>
              <option value="stars" className="bg-surface text-on-surface">
                Stars
              </option>
              <option value="name" className="bg-surface text-on-surface">
                Name
              </option>
              <option value="updated" className="bg-surface text-on-surface">
                Updated
              </option>
            </select>
          </label>
        </div>
      </div>

      {/* Category Filter Buttons */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setCategory('')}
          className={`inline-flex h-9 items-center gap-1.5 rounded-[10px] border px-3.5 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 ${
            category === ''
              ? 'border-primary bg-accent-soft text-on-surface'
              : 'border-border bg-surface text-text hover:border-border-strong hover:text-on-surface'
          }`}
        >
          <span>All apps</span>
          <span className="text-muted tabular-nums">{activeTotalApps}</span>
        </button>

        {categories.map((cat) => {
          const active = category === cat.id;
          const count = categoryCounts.get(cat.id) ?? 0;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(active ? '' : cat.id)}
              className={`inline-flex h-9 items-center gap-1.5 rounded-[10px] border px-3.5 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'border-primary bg-accent-soft text-on-surface'
                  : count === 0
                    ? 'border-border bg-surface text-muted hover:border-border-strong hover:text-text'
                    : 'border-border bg-surface text-text hover:border-border-strong hover:text-on-surface'
              }`}
            >
              <span>{cat.name}</span>
              <span className="text-muted tabular-nums">{count}</span>
            </button>
          );
        })}
      </div>

      {/* Count & Honest Unknown Callout */}
      <div className="mt-5 flex flex-col gap-1.5 text-[13px] text-muted sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3">
        <span className="tabular-nums">
          {loading
            ? 'Loading applications...'
            : `Showing ${items.length} of ${activeTotalApps} applications`}
          {response?.features.read && response.features.read.length > 0 && (
            <span className="ml-2 text-text">
              · Ranked by: {response.features.read.map((f) => f.name).join(', ')}
            </span>
          )}
        </span>

        {os !== 'all' && unknownPlatformCount > 0 && (
          <span className="text-text tabular-nums">
            {unknownPlatformCount} apps with unknown platforms (source-only) are excluded by the{' '}
            {OS_OPTIONS.find((o) => o.id === os)?.label ?? os} filter.
          </span>
        )}

        {unknownLeftOut > 0 && (
          <div className="flex items-center gap-2 text-text">
            <span className="tabular-nums">
              {unknownLeftOut} apps left out (unknown claim, not missing).
            </span>
            <button
              type="button"
              onClick={() => setIncludeUnknown(true)}
              className="font-medium text-primary hover:underline whitespace-nowrap"
            >
              Include unknown
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="mt-6 rounded-[12px] border border-error/40 bg-accent-soft px-4 py-3 text-[14px] text-error">
          {error}
        </div>
      )}

      {/* Grid of App Cards matching the Catalog Mockup */}
      {!loading && items.length === 0 && !error ? (
        <div className="mt-10 rounded-[18px] border border-border bg-surface p-10 text-center">
          <p className="text-[18px] font-semibold text-on-surface">No matching Blood apps</p>
          <p className="mt-2 text-[14px] text-text">
            Try clearing a feature filter or searching for a tool like <span className="font-mono text-on-surface">grep</span>,{' '}
            <span className="font-mono text-on-surface">pip</span>, or <span className="font-mono text-on-surface">uv</span>.
          </p>
          <button
            type="button"
            onClick={resetAll}
            className="mt-5 inline-flex h-10 items-center rounded-[10px] bg-on-surface px-4 text-[14px] font-semibold text-bg hover:opacity-90"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {items.slice(0, visibleCount).map((app, idx) => {
            const primaryAlt = app.alternative_to ?? app.alternatives_to[0] ?? null;
            return (
              <button
                key={app.id}
                type="button"
                onClick={() => onNavigate({ page: 'app', id: app.id })}
                className="group flex flex-col overflow-hidden rounded-[18px] border border-border bg-surface text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <PixelCardTrim seed={idx + 1} className="w-full h-3 block shrink-0" />
                <div className="flex flex-1 flex-col p-6">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-[10px] border border-border bg-bg/70 shrink-0">
                      <AppGlyph id={app.id} className="w-8 h-8" />
                    </div>
                    {app.blocked_reason ? (
                      <span className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-error whitespace-nowrap shrink-0">
                        <span>Blocked</span>
                      </span>
                    ) : app.verified_build === true ? (
                      <span className="inline-flex items-center gap-1 text-[12.5px] font-medium text-success whitespace-nowrap shrink-0">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Verified build</span>
                      </span>
                    ) : null}
                  </div>

                  <div className="mt-4">
                    <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-on-surface group-hover:text-tertiary transition-colors">
                      {app.name}
                    </h2>
                    {primaryAlt && (
                      <p className="mt-0.5 text-[15px] font-medium text-muted">
                        Like {primaryAlt.name}.
                      </p>
                    )}
                  </div>

                  <p className="mt-3 line-clamp-2 text-[14px] leading-[1.55] text-text flex-1">
                    {app.blocked_reason ? `Blocked: ${app.blocked_reason}` : app.description}
                  </p>

                  <div className="mt-6 flex items-center justify-between border-t border-border/70 pt-3.5 text-[12.5px] text-muted tabular-nums">
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center gap-1">
                        <Star className="h-3.5 w-3.5 text-warning fill-warning" />
                        <span className="text-text">{formatStars(app.stars)}</span>
                      </span>
                      <span>
                        {app.blood_share !== null
                          ? `${app.blood_share}% Blood`
                          : app.distribution === 'source-only'
                            ? 'Source only'
                            : app.distribution === 'github-release'
                              ? 'GitHub release'
                              : app.language}
                      </span>
                    </div>
                    <span className="font-mono text-text">
                      {app.version ?? (app.distribution ? 'source' : '—')}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {items.length > visibleCount && (
        <div className="mt-8 flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
            className="inline-flex h-11 items-center rounded-[12px] bg-on-surface px-5 text-[14px] font-semibold text-bg hover:opacity-90"
          >
            Show more
          </button>
          <span className="text-[13px] text-muted tabular-nums">
            Showing {visibleCount} of {items.length}
          </span>
        </div>
      )}
    </section>
  );
}
