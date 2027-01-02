import type { SnapshotApp } from './types.ts';
import { LoadedRegistry, normalize } from './loader.ts';
import {
  AlternativeLink,
  IndexApp,
  RegistryIndex,
  SCHEMA_VERSION,
} from './types.ts';
import { SITE_URL } from './site.ts';

export const MAX_INDEX_BYTES = 16 * 1024 * 1024;
export { SITE_URL };

// blood_share (code bytes in .blood files) at or above this shows the app as Blood.
export const BLOOD_DOMINANT_SHARE = 50;
const MAX_TOPICS = 10;

// Manual keywords come first. Topics are written by repository owners, so program
// names are dropped from them to stop an app ranking under a program it is not.
export function mergeKeywords(manual: string[], topics: string[], reserved: (k: string) => boolean): string[] {
  const clean = (list: string[]) => list.map((k) => k.trim().toLowerCase()).filter(Boolean);
  const own = [...new Set(clean(manual))];
  const synced = [...new Set(clean(topics))]
    .filter((k) => k !== 'blood' && k !== 'blood-lang' && !own.includes(k) && !reserved(k))
    .slice(0, MAX_TOPICS);
  return [...own, ...synced];
}

export function buildIndex(loaded: LoadedRegistry, generatedAt?: string): RegistryIndex {
  const incumbentByKey = new Map<string, (typeof loaded.incumbents)[number]>();
  for (const inc of loaded.incumbents) {
    incumbentByKey.set(normalize(inc.id), inc);
    incumbentByKey.set(normalize(inc.name), inc);
    for (const alias of inc.aliases) {
      incumbentByKey.set(normalize(alias), inc);
    }
  }

  // Aliases are not reserved: some are generic words such as "fuzzy finder".
  const programNames = new Set(
    loaded.incumbents.flatMap((inc) => [inc.id, inc.name, ...(inc.commands ?? [])]).map(normalize),
  );

  const apps: IndexApp[] = loaded.manifests.map(({ id, manifest }) => {
    // A newly added app has no snapshot entry until the next daily sync.
    const snap: SnapshotApp = loaded.snapshot.apps[id] ?? {
      description: manifest.description ?? manifest.name,
      license: 'Unknown',
      stars: 0,
      repo_created_at: null,
      blood_share: null,
      language: manifest.language ?? 'Unknown',
      version: null,
      released_at: null,
      verified_build: null,
      provenance: null,
      new_project: null,
      large_repo: null,
      good_to_know: null,
      platforms: null,
      files: [],
      security_scan: null,
    };

    const alternatives_to: AlternativeLink[] = manifest.alternatives_to.map((entry) => {
      if (typeof entry === 'string') {
        const inc = incumbentByKey.get(normalize(entry));
        if (!inc) {
          throw new Error(`App "${id}" references unknown incumbent "${entry}".`);
        }
        return {
          id: inc.id,
          name: inc.name,
          relation: 'full',
          notes: null,
          compared_on: null,
          checked: null,
        };
      }
      const inc = incumbentByKey.get(normalize(entry.name));
      if (!inc) {
        throw new Error(`App "${id}" references unknown incumbent "${entry.name}".`);
      }
      return {
        id: inc.id,
        name: inc.name,
        relation: entry.relation,
        notes: entry.notes ?? null,
        compared_on: entry.compared_on ?? null,
        checked: entry.checked ?? null,
      };
    });

    const appBlock = loaded.security.block.find((b) => {
      if (b.app !== id) return false;
      if (b.versions && b.versions.length > 0) {
        return snap.version !== null && b.versions.includes(snap.version);
      }
      if (b.sha256 && b.sha256.length > 0) {
        return false;
      }
      return true;
    });

    const blockedShaSet = new Set<string>();
    for (const b of loaded.security.block) {
      if (b.app === id && b.sha256) {
        for (const h of b.sha256) blockedShaSet.add(h.toLowerCase());
      }
    }

    const safeFiles = snap.files.filter((f) => !blockedShaSet.has(f.sha256.toLowerCase()));
    const hashBlock =
      snap.files.length > 0 && safeFiles.length === 0
        ? loaded.security.block.find(
            (b) =>
              b.app === id &&
              b.sha256?.some((h) => snap.files.some((f) => f.sha256.toLowerCase() === h.toLowerCase()))
          )
        : undefined;
    const activeBlock = appBlock ?? hashBlock;
    const filteredFiles = activeBlock ? [] : safeFiles;
    const platforms = activeBlock
      ? []
      : safeFiles.length < snap.files.length
        ? [...new Set(safeFiles.map((f) => f.os))]
        : (snap.platforms ?? []);

    return {
      id,
      name: manifest.name,
      repository: manifest.repository,
      subpath: manifest.subpath ?? null,
      description: manifest.description ?? snap.description,
      category: manifest.category,
      kind: manifest.kind ?? 'application',
      gui: manifest.gui ?? false,
      binaries: manifest.binaries ?? [id],
      keywords: mergeKeywords(manifest.keywords ?? [], snap.topics ?? [], (k) => programNames.has(normalize(k))),
      language:
        manifest.language ?? ((snap.blood_share ?? 0) >= BLOOD_DOMINANT_SHARE ? 'Blood' : snap.language),
      github_language: snap.github_language ?? null,
      homepage: snap.homepage ?? null,
      pushed_at: snap.pushed_at ?? null,
      archived: snap.archived ?? false,
      install: manifest.install ?? null,
      blood_share: snap.blood_share,
      license: snap.license,
      stars: snap.stars,
      version: snap.version,
      released_at: snap.released_at,
      repo_created_at: snap.repo_created_at,
      verified_build: snap.verified_build,
      provenance: snap.provenance,
      new_project: snap.new_project,
      large_repo: snap.large_repo,
      good_to_know: manifest.good_to_know ?? snap.good_to_know ?? [],
      platforms,
      files: filteredFiles,
      alternatives_to,
      claims: loaded.claimsByApp[id] ?? [],
      // A file swapped under the same version needs a person, whatever the source scan said.
      security_scan: snap.replaced_files?.length
        ? {
            outcome: 'human',
            files_scanned: snap.security_scan?.files_scanned ?? 0,
            summary: `Release files were replaced under the same version: ${snap.replaced_files.join(', ')}`,
          }
        : snap.security_scan,
      distribution: snap.distribution ?? null,
      source_url: snap.source_url ?? null,
      blocked_reason: activeBlock ? activeBlock.reason : null,
      install_command: activeBlock ? null : `bloodhub install ${id}`,
      page: `${SITE_URL}/apps/${id}/`,
    };
  });

  // Derived from the manifests, so it always matches /v1/alternatives.
  const incumbents = loaded.incumbents.map((inc) => ({
    ...inc,
    apps: apps.filter((app) => app.alternatives_to.some((link) => link.id === inc.id)).map((app) => app.id),
  }));

  return {
    schema: SCHEMA_VERSION,
    generated_at: generatedAt ?? loaded.snapshot.snapshot_at,
    source: loaded.snapshot.source,
    note: loaded.snapshot.note,
    incumbents,
    features: loaded.features,
    apps,
    security: loaded.security,
  };
}

