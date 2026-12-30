import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, CheckCircle2, ExternalLink, Plus, Search, Star, X } from 'lucide-react';
import type {
  Comparison,
  ComparisonCell,
  IndexAppSummary,
  RegistryIndexSummary,
  ViewRoute,
} from '../types.ts';
import { AppGlyph, PixelCardTrim } from './PixelArtwork.tsx';
import { useDialogA11y } from '../hooks/useDialogA11y.ts';
import { fetchWithRetry } from '../utils/fetchWithRetry.ts';

interface CompareViewProps {
  index: RegistryIndexSummary;
  initialApps?: string[];
  onNavigate: (route: ViewRoute) => void;
}

const MAX_COMPARE_APPS = 8;

const CELL_STYLE: Record<string, { label: string; cls: string }> = {
  yes: { label: 'Yes', cls: 'text-success' },
  partial: { label: 'Partial', cls: 'text-warning' },
  plugin: { label: 'Plugin', cls: 'text-text' },
  planned: { label: 'Planned', cls: 'text-muted' },
  no: { label: 'No', cls: 'text-error' },
};

function getClaimCount(app: IndexAppSummary): number {
  if (Array.isArray(app.claims)) return app.claims.length;
  if (Array.isArray(app.features)) return app.features.length;
  return 0;
}

function formatStars(stars: number): string {
  if (stars >= 1000) return `${(stars / 1000).toFixed(stars >= 10000 ? 0 : 1)}k`;
  return String(stars);
}

