import type { SnapshotApp } from '../core/src/types.ts';

export type Os = 'windows' | 'macos' | 'linux';

export function classifyAsset(name: string): { os: Os; arch: string } | null {
  const n = name.toLowerCase();
  if (
    /\.(sha256|sha512|sig|asc|pem|txt|json|sbom|md|build)$/.test(n) ||
    /(^|[-_.])(sha256sums?|sha512sums?|checksums?)([-_.]|$)/.test(n)
  ) {
    return null;
  }
  const os: Os | null = /darwin|macos|apple|\.dmg$/.test(n) ? 'macos'
    : /windows|win32|win64|[-_.]win[-_.]|\.(exe|msi)$/.test(n) ? 'windows'
    : /linux|\.(deb|rpm|appimage)$/.test(n) ? 'linux' : null;
  if (!os) return null;
  const arch = /aarch64|arm64/.test(n) ? 'arm64' : /x86_64|x86-64|amd64|x64/.test(n) ? 'x86_64' : 'unknown';
  return { os, arch };
}

export interface RepoTree {
  truncated?: boolean;
  tree: Array<{ type: string; path: string; size?: number }>;
}

const CODE_FILE = /\.(blood|rs|c|h|cc|cpp|hpp|cs|go|java|kt|swift|m|mm|py|js|jsx|ts|tsx|mjs|cjs|rb|php|lua|sh|bash|ps1|bat|zig|nix|el|vim|html|css|scss|vue|svelte|sql|metal|lean|m4)$/i;
const VENDORED = /(^|\/)(node_modules|vendor|third_party|target|dist|build)\//;

// Share of code bytes in .blood files. GitHub's language statistics are not used for this.
// Returns null (not measured) when the file list is missing, incomplete or has no code.
export function bloodShare(tree: RepoTree | null, subpath?: string): number | null {
  if (!tree || tree.truncated) return null;
  const prefix = subpath ? `${subpath.replace(/^\/+|\/+$/g, '')}/` : '';
  let code = 0;
  let blood = 0;
  for (const entry of tree.tree) {
    if (entry.type !== 'blob' || !entry.path.startsWith(prefix)) continue;
    if (!CODE_FILE.test(entry.path) || VENDORED.test(entry.path)) continue;
    code += entry.size ?? 0;
    if (/\.blood$/i.test(entry.path)) blood += entry.size ?? 0;
  }
  return code ? Math.round((blood / code) * 100) : null;
}

// Names of release files whose contents changed while keeping the same name.
export function replacedFiles(before: SnapshotApp['files'], after: SnapshotApp['files']): string[] {
  const known = new Map(before.map((f) => [f.name, f.sha256]));
  return after.filter((f) => known.has(f.name) && known.get(f.name) !== f.sha256).map((f) => f.name);
}

// Keeps results from the previous sync that still describe the same release.
export function carryOver(old: SnapshotApp | undefined, next: SnapshotApp): SnapshotApp {
  if (!old || old.version !== next.version) return next;
  const hashes = (files: SnapshotApp['files']) => files.map((f) => f.sha256).sort().join();
  const unchanged = hashes(old.files) === hashes(next.files);
  const replaced = [...new Set([...(old.replaced_files ?? []), ...replacedFiles(old.files, next.files)])];
  return {
    ...next,
    security_scan: old.security_scan,
    ...(unchanged ? { provenance: old.provenance, verified_build: old.verified_build } : {}),
    ...(replaced.length ? { replaced_files: replaced } : {}),
  };
}

export function toSnapshot(repo: any, release: any | null, tree: RepoTree | null, subpath?: string): SnapshotApp {
  const files = (release?.assets ?? []).flatMap((a: any) => {
    const kind = classifyAsset(a.name);
    const sha256 = /^sha256:([0-9a-f]{64})$/.exec(a.digest ?? '')?.[1];
    return kind && sha256
      ? [{ ...kind, variant: null, name: a.name, url: a.browser_download_url, sha256, size_bytes: a.size }]
      : [];
  });
  return {
    description: String(repo.description ?? '').slice(0, 280),
    license: repo.license?.spdx_id && repo.license.spdx_id !== 'NOASSERTION' ? repo.license.spdx_id : 'Unknown',
    stars: repo.stargazers_count,
    repo_created_at: repo.created_at,
    blood_share: bloodShare(tree, subpath),
    language: repo.language ?? 'Unknown',
    version: release ? String(release.tag_name) : null,
    released_at: release?.published_at ?? null,
    verified_build: null, provenance: null, new_project: null, large_repo: null, good_to_know: null,
    platforms: files.length ? [...new Set<Os>(files.map((f: any) => f.os as Os))] : null,
    files,
    security_scan: null,
    distribution: files.length ? 'github-release' : 'source-only',
    source_url: repo.html_url,
    topics: [...new Set<string>((repo.topics ?? []).map((t: string) => t.trim().toLowerCase()).filter(Boolean))],
    github_language: repo.language ?? null,
    homepage: /^https:\/\/\S+$/.test(repo.homepage ?? '') && URL.canParse(repo.homepage) ? repo.homepage : null,
    pushed_at: repo.pushed_at ?? null,
    archived: repo.archived === true,
  };
}
