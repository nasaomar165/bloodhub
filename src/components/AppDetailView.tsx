import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  ExternalLink,
  GitCompare,
  Github,
  Globe,
  ShieldCheck,
  Star,
} from 'lucide-react';
import type { AppDetail, Os, ReleaseFile, ViewRoute } from '../types.ts';
import { AppGlyph, PixelCardTrim } from './PixelArtwork.tsx';
import { fetchWithRetry } from '../utils/fetchWithRetry.ts';
import { InstallBox } from './InstallBox.tsx';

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

const OS_LABELS: Record<Os, string> = {
  windows: 'Windows',
  macos: 'macOS',
  linux: 'Linux',
};

const DATE_FORMATTER = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});

function detectVisitorOs(): Os | null {
  if (typeof navigator === 'undefined') return null;
  const nav = navigator as Navigator & {
    userAgentData?: { platform?: string; mobile?: boolean };
  };
  const ua = (navigator.userAgent || '').toLowerCase();
  const platform = (nav.userAgentData?.platform || navigator.platform || '').toLowerCase();

  // Treat Android and iOS (including iPadOS desktop-mode UA) as unsupported before matching linux/macos.
  if (nav.userAgentData?.mobile === true) return null;
  if (/android|iphone|ipad|ipod|ios/.test(ua) || /android|iphone|ipad|ipod|ios/.test(platform)) {
    return null;
  }
  if (platform.includes('mac') && navigator.maxTouchPoints > 1) return null;

  if (platform.includes('win') || ua.includes('windows')) return 'windows';
  if (platform.includes('mac') || ua.includes('macintosh') || ua.includes('mac os x')) {
    return 'macos';
  }
  if (platform.includes('linux') || ua.includes('linux')) return 'linux';
  return null;
}

function pickPrimaryFile(files: ReleaseFile[], visitorOs: Os | null): ReleaseFile | null {
  if (!visitorOs || files.length === 0) return null;
  const matching = files.filter((file) => file.os === visitorOs);
  if (matching.length === 0) return null;
  if (matching.length === 1) return matching[0];

  const distinctArches = new Set(matching.map((file) => file.arch));
  if (distinctArches.size === 1) return matching[0];

  const preferredArch = visitorOs === 'macos' ? 'arm64' : 'x86_64';
  return matching.find((file) => file.arch === preferredArch) ?? matching[0];
}

function formatFileType(name: string): string {
  const lower = name.toLowerCase();
  const compound = ['.tar.gz', '.tar.xz', '.tar.bz2', '.tar.zst'].find((ext) => lower.endsWith(ext));
  if (compound) return compound.slice(1);
  if (lower.endsWith('.appimage')) return 'AppImage';
  const match = name.match(/\.([a-z0-9]{1,10})$/i);
  return match ? match[1].toLowerCase() : 'binary';
}

function formatOtherFileLabel(file: ReleaseFile): string {
  const archLabel = file.variant ? `${file.arch} (${file.variant})` : file.arch;
  return `${OS_LABELS[file.os]} · ${archLabel} · ${formatFileType(file.name)}`;
}

function formatFileSize(bytes: number | null): string | null {
  if (bytes === null) return null;
  if (bytes >= 1_000_000) return `${(bytes / 1_000_000).toFixed(2)} MB`;
  if (bytes >= 1_000) return `${Math.round(bytes / 1_000)} KB`;
  return `${bytes} B`;
}

function formatDate(value: string | null | undefined): string | null {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return DATE_FORMATTER.format(parsed);
}

function formatHomepageLabel(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'Website';
  }
}

