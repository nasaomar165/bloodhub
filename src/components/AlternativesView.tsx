import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, Search } from 'lucide-react';
import type { IncumbentRecord, RegistryIndexSummary, ViewRoute } from '../types.ts';
import { AppGlyph, PixelCardTrim } from './PixelArtwork.tsx';
import { fetchWithRetry } from '../utils/fetchWithRetry.ts';

interface AlternativesViewProps {
  index: RegistryIndexSummary;
  initialProgram?: string;
  onNavigate: (route: ViewRoute) => void;
}

export function AlternativesView({
  index,
  initialProgram,
  onNavigate,
}: AlternativesViewProps) {
  const [filter, setFilter] = useState('');
  const covered = new Set(index.apps.flatMap((app) => app.alternatives_to.map((alt) => alt.id)));
  const firstCovered = index.incumbents.find((inc) => covered.has(inc.id))?.id ?? 'grep';
  const [selected, setSelected] = useState<string>(initialProgram ?? firstCovered);
  const [record, setRecord] = useState<IncumbentRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const resultRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (initialProgram) setSelected(initialProgram);
  }, [initialProgram]);

  function selectProgram(id: string) {
    setSelected(id);
    if (window.innerWidth < 1024) {
      window.requestAnimationFrame(() => {
        resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  }

  useEffect(() => {
    if (!selected) return;
    const controller = new AbortController();
    setLoading(true);
    fetchWithRetry(`/v1/alternatives/${encodeURIComponent(selected)}`, {
      signal: controller.signal,
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        setRecord(data as IncumbentRecord | null);
        setLoading(false);
      })
      .catch((err) => {
        if ((err as Error).name === 'AbortError') return;
        setLoading(false);
      });
    return () => controller.abort();
  }, [selected]);

  const filteredIncumbents = index.incumbents.filter((inc) => {
    if (!covered.has(inc.id)) return false;
    if (!filter.trim()) return true;
    const q = filter.toLowerCase();
    return (
      inc.name.toLowerCase().includes(q) ||
      inc.id.toLowerCase().includes(q) ||
      inc.aliases.some((a) => a.toLowerCase().includes(q)) ||
      inc.commands.some((c) => c.toLowerCase().includes(q))
    );
  });

  return (
    <section className="mx-auto w-full min-w-0 max-w-[1200px] px-5 pt-10 pb-20 sm:px-6">
      <div className="max-w-2xl">
        <h1 className="hero-headline text-[38px] sm:text-[44px] font-semibold leading-[1.08] tracking-[-0.03em] text-on-surface">
          Alternatives to programs you already use.
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-text">
          Select an established tool to see its Blood replacements, ordered full replacements first
          and partial alternatives next with honest gap notes.
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Program Selector */}
        <div className="lg:col-span-4">
          <div className="rounded-[18px] border border-border bg-surface p-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                type="text"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="Filter programs..."
                className="h-10 w-full rounded-[10px] border border-border-strong bg-bg pl-9 pr-3 text-[13.5px] text-on-surface placeholder:text-muted focus:border-primary focus:outline-none"
              />
            </div>

            <div className="mt-3 max-h-[460px] space-y-1 overflow-y-auto">
              {filteredIncumbents.map((inc) => {
                const active = selected === inc.id;
                return (
                  <button
                    key={inc.id}
                    type="button"
                    onClick={() => selectProgram(inc.id)}
                    className={`flex w-full items-center justify-between rounded-[10px] px-3 py-2.5 text-left transition-colors ${
                      active
                        ? 'bg-accent-soft text-on-surface border border-primary/60'
                        : 'text-text hover:bg-surface-elevated hover:text-on-surface border border-transparent'
                    }`}
                  >
                    <div>
                      <span className="block text-[14px] font-semibold">{inc.name}</span>
                      <span className="block text-[12px] text-muted">{inc.category}</span>
                    </div>
                    <span className="font-mono text-[11px] text-muted">
                      {inc.commands[0] ?? inc.id}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Alternatives Detail */}
        <div ref={resultRef} className="lg:col-span-8 min-w-0 scroll-mt-28 lg:scroll-mt-20">
          <div className="overflow-hidden rounded-[18px] border border-border bg-surface">
            <PixelCardTrim seed={4} className="w-full h-3 block" />
            <div className="p-6 sm:p-8">
              {loading ? (
                <div className="h-40 animate-pulse rounded-[12px] bg-bg" />
              ) : !record ? (
                <p className="text-[14px] text-text">Select a program to inspect its alternatives.</p>
              ) : (
                <>
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="text-[26px] font-semibold tracking-[-0.02em] text-on-surface">
                      Blood alternatives to {record.name}
                    </h2>
                    <span className="text-[13px] text-muted tabular-nums">
                      {record.alternatives.length}{' '}
                      {record.alternatives.length === 1 ? 'alternative' : 'alternatives'}
                    </span>
                  </div>
                  {record.description && (
                    <p className="mt-1.5 text-[14.5px] text-text">{record.description}</p>
                  )}
                  {record.aliases.length > 0 && (
                    <p className="mt-2 text-[12.5px] text-muted">
                      Also known as: <span className="font-mono text-text">{record.aliases.join(', ')}</span>
                    </p>
                  )}

                  {record.alternatives.length === 0 ? (
                    <div className="mt-6 rounded-[12px] border border-border bg-bg p-6 text-center">
                      <p className="text-[15px] font-medium text-on-surface">
                        No Blood replacement listed for {record.name} yet.
                      </p>
                      <p className="mt-1 text-[13.5px] text-text">
                        Know an open-source Blood project that replaces it? Add a short TOML file
                        in <span className="font-mono text-on-surface">registry/apps/</span>.
                      </p>
                    </div>
                  ) : (
                    <div className="mt-6 space-y-4">
                      {record.alternatives.map((alt) => (
                        <div
                          key={alt.id}
                          className="rounded-[14px] border border-border bg-bg p-5"
                        >
                          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                            <div className="flex items-start gap-3.5">
                              <div className="flex h-11 w-11 items-center justify-center rounded-[10px] border border-border bg-surface shrink-0">
                                <AppGlyph id={alt.id} className="w-8 h-8" />
                              </div>
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => onNavigate({ page: 'app', id: alt.id })}
                                    className="text-[18px] font-semibold text-on-surface hover:text-primary transition-colors"
                                  >
                                    {alt.name}
                                  </button>
                                  <span
                                    className={`text-[12.5px] font-medium ${
                                      alt.relation === 'full' ? 'text-success' : 'text-warning'
                                    }`}
                                  >
                                    {alt.relation === 'full' ? 'Full replacement' : 'Partial'}
                                  </span>
                                  {alt.blocked_reason ? (
                                    <span className="text-[12px] font-semibold text-error">
                                      Blocked
                                    </span>
                                  ) : alt.verified_build === true ? (
                                    <span className="inline-flex items-center gap-1 text-[12px] text-success">
                                      <CheckCircle2 className="h-3.5 w-3.5" />
                                      <span>Verified</span>
                                    </span>
                                  ) : null}
                                </div>
                                <p className="mt-1 text-[14px] text-text">
                                  {alt.blocked_reason ? `Blocked: ${alt.blocked_reason}` : alt.description}
                                </p>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => onNavigate({ page: 'app', id: alt.id })}
                              className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-border-strong bg-surface px-3.5 text-[13px] font-medium text-on-surface hover:bg-surface-elevated whitespace-nowrap shrink-0"
                            >
                              <span>Inspect</span>
                              <ArrowRight className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          {alt.notes && (
                            <p className="mt-3 border-t border-border pt-3 text-[13.5px] leading-relaxed text-text">
                              {alt.notes}
                            </p>
                          )}
                          {alt.compared_on && alt.checked && (
                            <p className="mt-1.5 text-[12px] text-muted tabular-nums">
                              Compared on {alt.compared_on}, checked {alt.checked}.
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
