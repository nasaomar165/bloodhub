import React, { useEffect, useState } from 'react';
import { CheckCircle2, ExternalLink, Minus, Plus, X } from 'lucide-react';
import type { Comparison, ComparisonCell, RegistryIndexSummary, ViewRoute } from '../types.ts';
import { AppGlyph, PixelCardTrim } from './PixelArtwork.tsx';
import { useDialogA11y } from '../hooks/useDialogA11y.ts';
import { fetchWithRetry } from '../utils/fetchWithRetry.ts';

interface CompareViewProps {
  index: RegistryIndexSummary;
  initialApps?: string[];
  onNavigate: (route: ViewRoute) => void;
}

const CELL_STYLE: Record<string, { label: string; cls: string }> = {
  yes: { label: 'Yes', cls: 'text-success' },
  partial: { label: 'Partial', cls: 'text-warning' },
  plugin: { label: 'Plugin', cls: 'text-text' },
  planned: { label: 'Planned', cls: 'text-muted' },
  no: { label: 'No', cls: 'text-error' },
};

export function CompareView({ index, initialApps, onNavigate }: CompareViewProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>(
    initialApps && initialApps.length >= 2
      ? initialApps
      : [...index.apps]
          .sort((a, b) => b.stars - a.stars)
          .slice(0, 3)
          .map((a) => a.id)
  );
  const [comparison, setComparison] = useState<Comparison | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [drawer, setDrawer] = useState<{
    appName: string;
    featureName: string;
    cell: ComparisonCell;
  } | null>(null);
  const drawerRef = useDialogA11y(Boolean(drawer), () => setDrawer(null));

  useEffect(() => {
    if (selectedIds.length < 2) {
      setComparison(null);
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

  function toggleApp(id: string) {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        if (prev.length <= 2) return prev;
        return prev.filter((x) => x !== id);
      }
      if (prev.length >= 8) return prev;
      return [...prev, id];
    });
  }

  return (
    <section className="mx-auto w-full min-w-0 max-w-[1200px] px-5 pt-10 pb-20 sm:px-6">
      <div className="max-w-2xl">
        <h1 className="hero-headline text-[38px] sm:text-[44px] font-semibold leading-[1.08] tracking-[-0.03em] text-on-surface">
          Compare capabilities side by side.
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-text">
          Select 2 to 8 Blood apps to inspect documented feature claims. Click any cell to open its
          exact quote and source URL. Unknown means no claim yet, never No.
        </p>
      </div>

      {/* App Picker */}
      <div className="mt-6 flex flex-wrap items-center gap-2">
        {[...index.apps]
          .sort((a, b) => b.stars - a.stars)
          .filter((app, i) => i < 24 || selectedIds.includes(app.id))
          .map((app) => {
            const active = selectedIds.includes(app.id);
            return (
              <button
                key={app.id}
                type="button"
                onClick={() => toggleApp(app.id)}
                className={`inline-flex h-10 items-center gap-2 rounded-[10px] border px-3.5 text-[13.5px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-primary bg-accent-soft text-on-surface'
                    : 'border-border bg-surface text-text hover:border-border-strong hover:text-on-surface'
                }`}
              >
                {active ? <Minus className="h-3.5 w-3.5 text-primary" /> : <Plus className="h-3.5 w-3.5 text-muted" />}
                <span>{app.name}</span>
                {app.blocked_reason && (
                  <span className="text-[11px] font-semibold text-error">(Blocked)</span>
                )}
              </button>
            );
          })}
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
          ) : !comparison ? (
            <div className="p-8 text-center text-[14px] text-text">
              Choose at least 2 applications to compare.
            </div>
          ) : (
            <table className="w-full min-w-[640px] border-collapse text-left">
              <thead>
                <tr className="border-b border-border">
                  <th className="w-64 px-5 py-4 text-[13px] font-semibold text-muted">Feature</th>
                  {comparison.apps.map((app) => (
                    <th key={app.id} className="px-4 py-4">
                      <button
                        type="button"
                        onClick={() => onNavigate({ page: 'app', id: app.id })}
                        className="flex items-center gap-2.5 text-left group"
                      >
                        <AppGlyph id={app.id} className="w-7 h-7 shrink-0" />
                        <div>
                          <span className="flex items-center gap-1.5 text-[15px] font-semibold text-on-surface group-hover:text-primary transition-colors">
                            <span>{app.name}</span>
                            {app.blocked_reason ? (
                              <span className="text-[11px] font-semibold text-error">Blocked</span>
                            ) : app.verified_build === true ? (
                              <CheckCircle2 className="h-3.5 w-3.5 text-success" aria-label="Verified build" />
                            ) : null}
                          </span>
                          <span className="block font-mono text-[11.5px] text-muted">
                            {app.blocked_reason ? app.blocked_reason : (app.version ?? '—')}
                          </span>
                        </div>
                      </button>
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
                  <span className="text-muted">Human review</span>
                  <span className="text-on-surface">
                    {drawer.cell.evidence.checked
                      ? `Checked ${drawer.cell.evidence.checked}`
                      : 'Not checked'}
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
