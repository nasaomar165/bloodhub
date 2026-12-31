import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  GitCompare,
  ShieldCheck,
} from 'lucide-react';
import type { AppDetail, ViewRoute } from '../types.ts';
import { AppGlyph, PixelCardTrim } from './PixelArtwork.tsx';
import { fetchWithRetry } from '../utils/fetchWithRetry.ts';

interface AppDetailViewProps {
  id: string;
  onNavigate: (route: ViewRoute) => void;
}

const STATE_LABEL: Record<string, { label: string; className: string }> = {
  yes: { label: 'Yes', className: 'text-success' },
  partial: { label: 'Partial', className: 'text-warning' },
  plugin: { label: 'Plugin', className: 'text-text' },
  planned: { label: 'Planned', className: 'text-muted' },
  no: { label: 'No', className: 'text-error' },
};

const GOOD_TO_KNOW_COPY: Record<string, string> = {
  'updates-itself': 'Downloads and installs its own updates',
  'administrator-rights': 'Asks for administrator or root privileges',
  'starts-with-computer': 'Registers to start with the operating system',
  'goes-online': 'Contacts remote servers beyond its core local task',
  'reads-other-apps': 'Can capture screen, audio, or global keystrokes',
  'ready-made-parts': 'Includes prebuilt native libraries or components not compiled in-tree',
};