/**
 * Mirrors Rustyard's `api/src/data.rs::accept` guard:
 * rejects oversized, invalid-schema, dramatically shrunk, or older index snapshots.
 */
export function acceptIndex(bytes: Uint8Array, previous?: RegistryIndex | null): RegistryIndex {
  if (bytes.byteLength > MAX_INDEX_BYTES) {
    throw new Error(`index.json is larger than ${MAX_INDEX_BYTES} bytes`);
  }
  const text = new TextDecoder().decode(bytes);
  let parsed: RegistryIndex;
  try {
    parsed = JSON.parse(text) as RegistryIndex;
  } catch {
    throw new Error('index.json is not valid JSON');
  }
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('index.json must be an object');
  }
  if (parsed.schema !== SCHEMA_VERSION) {
    throw new Error(`Unsupported index schema: ${String((parsed as { schema?: unknown }).schema)}`);
  }
  if (!Array.isArray(parsed.apps) || !Array.isArray(parsed.incumbents) || !Array.isArray(parsed.features)) {
    throw new Error('index.json is missing required collections');
  }
  for (const app of parsed.apps) {
    if (!app.repository || !app.repository.startsWith('https://')) {
      throw new Error(`App "${app.id}" has a non-HTTPS repository URL`);
    }
  }
  if (previous) {
    if (parsed.apps.length * 2 < previous.apps.length) {
      throw new Error(`index.json went from ${previous.apps.length} to ${parsed.apps.length} apps`);
    }
    if (parsed.incumbents.length * 2 < previous.incumbents.length) {
      throw new Error(
        `index.json went from ${previous.incumbents.length} to ${parsed.incumbents.length} programs`
      );
    }
    if (parsed.generated_at < previous.generated_at) {
      throw new Error(
        `index.json from ${parsed.generated_at} is older than the copy in use (${previous.generated_at})`
      );
    }
  }
  return parsed;
}
