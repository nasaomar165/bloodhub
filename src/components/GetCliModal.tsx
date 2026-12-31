import React, { useState } from 'react';
import { Check, Copy, Terminal, X } from 'lucide-react';
import { PixelCardTrim } from './PixelArtwork.tsx';
import { SITE_URL } from '../../core/src/site.ts';
import { useDialogA11y } from '../hooks/useDialogA11y.ts';

interface GetCliModalProps {
  open: boolean;
  onClose: () => void;
}

const SNIPPETS = [
  {
    id: 'rest',
    label: 'Query the REST API (live today)',
    cmd: `curl -s "${SITE_URL}/v1/search?q=grep" | jq '.items[0] | {id, version, verified_build}'`,
  },
  {
    id: 'registry',
    label: 'Build & validate registry index locally',
    cmd: 'bun run registry:build && bun run test',
  },
  {
    id: 'cli',
    label: 'BloodHub CLI (TypeScript, runs with Bun)',
    cmd: 'bun cli/bloodhub.ts search grep',
  },
];

export function GetCliModal({ open, onClose }: GetCliModalProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const dialogRef = useDialogA11y(open, onClose);

  if (!open) return null;

  function copyText(id: string, text: string) {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="get-cli-title"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="w-full max-w-xl overflow-hidden rounded-[18px] border border-border-strong bg-surface focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <PixelCardTrim seed={3} className="w-full h-3 block" />
        <div className="p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-[10px] border border-border bg-bg text-primary">
                <Terminal className="h-5 w-5" />
              </div>
              <div>
                <h2 id="get-cli-title" className="text-[20px] font-semibold tracking-[-0.02em] text-on-surface">
                  Get BloodHub
                </h2>
                <p className="text-[13px] text-text">Phase 1 MVP · TypeScript Registry, API, CLI & MCP</p>
              </div>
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

          <p className="mt-4 text-[14px] leading-relaxed text-text">
            Phase 1 ships the open TOML registry, deterministic <span className="font-mono text-on-surface">index.json</span>{' '}
            builder, REST API, and read-only MCP server. The <span className="font-mono text-on-surface">bloodhub</span>{' '}
            CLI is written in TypeScript for now; a Blood version will follow once Blood's HTTPS/TLS support matures.
          </p>

          <div className="mt-5 space-y-3">
            {SNIPPETS.map((snippet) => (
              <div key={snippet.id} className="rounded-[12px] border border-border bg-bg p-3.5">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-[12px] font-medium text-muted">{snippet.label}</span>
                  <button
                    type="button"
                    onClick={() => copyText(snippet.id, snippet.cmd)}
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-text hover:text-on-surface"
                  >
                    {copiedId === snippet.id ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-success" />
                        <span className="text-success">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
                <pre className="overflow-x-auto font-mono text-[12.5px] text-on-surface">{snippet.cmd}</pre>
              </div>
            ))}
          </div>

          <p className="mt-4 text-[12px] text-muted">
            Note: Blood is pre-alpha software. BloodHub checks where software comes from, not what it does.
          </p>
        </div>
      </div>
    </div>
  );
}