export function AppDetailView({ id, onNavigate }: AppDetailViewProps) {
  const [app, setApp] = useState<AppDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    fetchWithRetry(`/v1/apps/${encodeURIComponent(id)}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(body.error ?? `Failed to load ${id}`);
        }
        return (await res.json()) as AppDetail;
      })
      .then((data) => {
        setApp(data);
        setLoading(false);
      })
      .catch((err) => {
        if ((err as Error).name === 'AbortError') return;
        setError((err as Error).message);
        setLoading(false);
      });
    return () => controller.abort();
  }, [id]);

  function copy(key: string, value: string) {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1600);
  }

  if (loading) {
    return (
      <section className="mx-auto max-w-[1200px] px-5 py-14 sm:px-6">
        <div className="h-64 animate-pulse rounded-[18px] border border-border bg-surface" />
      </section>
    );
  }

  if (error || !app) {
    return (
      <section className="mx-auto max-w-[1200px] px-5 py-16 sm:px-6">
        <p className="text-[20px] font-semibold text-on-surface">Application not found</p>
        <p className="mt-2 text-[14px] text-text">{error ?? 'No record matches that id.'}</p>
        <button
          type="button"
          onClick={() => onNavigate({ page: 'catalog' })}
          className="mt-6 inline-flex items-center gap-2 text-[14px] font-medium text-primary hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to catalog</span>
        </button>
      </section>
    );
  }

  const evidenceMap = new Map(app.feature_evidence.map((e) => [e.id, e]));

  return (
    <section className="mx-auto max-w-[1200px] px-5 pt-8 pb-20 sm:px-6">
      <button
        type="button"
        onClick={() => onNavigate({ page: 'catalog' })}
        className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-text hover:text-on-surface transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to catalog</span>
      </button>

      {/* Main Header Card */}
      <div className="mt-5 overflow-hidden rounded-[18px] border border-border bg-surface">
        <PixelCardTrim seed={app.id.charCodeAt(1) || 2} className="w-full h-3 block" />
        <div className="p-6 sm:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex items-start gap-5">
              <div className="flex h-16 w-16 items-center justify-center rounded-[14px] border border-border bg-bg shrink-0">
                <AppGlyph id={app.id} className="w-11 h-11" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="text-[32px] font-semibold tracking-[-0.03em] text-on-surface">
                    {app.name}
                  </h1>
                  <span className="font-mono text-[13px] text-muted">
                    {app.version ?? (app.distribution ? 'source-only' : 'releases not checked')}
                  </span>
                  {app.verified_build === true ? (
                    <span className="inline-flex items-center gap-1 text-[13px] font-medium text-success">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Verified build</span>
                    </span>
                  ) : app.verified_build === false ? (
                    <span className="inline-flex items-center gap-1 text-[13px] font-medium text-warning">
                      <AlertTriangle className="h-4 w-4" />
                      <span>Build not checked</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[13px] font-medium text-muted">
                      <span>Build not checked</span>
                    </span>
                  )}
                </div>

                <p className="mt-2 max-w-2xl text-[15.5px] leading-relaxed text-text">
                  {app.description}
                </p>

                <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted tabular-nums">
                  <span>
                    {app.blood_share !== null ? `${app.blood_share}% Blood` : 'Blood share not measured'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{app.license} license</span>
                  <span aria-hidden="true">·</span>
                  <span>{app.stars.toLocaleString()} repo stars</span>
                  <span aria-hidden="true">·</span>
                  <span className="capitalize">{app.category}</span>
                  {app.distribution && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{app.distribution === 'source-only' ? 'Source only' : 'GitHub release'}</span>
                    </>
                  )}
                  {app.platforms.length > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{app.platforms.join(', ')}</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() =>
                  onNavigate({
                    page: 'compare',
                    apps: [app.id, app.id === 'bloodshot' ? 'blood-browser' : 'bloodshot'],
                  })
                }
                className="inline-flex h-10 items-center gap-2 rounded-full border border-border-strong bg-bg px-4 text-[13.5px] font-medium text-on-surface hover:bg-surface-elevated transition-colors whitespace-nowrap"
              >
                <GitCompare className="h-4 w-4" />
                <span>Compare</span>
              </button>
              <a
                href={app.source_url ?? (app.subpath ? `${app.repository}/tree/main/${app.subpath}` : app.repository)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-10 items-center gap-2 rounded-full bg-on-surface px-4 text-[13.5px] font-semibold text-bg hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                <span>View source</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>

          {/* Blocked Warning or Planned CLI Install Bar */}
          {app.blocked_reason ? (
            <div
              role="alert"
              className="mt-7 flex items-start gap-3 rounded-[12px] border border-error/50 bg-accent-soft p-4"
            >
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-error" />
              <div className="min-w-0">
                <p className="text-[14px] font-semibold text-error">Blocked release</p>
                <p className="mt-1 text-[13.5px] leading-relaxed text-on-surface">
                  {app.blocked_reason}
                </p>
                <p className="mt-1 text-[12.5px] text-text">
                  Install commands and download files are disabled for this listing.
                </p>
              </div>
            </div>
          ) : app.install_command ? (
            <div className="mt-7 flex flex-col gap-3 rounded-[12px] border border-border bg-bg p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="text-[12px] font-medium text-muted">Planned CLI command (Phase 2)</p>
                <code className="mt-1 block truncate font-mono text-[14px] text-on-surface">
                  {app.install_command}
                </code>
              </div>
              <button
                type="button"
                onClick={() => copy('install', app.install_command!)}
                className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-border-strong bg-surface px-3.5 text-[13px] font-medium text-on-surface hover:bg-surface-elevated shrink-0"
              >
                {copiedKey === 'install' ? (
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
          ) : null}
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left 2 columns: Alternatives + Claims & Evidence */}
        <div className="space-y-6 lg:col-span-2">
          {/* Alternatives To */}
          <div className="rounded-[18px] border border-border bg-surface p-6">
            <h2 className="text-[18px] font-semibold text-on-surface">Alternatives to</h2>
            <p className="mt-1 text-[13.5px] text-text">
              Honest compatibility notes compared against each established program.
            </p>
            <div className="mt-4 divide-y divide-border">
              {app.alternatives_to.length === 0 ? (
                <p className="py-2 text-[13.5px] text-muted">
                  No incumbent program comparison has been recorded for this project yet.
                </p>
              ) : (
                app.alternatives_to.map((alt) => (
                  <div key={alt.id} className="py-4 first:pt-2 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onNavigate({ page: 'alternatives', program: alt.id })}
                        className="text-[15.5px] font-semibold text-on-surface hover:text-primary transition-colors"
                      >
                        {alt.name}
                      </button>
                      <span
                        className={`text-[12.5px] font-medium ${
                          alt.relation === 'full' ? 'text-success' : 'text-warning'
                        }`}
                      >
                        {alt.relation === 'full' ? 'Full replacement' : 'Partial replacement'}
                      </span>
                    </div>
                    {alt.notes && (
                      <p className="mt-2 text-[14px] leading-relaxed text-text">{alt.notes}</p>
                    )}
                    {alt.compared_on && alt.checked && (
                      <p className="mt-1.5 text-[12px] text-muted tabular-nums">
                        Compared on {alt.compared_on}, checked {alt.checked}.
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Evidence-Backed Feature Claims */}
          <div className="rounded-[18px] border border-border bg-surface p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-[18px] font-semibold text-on-surface">
                Capabilities & evidence
              </h2>
              <span className="text-[12.5px] text-muted tabular-nums">
                {app.features.length} documented claims
              </span>
            </div>
            <p className="mt-1 text-[13.5px] text-text">
              Unknown features are omitted — never marked as No. Quotes stay tagged “not checked”
              until confirmed by a maintainer on a pinned commit.
            </p>

            <div className="mt-5 divide-y divide-border">
              {app.features.length === 0 ? (
                <p className="py-2 text-[13.5px] text-muted">
                  No capability claims have been extracted for this project yet.
                </p>
              ) : (
                app.features.map((feat) => {
                  const ev = evidenceMap.get(feat.id);
                  const stateMeta = STATE_LABEL[feat.state] ?? { label: feat.state, className: 'text-text' };
                  return (
                    <div key={feat.id} className="py-4 first:pt-2 last:pb-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[14.5px] font-semibold text-on-surface">
                          {feat.name}
                        </span>
                        <div className="flex items-center gap-2 text-[12.5px]">
                          <span className={`font-semibold ${stateMeta.className}`}>
                            {stateMeta.label}
                          </span>
                          <span className="text-muted">·</span>
                          <span className="text-muted">
                            {ev?.checked ? `Checked ${ev.checked}` : 'Not checked'}
                          </span>
                        </div>
                      </div>
                      {ev?.quote && (
                        <blockquote className="mt-2 rounded-[10px] border border-border bg-bg px-3.5 py-2.5 text-[13.5px] leading-relaxed text-text">
                          “{ev.quote}”
                        </blockquote>
                      )}
                      {ev?.note && (
                        <p className="mt-1.5 text-[12.5px] text-muted">{ev.note}</p>
                      )}
                      {ev?.url && (
                        <div className="mt-2 flex items-center gap-3 text-[12px] text-muted">
                          <span>Source: {ev.source}</span>
                          <a
                            href={ev.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-primary hover:underline"
                          >
                            <span>Evidence link</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Security Check, Good to Know, Release Checksums */}
        <div className="space-y-6">
          <div className="rounded-[18px] border border-border bg-surface p-6">
            <div className="flex items-center gap-2">
              <ShieldCheck
                className={`h-5 w-5 ${
                  app.security_scan?.outcome === 'pass'
                    ? 'text-success'
                    : app.security_scan
                      ? 'text-warning'
                      : 'text-muted'
                }`}
              />
              <h2 className="text-[17px] font-semibold text-on-surface">Security & provenance</h2>
            </div>
            <p className="mt-3 text-[13.5px] text-text leading-relaxed">
              {app.provenance ?? 'No build attestation in this snapshot.'}
            </p>
            <div className="mt-4 rounded-[10px] border border-border bg-bg p-3.5 text-[13px]">
              <div className="flex items-center justify-between">
                <span className="font-medium text-on-surface">Red-flag scan</span>
                <span
                  className={
                    app.security_scan?.outcome === 'pass'
                      ? 'text-success font-medium'
                      : app.security_scan
                        ? 'text-warning font-medium'
                        : 'text-muted font-medium'
                  }
                >
                  {app.security_scan
                    ? app.security_scan.outcome === 'pass'
                      ? 'Pass'
                      : 'Review note'
                    : 'Not run'}
                </span>
              </div>
              <p className="mt-1.5 text-text">
                {app.security_scan?.summary ?? 'No automated scan recorded in this manual snapshot.'}
              </p>
            </div>
            <p className="mt-3 text-[12px] text-muted">
              Blood is pre-alpha software. BloodHub checks where software comes from, not what it does.
            </p>
          </div>

          {app.good_to_know.length > 0 && (
            <div className="rounded-[18px] border border-border bg-surface p-6">
              <h2 className="text-[17px] font-semibold text-on-surface">Good to know</h2>
              <ul className="mt-3 space-y-2.5 text-[13.5px] text-text">
                {app.good_to_know.map((item) => (
                  <li key={item} className="border-b border-border/60 pb-2.5 last:border-0 last:pb-0">
                    <span className="font-mono text-[12px] text-on-surface block">{item}</span>
                    <span className="text-[13px] text-text">
                      {GOOD_TO_KNOW_COPY[item] ?? item}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="rounded-[18px] border border-border bg-surface p-6">
            <h2 className="text-[17px] font-semibold text-on-surface">Release files & SHA-256</h2>
            {app.blocked_reason ? (
              <p className="mt-3 text-[13.5px] text-error leading-relaxed">
                Downloads are disabled because this release is blocked: {app.blocked_reason}
              </p>
            ) : app.files.length === 0 ? (
              <p className="mt-3 text-[13.5px] text-muted leading-relaxed">
                {app.distribution
                  ? 'Source only — no downloadable release with a checksum.'
                  : 'GitHub releases have not been read yet.'}
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {app.security_scan?.outcome !== 'pass' && (
                  <p className="text-[12.5px] leading-relaxed text-warning">
                    {app.security_scan
                      ? 'This listing has a review note. Read Security & provenance before you download.'
                      : 'No automated scan is recorded for this listing.'}
                  </p>
                )}
                <p className="text-[12px] leading-relaxed text-muted">
                  Files download directly from the project’s GitHub release. Compare the SHA-256 before you run one.
                </p>
                {app.files.map((file) => (
                  <div key={file.name} className="rounded-[10px] border border-border bg-bg p-3 text-[12.5px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-on-surface capitalize">
                        {file.os} · {file.arch}
                        {file.variant ? ` (${file.variant})` : ''}
                      </span>
                      {file.size_bytes !== null && (
                        <span className="text-muted tabular-nums">
                          {(file.size_bytes / 1_000_000).toFixed(2)} MB
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <p className="min-w-0 truncate font-mono text-[11.5px] text-text" title={file.name}>
                        {file.name}
                      </p>
                      <a
                        href={file.url}
                        rel="noopener noreferrer"
                        aria-label={`Download ${file.name}`}
                        className="text-primary hover:underline whitespace-nowrap shrink-0"
                      >
                        Download
                      </a>
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="truncate font-mono text-[11px] text-muted">{file.sha256}</span>
                      <button
                        type="button"
                        onClick={() => copy(file.name, file.sha256)}
                        className="text-primary hover:underline whitespace-nowrap shrink-0"
                      >
                        {copiedKey === file.name ? 'Copied' : 'Copy hash'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
