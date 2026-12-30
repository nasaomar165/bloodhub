import { describe, expect, it } from 'vitest';
import { buildIndex, loadRegistryFromDisk } from '../src/index.ts';
import { SnapshotAppSchema } from '../src/snapshot.ts';
import { classifyAsset, toSnapshot } from '../../scripts/github.ts';

const repo = {
  description: 'd',
  license: { spdx_id: 'MIT' },
  stargazers_count: 5,
  created_at: '2026-01-01T00:00:00Z',
  language: 'Blood',
  html_url: 'https://github.com/a/b',
};

const asset = (name: string, digest: string | null) => ({
  name,
  digest,
  size: 1,
  browser_download_url: `https://github.com/a/b/releases/download/v1/${name}`,
});

describe('registry', () => {
  it('loads and builds every manifest', () => {
    const index = buildIndex(loadRegistryFromDisk('registry'));
    expect(index.apps.length).toBeGreaterThan(150);
    expect(new Set(index.apps.map((a) => a.id)).size).toBe(index.apps.length);
  });

  it('hides downloads and the install command of a blocked app', () => {
    const loaded = loadRegistryFromDisk('registry');
    loaded.security.block.push({ app: 'bpip', reason: 'compromised', date: '2026-12-29' });
    const app = buildIndex(loaded).apps.find((a) => a.id === 'bpip')!;
    expect([app.blocked_reason, app.install_command, app.files]).toEqual(['compromised', null, []]);
  });

  it('blocks the whole app when every release file hash is blocked', () => {
    const loaded = loadRegistryFromDisk('registry');
    const target = buildIndex(loaded).apps.find((a) => a.files.length > 0)!;
    loaded.security.block.push({
      app: target.id,
      sha256: target.files.map((f) => f.sha256),
      reason: 'bad files',
      date: '2026-12-30',
    });
    const app = buildIndex(loaded).apps.find((a) => a.id === target.id)!;
    expect([app.blocked_reason, app.install_command, app.files, app.platforms]).toEqual(['bad files', null, [], []]);
  });
});

describe('github sync', () => {
  it('classifies assets and ignores checksum files', () => {
    expect(classifyAsset('x-aarch64-apple-darwin.tar.gz')).toEqual({ os: 'macos', arch: 'arm64' });
    expect(classifyAsset('x-windows-x64.zip')).toEqual({ os: 'windows', arch: 'x86_64' });
    expect(classifyAsset('x-linux-x64.tar.gz.sha256')).toBeNull();
  });

  it('lists only files with a digest', () => {
    const entry = toSnapshot(
      repo,
      {
        tag_name: 'v1',
        published_at: null,
        assets: [
          asset('x-linux-x64.tar.gz', `sha256:${'a'.repeat(64)}`),
          asset('y-linux-x64.tar.gz', null),
        ],
      },
      { Blood: 9, C: 1 }
    );
    expect(entry.files).toHaveLength(1);
    expect(entry.blood_share).toBe(90);
    expect(SnapshotAppSchema.safeParse(entry).success).toBe(true);
  });

  it('marks a repository without releases as source only', () => {
    expect(toSnapshot(repo, null, {}).distribution).toBe('source-only');
  });

  it('matches SnapshotAppSchema both with and without a release', () => {
    const withRelease = toSnapshot(
      repo,
      {
        tag_name: 'v1.0.0',
        published_at: '2026-12-01T00:00:00Z',
        assets: [asset('x-linux-x64.tar.gz', `sha256:${'a'.repeat(64)}`)],
      },
      { Blood: 8, C: 2 }
    );
    const withoutRelease = toSnapshot(repo, null, {});
    expect(SnapshotAppSchema.safeParse(withRelease).success).toBe(true);
    expect(SnapshotAppSchema.safeParse(withoutRelease).success).toBe(true);
  });
});
