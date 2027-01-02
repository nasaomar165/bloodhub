import { describe, expect, it } from 'vitest';
import { mergeKeywords, buildIndex } from '../src/builder.ts';
import { loadRegistryFromDisk } from '../src/loader.ts';
import { evidenceProblem, SnapshotAppSchema } from '../src/snapshot.ts';

const none = () => false;
const build = (patch: object) => {
  const loaded = loadRegistryFromDisk('registry');
  Object.assign(loaded.snapshot.apps.bzf, patch);
  return buildIndex(loaded).apps.find((a) => a.id === 'bzf')!;
};

describe('evidence URLs', () => {
  const url = (ref: string) => `https://github.com/o/r/blob/${ref}/README.md#L1`;
  it('rejects placeholders and unpinned refs', () => {
    for (const ref of ['<COMMIT_SHA>', 'main', 'HEAD', 'v1.0.0', 'abc1234']) {
      expect(evidenceProblem(url(ref))).not.toBeNull();
    }
    expect(evidenceProblem(url('a'.repeat(40)))).toBeNull();
  });
});

describe('repository metadata', () => {
  it('accepts snapshot entries without the new fields', () => {
    const entry = { ...loadRegistryFromDisk('registry').snapshot.apps.bzf };
    delete entry.topics;
    delete entry.github_language;
    expect(SnapshotAppSchema.safeParse(entry).success).toBe(true);
  });
  it('merges keywords with manual ones first', () => {
    expect(mergeKeywords(['CLI'], [], none)).toEqual(['cli']);
    expect(mergeKeywords(['CLI'], ['blood', 'blood-lang', 'cli', 'tui', 'fzf'], (k) => k === 'fzf')).toEqual(['cli', 'tui']);
    expect(mergeKeywords([], Array.from({ length: 20 }, (_, i) => `t${i}`), none)).toHaveLength(10);
  });
  it('shows Blood only when it dominates', () => {
    expect(build({ language: 'Python', blood_share: 84 }).language).toBe('Blood');
    expect(build({ language: 'Python', blood_share: 49 }).language).toBe('Python');
    expect(build({ language: 'Python', blood_share: null }).language).toBe('Python');
  });
});