export function CompareView({ index, initialApps, onNavigate }: CompareViewProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>(() => {
    if (initialApps && initialApps.length > 0) {
      return Array.from(new Set(initialApps))
        .filter((id) => index.apps.some((a) => a.id === id))
        .slice(0, MAX_COMPARE_APPS);
    }
    return [...index.apps]
      .sort((a, b) => {
        const aClaims = getClaimCount(a) > 0 ? 1 : 0;
        const bClaims = getClaimCount(b) > 0 ? 1 : 0;
        return bClaims - aClaims || b.stars - a.stars;
      })
      .slice(0, 3)
      .map((a) => a.id);
  });
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [onlyWithClaims, setOnlyWithClaims] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const [comparison, setComparison] = useState<Comparison | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [drawer, setDrawer] = useState<{
    appName: string;
    featureName: string;
    cell: ComparisonCell;
  } | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const drawerRef = useDialogA11y(Boolean(drawer), () => setDrawer(null));

  const featureNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const f of index.features) map.set(f.id, f.name);
    return map;
  }, [index.features]);

  const appById = useMemo(() => {
    const map = new Map<string, IndexAppSummary>();
    for (const app of index.apps) map.set(app.id, app);
    return map;
  }, [index.apps]);

  const appsWithClaimsCount = useMemo(
    () => index.apps.filter((app) => getClaimCount(app) > 0).length,
    [index.apps]
  );

  useEffect(() => {
    if (initialApps && initialApps.length > 0) {
      setSelectedIds(
        Array.from(new Set(initialApps))
          .filter((id) => index.apps.some((a) => a.id === id))
          .slice(0, MAX_COMPARE_APPS)
      );
    }
  }, [initialApps]);

  useEffect(() => {
    const url =
      selectedIds.length > 0
        ? `/compare?apps=${selectedIds.map(encodeURIComponent).join(',')}`
        : '/compare';
    window.history.replaceState(null, '', url);
  }, [selectedIds, initialApps]);

  useEffect(() => {
    if (!searchOpen) return;
    function handleOutsideClick(e: MouseEvent) {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
        setActiveIdx(-1);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [searchOpen]);

  useEffect(() => {
    function handleSlash(e: KeyboardEvent) {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        !drawer
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
        setSearchOpen(true);
      }
    }
    window.addEventListener('keydown', handleSlash);
    return () => window.removeEventListener('keydown', handleSlash);
  }, [drawer]);

  useEffect(() => {
    if (activeIdx < 0 || !listRef.current) return;
    const activeEl = listRef.current.querySelector<HTMLElement>(`[data-idx="${activeIdx}"]`);
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [activeIdx]);

  useEffect(() => {
    if (selectedIds.length < 2) {
      setComparison(null);
      setLoading(false);
      setError(null);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    fetchWithRetry(`/v1/compare?apps=${encodeURIComponent(selectedIds.join(','))}`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(body.error ?? `Request failed (${res.status})`);
        }
        return (await res.json()) as Comparison;
      })
      .then((data) => {
        setComparison(data);
        setLoading(false);
      })
      .catch((err) => {
        if ((err as Error).name === 'AbortError') return;
        setError((err as Error).message);
        setLoading(false);
      });
    return () => controller.abort();
  }, [selectedIds]);

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matches: Array<{
      app: IndexAppSummary;
      score: number;
      claimCount: number;
      matchedAltName: string | null;
    }> = [];

    for (const app of index.apps) {
      const claimCount = getClaimCount(app);
      if (onlyWithClaims && claimCount === 0) continue;

      if (!q) {
        matches.push({
          app,
          score: (claimCount > 0 ? 20 : 0) + (app.alternatives_to.length > 0 ? 5 : 0),
          claimCount,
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
      const matchedKeyword = app.keywords?.some((k) => k.toLowerCase().includes(q)) ?? false;
      const matchedBinary = app.binaries?.some((b) => b.toLowerCase().includes(q)) ?? false;
      const matchedClaim =
        app.claims?.some((c) => {
          const fname = featureNameById.get(c.feature)?.toLowerCase() ?? '';
          return c.feature.toLowerCase().includes(q) || fname.includes(q);
        }) ?? false;

      let score = 0;
      if (idLower === q || nameLower === q) score = 240;
      else if (
        matchedAlt &&
        (matchedAlt.id.toLowerCase() === q || matchedAlt.name.toLowerCase() === q)
      )
        score = 210;
      else if (idLower.startsWith(q) || nameLower.startsWith(q)) score = 160;
      else if (idLower.includes(q) || nameLower.includes(q)) score = 120;
      else if (matchedAlt) score = 95;
      else if (matchedBinary) score = 80;
      else if (matchedClaim) score = 70;
      else if (matchedKeyword) score = 55;
      else if (catLower.includes(q)) score = 45;
      else if (descLower.includes(q)) score = 25;
      else continue;

      if (claimCount > 0) score += 10;

      matches.push({
        app,
        score,
        claimCount,
        matchedAltName: matchedAlt?.name ?? app.alternatives_to[0]?.name ?? null,
      });
    }

    matches.sort((a, b) => {
      const aBlocked = Boolean(a.app.blocked_reason);
      const bBlocked = Boolean(b.app.blocked_reason);
      if (aBlocked !== bBlocked) return aBlocked ? 1 : -1;
      return (
        b.score - a.score ||
        b.claimCount - a.claimCount ||
        b.app.stars - a.app.stars ||
        a.app.id.localeCompare(b.app.id)
      );
    });
    return matches;
  }, [index.apps, query, onlyWithClaims, featureNameById]);

  const quickSuggestions = useMemo(() => {
    const selectedSet = new Set(selectedIds);
    return [...index.apps]
      .filter((app) => !selectedSet.has(app.id) && !app.blocked_reason && getClaimCount(app) > 0)
      .sort((a, b) => getClaimCount(b) - getClaimCount(a) || b.stars - a.stars)
      .slice(0, 6);
  }, [index.apps, selectedIds]);

  const isMaxReached = selectedIds.length >= MAX_COMPARE_APPS;

  function toggleApp(id: string) {
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= MAX_COMPARE_APPS) return prev;
      return [...prev, id];
    });
  }

  function removeApp(id: string) {
    setSelectedIds((prev) => prev.filter((x) => x !== id));
  }

  return (
    <section className="mx-auto w-full min-w-0 max-w-[1200px] px-5 pt-10 pb-20 sm:px-6">
      <div className="max-w-2xl">
        <h1 className="hero-headline text-[38px] sm:text-[44px] font-semibold leading-[1.08] tracking-[-0.03em] text-on-surface">
          Compare capabilities side by side.
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-text">
          Search all {index.apps.length} Blood apps and select 2 to {MAX_COMPARE_APPS} to inspect
          documented feature claims ({appsWithClaimsCount} apps currently have claims). Click any
          cell to open its exact quote and source URL. Unknown means no claim yet, never No.
        </p>
      </div>

      {/* Search & Selection Panel */}
      <div className="mt-6 rounded-[18px] border border-border bg-surface p-4 sm:p-5">
        <div ref={searchBoxRef} className="relative z-20">
          <div
            className={`relative rounded-[12px] border bg-bg transition-colors ${
              searchOpen ? 'border-primary ring-2 ring-primary/15' : 'border-border-strong'
            }`}
          >
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-muted" />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setSearchOpen(true);
                setActiveIdx(0);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setSearchOpen(false);
                  setActiveIdx(-1);
                  searchInputRef.current?.blur();
                  return;
                }
                if (!searchOpen) {
                  if (e.key === 'ArrowDown') {
                    setSearchOpen(true);
                    setActiveIdx(0);
                  }
                  return;
                }
                const maxIdx = searchResults.length - 1;
                if (e.key === 'ArrowDown' && maxIdx >= 0) {
                  e.preventDefault();
                  setActiveIdx((i) => (i < maxIdx ? i + 1 : 0));
                } else if (e.key === 'ArrowUp' && maxIdx >= 0) {
                  e.preventDefault();
                  setActiveIdx((i) => (i > 0 ? i - 1 : maxIdx));
                } else if (e.key === 'Enter' && activeIdx >= 0 && searchResults[activeIdx]) {
                  e.preventDefault();
                  toggleApp(searchResults[activeIdx].app.id);
                }
              }}
              placeholder={`Search all ${index.apps.length} apps by name, category, feature, or tool it replaces…`}
              aria-label="Search apps to compare"
              aria-expanded={searchOpen}
              aria-controls="compare-search-results"
              aria-autocomplete="list"
              role="combobox"
              className="h-12 w-full rounded-[12px] bg-transparent pl-10 pr-12 text-[14.5px] text-on-surface placeholder:text-muted focus:outline-none"
            />
            {query ? (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setActiveIdx(-1);
                  searchInputRef.current?.focus();
                }}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-[7px] text-muted hover:bg-surface-elevated hover:text-on-surface transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            ) : (
              <kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded-[6px] border border-border-strong bg-surface px-2 py-0.5 font-mono text-[11px] text-muted">
                /
              </kbd>
            )}
          </div>

          {searchOpen && (
            <div
              id="compare-search-results"
              className="mt-2 overflow-hidden rounded-[14px] border border-border-strong bg-surface shadow-2xl absolute inset-x-0 top-full"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-bg/60 px-3.5 py-2 text-[12px] text-muted">
                <span className="tabular-nums">
                  {searchResults.length}{' '}
                  {searchResults.length === 1 ? 'app matches' : 'apps available'}
                  {isMaxReached && (
                    <span className="ml-2 font-medium text-warning">
                      · Max {MAX_COMPARE_APPS} selected
                    </span>
                  )}
                </span>
                <label className="inline-flex cursor-pointer items-center gap-2 text-text hover:text-on-surface select-none">
                  <input
                    type="checkbox"
                    checked={onlyWithClaims}
                    onChange={(e) => {
                      setOnlyWithClaims(e.target.checked);
                      setActiveIdx(-1);
                    }}
                    className="h-3.5 w-3.5 rounded accent-primary"
                  />
                  <span className="tabular-nums">Only with claims ({appsWithClaimsCount})</span>
                </label>
              </div>

              {searchResults.length === 0 ? (
                <div className="px-4 py-8 text-center text-[13.5px] text-muted">
                  No apps match &ldquo;{query.trim()}&rdquo;
                  {onlyWithClaims ? ' with documented claims.' : '.'}
                </div>
              ) : (
                <ul
                  ref={listRef}
                  role="listbox"
                  aria-multiselectable="true"
                  className="max-h-[340px] divide-y divide-border/50 overflow-y-auto p-1.5"
                >
                  {searchResults.map(({ app, claimCount, matchedAltName }, idx) => {
                    const selected = selectedIds.includes(app.id);
                    const disabled = !selected && isMaxReached;
                    const active = idx === activeIdx;
                    return (
                      <li
                        key={app.id}
                        data-idx={idx}
                        role="option"
                        aria-selected={selected}
                      >
                        <button
                          type="button"
                          disabled={disabled}
                          onMouseEnter={() => setActiveIdx(idx)}
                          onClick={() => toggleApp(app.id)}
                          className={`flex w-full items-center justify-between gap-3 rounded-[10px] px-3 py-2 text-left transition-colors ${
                            disabled
                              ? 'cursor-not-allowed opacity-50'
                              : selected
                                ? 'bg-accent-soft/80 hover:bg-accent-soft'
                                : active
                                  ? 'bg-surface-elevated'
                                  : 'hover:bg-surface-elevated'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border border-border bg-bg">
                              <AppGlyph id={app.id} className="h-5 w-5" />
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="truncate text-[14px] font-semibold text-on-surface">
                                  {app.name}
                                </span>
                                {app.blocked_reason && (
                                  <span className="shrink-0 text-[11px] font-semibold text-error">
                                    Blocked
                                  </span>
                                )}
                              </div>
                              <div className="truncate text-[12px] text-muted">
                                <span className="capitalize">{app.category}</span>
                                {matchedAltName && <span> · for {matchedAltName}</span>}
                                <span className="tabular-nums">
                                  {' '}
                                  · {claimCount === 0 ? 'No claims' : `${claimCount} ${claimCount === 1 ? 'claim' : 'claims'}`}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-3">
                            {app.stars > 0 && (
                              <span className="hidden sm:inline-flex items-center gap-1 font-mono text-[11.5px] text-muted tabular-nums">
                                <Star className="h-3 w-3" />
                                {formatStars(app.stars)}
                              </span>
                            )}
                            <span
                              className={`inline-flex h-7 items-center gap-1 rounded-[7px] border px-2 text-[12px] font-medium ${
                                selected
                                  ? 'border-primary/60 bg-primary/10 text-primary'
                                  : 'border-border bg-bg text-text'
                              }`}
                            >
                              {selected ? (
                                <>
                                  <Check className="h-3.5 w-3.5" />
                                  <span>Added</span>
                                </>
                              ) : (
                                <>
                                  <Plus className="h-3.5 w-3.5" />
                                  <span>Add</span>
                                </>
                              )}
                            </span>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Selected Apps */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-[12.5px] font-medium text-muted tabular-nums">
            Selected ({selectedIds.length}/{MAX_COMPARE_APPS}):
          </span>
          {selectedIds.length === 0 ? (
            <span className="text-[13px] text-muted">
              Search above to pick at least 2 apps.
            </span>
          ) : (
            selectedIds.map((id) => {
              const app = appById.get(id);
              const name = app?.name ?? id;
              return (
                <span
                  key={id}
                  className="inline-flex h-9 items-center gap-2 rounded-[10px] border border-primary/60 bg-accent-soft pl-2.5 pr-1.5 text-[13.5px] font-medium text-on-surface"
                >
                  <AppGlyph id={id} className="h-4.5 w-4.5 shrink-0" />
                  <span>{name}</span>
                  {app?.blocked_reason && (
                    <span className="text-[11px] font-semibold text-error">(Blocked)</span>
                  )}
                  <button
                    type="button"
                    onClick={() => removeApp(id)}
                    aria-label={`Remove ${name} from comparison`}
                    className="flex h-6 w-6 items-center justify-center rounded-[6px] text-muted hover:bg-bg/70 hover:text-on-surface transition-colors"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </span>
              );
            })
          )}
          {selectedIds.length > 0 && (
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="ml-auto text-[12.5px] font-medium text-muted hover:text-primary transition-colors"
            >
              Clear all
            </button>
          )}
        </div>

        {/* Quick Add Suggestions */}
        {quickSuggestions.length > 0 && !isMaxReached && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-border/70 pt-3">
            <span className="mr-1 text-[12px] text-muted">Quick add:</span>
            {quickSuggestions.map((app) => (
              <button
                key={app.id}
                type="button"
                onClick={() => toggleApp(app.id)}
                className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-border bg-bg px-2.5 text-[12.5px] text-text hover:border-border-strong hover:text-on-surface transition-colors"
              >
                <Plus className="h-3 w-3 text-muted" />
                <span>{app.name}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {error && (
        <div className="mt-6 rounded-[12px] border border-error/40 bg-accent-soft px-4 py-3 text-[14px] text-error">
          {error}
        </div>
      )}

      {/* Comparison Matrix */}
      <div className="mt-6 w-full min-w-0 overflow-hidden rounded-[18px] border border-border bg-surface">
        <PixelCardTrim seed={7} className="w-full h-3 block" />
        <div className="w-full overflow-x-auto">
          {loading && !comparison ? (
            <div className="h-64 animate-pulse bg-bg/40" />
          ) : !comparison || selectedIds.length < 2 ? (
            <div className="p-8 text-center text-[14px] text-text">
              Choose at least 2 applications from the search box above to compare.
            </div>
          ) : comparison.features.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-[14.5px] font-medium text-on-surface">
                No documented feature claims for the selected apps yet.
              </p>
              <p className="mt-1.5 text-[13.5px] text-muted">
                Search above and try enabling &ldquo;Only with claims&rdquo; to compare documented
                capabilities.
              </p>
            </div>
          ) : (
            <table className="w-full min-w-[640px] border-collapse text-left">
              <thead>
                <tr className="border-b border-border">
                  <th className="w-64 px-5 py-4 text-[13px] font-semibold text-muted">Feature</th>
                  {comparison.apps.map((app) => (
                    <th key={app.id} className="px-4 py-4">
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onNavigate({ page: 'app', id: app.id })}
                          className="flex items-center gap-2.5 text-left group min-w-0"
                        >
                          <AppGlyph id={app.id} className="w-7 h-7 shrink-0" />
                          <div className="min-w-0">
                            <span className="flex items-center gap-1.5 text-[15px] font-semibold text-on-surface group-hover:text-primary transition-colors">
                              <span className="truncate">{app.name}</span>
                              {app.blocked_reason ? (
                                <span className="text-[11px] font-semibold text-error shrink-0">
                                  Blocked
                                </span>
                              ) : app.verified_build === true ? (
                                <CheckCircle2
                                  className="h-3.5 w-3.5 text-success shrink-0"
                                  aria-label="Verified build"
                                />
                              ) : null}
                            </span>
                            <span className="block font-mono text-[11.5px] text-muted">
                              {app.blocked_reason ? app.blocked_reason : (app.version ?? '—')}
                            </span>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => removeApp(app.id)}
                          aria-label={`Remove ${app.name} from comparison`}
                          className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] text-muted hover:bg-surface-elevated hover:text-on-surface transition-colors"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/80">
                {comparison.features.map((feat) => (
                  <tr key={feat.id} className="hover:bg-surface-elevated/40 transition-colors">
                    <td className="px-5 py-3.5">
                      <div className="text-[14px] font-medium text-on-surface">{feat.name}</div>
                      <div className="mt-0.5 text-[12px] text-muted">{feat.description}</div>
                    </td>
                    {feat.cells.map((cell, colIdx) => {
                      const app = comparison.apps[colIdx];
                      const style = cell.state ? CELL_STYLE[cell.state] : null;
                      return (
                        <td key={app.id} className="px-4 py-3.5 align-middle">
                          <button
                            type="button"
                            onClick={() =>
                              setDrawer({
                                appName: app.name,
                                featureName: feat.name,
                                cell,
                              })
                            }
                            className="inline-flex flex-col items-start rounded-[8px] px-2.5 py-1.5 text-left hover:bg-surface-elevated transition-colors"
                          >
                            {style ? (
                              <>
                                <span className={`text-[13.5px] font-semibold ${style.cls}`}>
                                  {style.label}
                                </span>
                                <span className="text-[11px] text-muted">
                                  {cell.evidence?.checked ? 'Checked' : 'View quote'}
                                </span>
                              </>
                            ) : (
                              <span className="text-[13px] text-muted">Unknown</span>
                            )}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Evidence Drawer */}
      {drawer && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="evidence-drawer-title"
          onClick={() => setDrawer(null)}
        >
          <div
            ref={drawerRef}
            tabIndex={-1}
            className="flex h-full w-full max-w-md flex-col border-l border-border-strong bg-surface p-6 overflow-y-auto focus:outline-none"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
              <div>
                <p className="text-[12px] font-medium text-muted">Claim evidence</p>
                <h2 id="evidence-drawer-title" className="mt-1 text-[20px] font-semibold text-on-surface">
                  {drawer.appName} — {drawer.featureName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDrawer(null)}
                aria-label="Close evidence drawer"
                className="flex h-8 w-8 items-center justify-center rounded-md text-text hover:bg-surface-elevated hover:text-on-surface"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {drawer.cell.state === null || !drawer.cell.evidence ? (
              <div className="mt-6">
                <p className="text-[15px] font-medium text-on-surface">Unknown</p>
                <p className="mt-2 text-[14px] leading-relaxed text-text">
                  No claim has been filed for this feature yet. Unknown never means the application
                  lacks the feature.
                </p>
              </div>
            ) : (
              <div className="mt-6 space-y-4">
                <div className="flex items-center justify-between text-[14px]">
                  <span className="text-muted">Claimed state</span>
                  <span className={`font-semibold ${CELL_STYLE[drawer.cell.state]?.cls ?? 'text-on-surface'}`}>
                    {CELL_STYLE[drawer.cell.state]?.label ?? drawer.cell.state}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[14px]">
                  <span className="text-muted">Source type</span>
                  <span className="font-mono text-[13px] text-on-surface">
                    {drawer.cell.evidence.source}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[14px]">
                  <span className="text-muted">Last checked</span>
                  <span className="text-on-surface">
                    {drawer.cell.evidence.checked
                      ? drawer.cell.evidence.checked
                      : 'Never'}
                  </span>
                </div>
                {drawer.cell.evidence.quote && (
                  <blockquote className="rounded-[12px] border border-border bg-bg p-4 text-[14px] leading-relaxed text-text">
                    “{drawer.cell.evidence.quote}”
                  </blockquote>
                )}
                {drawer.cell.evidence.note && (
                  <p className="text-[13.5px] text-muted">{drawer.cell.evidence.note}</p>
                )}
                <a
                  href={drawer.cell.evidence.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-[14px] font-medium text-primary hover:underline"
                >
                  <span>Open evidence source</span>
                  <ExternalLink className="h-4 w-4" />
                </a>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