export function AppDetailView({ id, onNavigate }: AppDetailViewProps) {
  const [app, setApp] = useState<AppDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showAllOtherFiles, setShowAllOtherFiles] = useState(false);
  const visitorOs = useMemo(() => detectVisitorOs(), []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setShowAllOtherFiles(false);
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
  const sourceUrl = app.source_url ?? (app.subpath ? `${app.repository}/tree/main/${app.subpath}` : app.repository);
  const primaryFile = pickPrimaryFile(app.files, visitorOs);
  const otherFiles = primaryFile ? app.files.filter((file) => file !== primaryFile) : app.files;
  const hiddenOtherCount = Math.max(0, otherFiles.length - 3);
  const visibleOtherFiles = showAllOtherFiles ? otherFiles : otherFiles.slice(0, 3);
  const hasScanPass = app.security_scan?.outcome === 'pass';
  const scanWarning = hasScanPass
    ? null
    : app.security_scan
      ? 'Review note — read Security & provenance before running.'
      : 'No automated scan recorded for this release.';
  const latestReleaseDate = formatDate(app.released_at);
  const repoCreatedDate = formatDate(app.repo_created_at);
  const showDatesCard = Boolean(latestReleaseDate || repoCreatedDate);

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
                  <a
                    href={app.repository}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${app.stars.toLocaleString()} GitHub stars — open ${app.name} repository`}
                    title={`Open ${app.name} on GitHub (${app.stars.toLocaleString()} stars)`}
                    className="inline-flex h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-border-strong bg-transparent px-2.5 text-[12.5px] font-semibold text-on-surface hover:bg-surface-elevated transition-colors tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <Github className="h-3.5 w-3.5" />
                    <Star className="h-3.5 w-3.5 fill-orange-500 text-orange-500" />
                    <span>{app.stars.toLocaleString()}</span>
                  </a>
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

                {(app.archived || app.homepage) && (
                  <div className="mt-3 flex flex-wrap items-center gap-2.5 text-[12.5px]">
                    {app.archived && (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-warning/40 bg-warning/10 px-2.5 py-0.5 font-medium text-warning">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        <span>Archived: no longer maintained</span>
                      </span>
                    )}
                    {app.homepage && (
                      <a
                        href={app.homepage}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={app.homepage}
                        className="inline-flex items-center gap-1.5 rounded-full border border-border bg-bg px-3 py-1 font-medium text-on-surface hover:border-border-strong hover:bg-surface-elevated transition-colors"
                      >
                        <Globe className="h-3.5 w-3.5 shrink-0 text-muted" />
                        <span className="truncate max-w-[240px]">{formatHomepageLabel(app.homepage)}</span>
                        <ExternalLink className="h-3 w-3 shrink-0 text-muted" />
                      </a>
                    )}
                  </div>
                )}
                {(app.keywords?.length ?? 0) > 0 && (
                  <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Topics">
                    {app.keywords!.map((k) => (
                      <li key={k}>
                        <button
                          type="button"
                          onClick={() => onNavigate({ page: 'catalog', query: k })}
                          className="inline-flex items-center rounded-md border border-border bg-bg px-2.5 py-1 font-mono text-[11.5px] font-medium text-text hover:border-border-strong hover:bg-surface-elevated hover:text-on-surface transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                          {k}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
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

          {/* Blocked Warning or OS-Aware Download Bar */}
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
          ) : app.files.length === 0 ? (
            <div className="mt-7 flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-border bg-bg p-4">
              <div className="min-w-0">
                <p className="text-[14px] font-semibold text-on-surface">Source only</p>
                <p className="mt-0.5 text-[12.5px] text-muted">
                  No downloadable release files are available for this project.
                </p>
              </div>
              <a
                href={sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border-strong bg-surface px-3.5 text-[13px] font-medium text-on-surface hover:bg-surface-elevated transition-colors whitespace-nowrap shrink-0"
              >
                <span>View source</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          ) : (
            <div className="mt-7 rounded-[12px] border border-border bg-bg p-4">
              {primaryFile ? (
                <div>
                  <div className="flex flex-wrap items-center gap-3">
                    <a
                      href={primaryFile.url}
                      rel="noopener noreferrer"
                      className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-[13.5px] font-semibold text-white hover:bg-tertiary transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tertiary"
                    >
                      <Download className="h-4 w-4" />
                      <span>Download for {OS_LABELS[primaryFile.os]}</span>
                    </a>
                    {scanWarning && (
                      <p className="inline-flex items-center gap-1.5 text-[12.5px] text-warning">
                        <AlertTriangle className="h-4 w-4 shrink-0" />
                        <span>{scanWarning}</span>
                      </p>
                    )}
                  </div>
                  <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12.5px] text-muted tabular-nums">
                    <span className="font-mono text-text break-all">{primaryFile.name}</span>
                    {formatFileSize(primaryFile.size_bytes) && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{formatFileSize(primaryFile.size_bytes)}</span>
                      </>
                    )}
                    {app.version && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{app.version}</span>
                      </>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  <p className="text-[14px] font-semibold text-on-surface">
                    No download for your system yet
                  </p>
                  {scanWarning && (
                    <p className="inline-flex items-center gap-1.5 text-[12.5px] text-warning">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      <span>{scanWarning}</span>
                    </p>
                  )}
                </div>
              )}

              {otherFiles.length > 0 && (
                <div className="mt-3.5 border-t border-border/70 pt-3">
                  <p className="text-[12px] font-medium text-muted">Other computers</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {visibleOtherFiles.map((file) => (
                      <a
                        key={file.name}
                        href={file.url}
                        rel="noopener noreferrer"
                        title={file.name}
                        aria-label={`Download ${file.name} (${formatOtherFileLabel(file)})`}
                        className="inline-flex items-center gap-1.5 rounded-full border border-border-strong bg-surface px-3 py-1 text-[12px] font-medium text-text hover:bg-surface-elevated hover:text-on-surface transition-colors"
                      >
                        <span>{formatOtherFileLabel(file)}</span>
                      </a>
                    ))}
                    {hiddenOtherCount > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowAllOtherFiles((prev) => !prev)}
                        aria-expanded={showAllOtherFiles}
                        className="inline-flex items-center gap-1 rounded-full border border-border-strong bg-transparent px-3 py-1 text-[12px] font-medium text-primary hover:bg-surface-elevated transition-colors tabular-nums"
                      >
                        <span>{showAllOtherFiles ? 'Show less' : `More (${hiddenOtherCount})`}</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left 2 columns: Install + Alternatives + Claims & Evidence */}
        <div className="space-y-6 lg:col-span-2">
          <InstallBox app={app} />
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

          {showDatesCard && (
            <div className="rounded-[18px] border border-border bg-surface p-6">
              <dl className="divide-y divide-border/60 text-[13.5px]">
                {latestReleaseDate && (
                  <div className="flex items-center justify-between gap-4 py-2 first:pt-0 last:pb-0">
                    <dt className="text-muted">Latest release</dt>
                    <dd className="font-medium text-on-surface tabular-nums">{latestReleaseDate}</dd>
                  </div>
                )}
                {repoCreatedDate && (
                  <div className="flex items-center justify-between gap-4 py-2 first:pt-0 last:pb-0">
                    <dt className="text-muted">Repository created</dt>
                    <dd className="font-medium text-on-surface tabular-nums">{repoCreatedDate}</dd>
                  </div>
                )}
                {app.pushed_at && (
                  <div className="flex items-center justify-between gap-4 py-2 first:pt-0 last:pb-0">
                    <dt className="text-muted">Last code push</dt>
                    <dd className="font-medium text-on-surface tabular-nums">
                      {new Date(app.pushed_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}
                    </dd>
                  </div>
                )}
              </dl>
            </div>
          )}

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
