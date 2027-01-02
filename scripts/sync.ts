import fs from 'node:fs';
import { loadRegistryFromDisk } from '../core/src/loader.ts';
import { carryOver, toSnapshot } from './github.ts';

const token = process.env.GITHUB_TOKEN;
if (!token) throw new Error('Set GITHUB_TOKEN (the unauthenticated limit is too low for the registry).');

async function get(path: string) {
  const res = await fetch(`https://api.github.com/${path}`, {
    headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json' },
  });
  // 409: the repository is empty, so it has no file tree.
  if (res.status === 404 || res.status === 409) return null;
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
    const tree = await get(`repos/${slug}/git/trees/${encodeURIComponent(repo.default_branch)}?recursive=1`);
    const old = snapshot.apps[id];
    const next = carryOver(old, toSnapshot(repo, release, tree, manifest.subpath));
    const newlyReplaced = (next.replaced_files?.length ?? 0) > (old?.replaced_files?.length ?? 0);
    if (newlyReplaced) {
      console.warn(`::warning::${id}: release files replaced under ${next.version}: ${next.replaced_files!.join(', ')}`);
    }
    const assets: any[] = release?.assets ?? [];
    if (assets.length && !next.files.length) {
      console.warn(`${id}: no usable download among: ${assets.map((a) => `${a.name}${a.digest ? '' : ' (no digest)'}`).join(', ')}`);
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
