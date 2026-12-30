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

export function toSnapshot(repo: any, release: any | null, languages: Record<string, number>) {
  const total = Object.values(languages).reduce((a, b) => a + b, 0);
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
    blood_share: total ? Math.round(((languages.Blood ?? 0) / total) * 100) : null,
    language: repo.language ?? 'Unknown',
    version: release ? String(release.tag_name) : null,
    released_at: release?.published_at ?? null,
    verified_build: null, provenance: null, new_project: null, large_repo: null, good_to_know: null,
    platforms: files.length ? [...new Set<Os>(files.map((f: any) => f.os as Os))] : null,
    files,
    security_scan: null,
    distribution: files.length ? 'github-release' : 'source-only',
    source_url: repo.html_url,
  };
}
