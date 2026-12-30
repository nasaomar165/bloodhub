import fs from 'node:fs';
import { loadRegistryFromDisk } from '../core/src/loader.ts';
import { toSnapshot } from './github.ts';
import type { SnapshotApp } from '../core/src/types.ts';

const token = process.env.GITHUB_TOKEN;
if (!token) throw new Error('Set GITHUB_TOKEN (the unauthenticated limit is too low for the registry).');

async function get(path: string) {
  const res = await fetch(`https://api.github.com/${path}`, {
    headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json' },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.json() as Promise<any>;
}

const { manifests, snapshot } = loadRegistryFromDisk('registry');
const failed: string[] = [];
for (const { id, manifest } of manifests) {
  const slug = new URL(manifest.repository).pathname.replace(/^\/|\/$|\.git$/g, '');
  try {
    const repo = await get(`repos/${slug}`);
    if (!repo) throw new Error('repository not found');
    const release = await get(`repos/${slug}/releases/latest`);
    const languages = (await get(`repos/${slug}/languages`)) ?? {};
    const old = snapshot.apps[id];
    const next: SnapshotApp = toSnapshot(repo, release, languages);
    // Keep scan results only while they still describe the same release.
    if (old && old.version === next.version) {
      next.security_scan = old.security_scan;
      const hashes = (files: Array<{ sha256: string }>) => files.map((f) => f.sha256).sort().join();
      if (hashes(old.files) === hashes(next.files)) {
        snapshot.apps[id] = { ...next, provenance: old.provenance, verified_build: old.verified_build };
        continue;
      }
    }
    snapshot.apps[id] = next;
  } catch (error) {
    failed.push(`${id}: ${(error as Error).message}`);
  }
}
if (failed.length < manifests.length) {
  snapshot.snapshot_at = new Date().toISOString();
  snapshot.source = 'GitHub API';
  snapshot.note = 'Read from GitHub by the daily sync.';
  fs.writeFileSync('registry/snapshots/github-snapshot.json', JSON.stringify(snapshot, null, 1) + '\n');
}
console.log(`Synced ${manifests.length - failed.length}/${manifests.length}.`);
if (failed.length) {
  console.error(failed.join('\n'));
  process.exitCode = 1;
}
