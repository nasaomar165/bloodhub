import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, ScanSearch, X } from 'lucide-react';
import type { IncumbentRecord, ViewRoute } from '../types.ts';
import { AppGlyph, PixelCardTrim } from './PixelArtwork.tsx';
import { useDialogA11y } from '../hooks/useDialogA11y.ts';
import { fetchWithRetry } from '../utils/fetchWithRetry.ts';

interface ScanStackModalProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (route: ViewRoute) => void;
}

const SAMPLE_STACK = 'grep, pip, uv, atuin';

export function ScanStackModal({ open, onClose, onNavigate }: ScanStackModalProps) {
  const [input, setInput] = useState(SAMPLE_STACK);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<Array<{ query: string; match: IncumbentRecord | null }>>([]);
  const [scanned, setScanned] = useState(false);
  const dialogRef = useDialogA11y(open, onClose);

  if (!open) return null;

  async function handleScan(e?: React.FormEvent) {
    e?.preventDefault();
    const tokens = Array.from(
      new Set(
        input
          .split(/[\s,;]+/)
          .map((s) => s.trim())
          .filter(Boolean)
      )
    ).slice(0, 12);

    if (tokens.length === 0) return;

    setLoading(true);
    setError(null);
    setScanned(false);
    try {
      const lookups = await Promise.all(
        tokens.map(async (token) => {
          const res = await fetchWithRetry(`/v1/alternatives/${encodeURIComponent(token)}`);
          if (res.status === 404) return { query: token, match: null };
          if (!res.ok) {
            const body = (await res.json().catch(() => ({}))) as { error?: string };
            throw new Error(body.error ?? `Lookup failed for "${token}" (${res.status})`);
          }
          const data = (await res.json()) as IncumbentRecord;
          return { query: token, match: data };
        })
      );
      setResults(lookups);
      setScanned(true);
    } catch (err) {
      setError((err as Error).message || 'Could not scan your stack. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  const matchedCount = results.filter((r) => r.match && r.match.alternatives.length > 0).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="scan-stack-title"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="w-full max-w-2xl overflow-hidden rounded-[18px] border border-border-strong bg-surface focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <PixelCardTrim seed={9} className="w-full h-3 block" />
        <div className="p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 id="scan-stack-title" className="text-[22px] font-semibold tracking-[-0.02em] text-on-surface">
                Infuse your stack
              </h2>
              <p className="mt-1 text-[14px] text-text">
                Paste the CLI programs or tools you already use to find Blood alternatives via{' '}
                <span className="font-mono text-[13px] text-on-surface">/v1/alternatives</span>.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="flex h-8 w-8 items-center justify-center rounded-md text-text hover:bg-surface-elevated hover:text-on-surface"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={handleScan} className="mt-5 space-y-3">
            <label htmlFor="stack-input" className="block text-[13px] font-medium text-text">
              Programs (comma, space, or newline separated)
            </label>
            <textarea
              id="stack-input"
              rows={3}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="grep, pip, uv, atuin"
              className="w-full rounded-[12px] border border-border-strong bg-bg px-4 py-3 font-mono text-[13px] text-on-surface placeholder:text-muted focus:border-primary focus:outline-none"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setInput(SAMPLE_STACK)}
                className="text-[13px] text-muted hover:text-on-surface transition-colors"
              >
                Use sample CLI stack
              </button>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex h-10 items-center gap-2 rounded-[10px] bg-on-surface px-4 text-[14px] font-semibold text-bg hover:opacity-90 disabled:opacity-60 transition-opacity"
              >
                <ScanSearch className="h-4 w-4" />
                <span>{loading ? 'Scanning...' : 'Scan stack'}</span>
              </button>
            </div>
          </form>

          {error && (
            <div className="mt-4 rounded-[12px] border border-error/40 bg-accent-soft px-4 py-3 text-[13.5px] text-error">
              {error}
            </div>
          )}

          {scanned && (
            <div className="mt-6 border-t border-border pt-5">
              <div className="mb-3 flex items-center justify-between text-[13px]">
                <span className="font-medium text-on-surface">
                  Found {matchedCount} {matchedCount === 1 ? 'program' : 'programs'} with Blood alternatives
                </span>
                <span className="text-muted tabular-nums">{results.length} checked</span>
              </div>

              <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                {results.map(({ query, match }) => {
                  if (!match || match.alternatives.length === 0) {
                    return (
                      <div
                        key={query}
                        className="flex items-center justify-between rounded-[12px] border border-border bg-bg px-4 py-2.5 text-[13px]"
                      >
                        <span className="font-mono text-muted">{query}</span>
                        <span className="text-muted">No Blood replacement listed yet</span>
                      </div>
                    );
                  }
                  const best = match.alternatives[0];
                  return (
                    <button
                      key={query}
                      type="button"
                      onClick={() => {
                        onClose();
                        onNavigate({ page: 'app', id: best.id });
                      }}
                      className="group flex w-full items-center justify-between gap-4 rounded-[12px] border border-border bg-bg px-4 py-3 text-left hover:border-border-strong hover:bg-surface-elevated transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <AppGlyph id={best.id} className="w-8 h-8 shrink-0" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-[14px]">
                            <span className="font-semibold text-on-surface">{best.name}</span>
                            <span className="text-muted">for {match.name}</span>
                            <span className="text-muted">·</span>
                            <span
                              className={`text-[12px] font-medium ${
                                best.relation === 'full' ? 'text-success' : 'text-text'
                              }`}
                            >
                              {best.relation === 'full' ? 'Full replacement' : 'Partial'}
                            </span>
                          </div>
                          <p className="truncate text-[12px] text-text">
                            {best.blocked_reason ? `Blocked: ${best.blocked_reason}` : best.description}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {best.blocked_reason ? (
                          <span className="text-[11.5px] font-semibold text-error">Blocked</span>
                        ) : best.verified_build === true ? (
                          <CheckCircle2 className="h-4 w-4 text-success" aria-label="Verified build" />
                        ) : null}
                        <ArrowRight className="h-4 w-4 text-muted group-hover:text-primary transition-colors" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
