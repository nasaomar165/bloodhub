// Red-flag scan and build-attestation check. Downloaded code is only read, never run.
// Usage: bun run registry:scan [app-id ...]
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { scanFiles } from '../checker/src/flags.ts';
import { loadRegistryFromDisk } from '../core/src/loader.ts';

const SOURCE = /\.(blood|rs|sh|bash|ps1|bat|cmd)$/i;
const INSTALLER = /^install[^.]*(\.(py|js|ts))?$/i;
const SNAPSHOT = 'registry/snapshots/github-snapshot.json';
const MAX_ASSET = 300_000_000;
const token = process.env.GITHUB_TOKEN;

const git = (args: string[], cwd?: string) =>
  execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    timeout: 180_000,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_LFS_SKIP_SMUDGE: '1' },
  }).trim();

// Regular files only: symlinks are skipped, so nothing outside the clone is read.
function sources(dir: string, root = dir): Array<{ name: string; bytes: Uint8Array }> {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === '.git' ? [] : sources(full, root);
    if (!e.isFile() || !(SOURCE.test(e.name) || INSTALLER.test(e.name))) return [];
    return [{ name: path.relative(root, full), bytes: fs.readFileSync(full) }];
  });
}

// The commit users get: the latest release tag, or the default branch when there is none.
function target(url: string, version: string | null) {
  if (version) {
    const refs = git(['ls-remote', url, `refs/tags/${version}`, `refs/tags/${version}^{}`]).split('\n');
    const line = refs.find((l) => l.endsWith('^{}')) ?? refs[0];
    if (line) return { ref: version, commit: line.split('\t')[0] };
  }
  const commit = git(['ls-remote', url, 'HEAD']).split('\t')[0];
  if (!commit) throw new Error('no HEAD commit');
  return { ref: null, commit };
}

async function attest(slug: string, files: Array<{ name: string; url: string; sha256: string; size_bytes: number | null }>, tmp: string) {
  let verified = 0;
  for (const file of files) {
    const res = await fetch(`https://api.github.com/repos/${slug}/attestations/sha256:${file.sha256}`, {
      headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json' },
    });
    if (res.status === 404) continue;
    if (!res.ok) throw new Error(`attestations: HTTP ${res.status}`);
    if (!((await res.json()) as { attestations?: unknown[] }).attestations?.length) continue;
    if ((file.size_bytes ?? 0) > MAX_ASSET) continue;
    const bytes = new Uint8Array(await (await fetch(file.url)).arrayBuffer());
    if (createHash('sha256').update(bytes).digest('hex') !== file.sha256) throw new Error(`${file.name}: sha256 mismatch`);
    const local = path.join(tmp, 'asset');
    fs.writeFileSync(local, bytes);
    execFileSync('gh', ['attestation', 'verify', local, '--repo', slug], {
      stdio: 'pipe',
      env: { ...process.env, GH_TOKEN: token },
    });
    verified += 1;
  }
  return verified;
}

const { manifests, snapshot } = loadRegistryFromDisk('registry');
const only = process.argv.slice(2);
const failed: string[] = [];
let scanned = 0;
const save = () => fs.writeFileSync(SNAPSHOT, JSON.stringify(snapshot, null, 1) + '\n');

for (const { id, manifest } of manifests) {
  const app = snapshot.apps[id];
  if (!app || (only.length && !only.includes(id))) continue;
  console.log(`scan ${id}`);
  const url = manifest.repository.replace(/\/$/, '');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'scan-'));
  try {
    const { ref, commit } = target(url, app.version);
    if (app.security_scan?.commit !== commit) {
      const repo = path.join(tmp, 'repo');
      git(['clone', '--quiet', '--depth', '1', '-c', 'core.symlinks=false', ...(ref ? ['--branch', ref] : []), url, repo]);
      const actual = git(['rev-parse', 'HEAD'], repo);
      const result = scanFiles(sources(path.join(repo, manifest.subpath ?? '')));
      // Nothing readable means nothing was checked: leave the app as "not run".
      app.security_scan = result.files_read
        ? {
            outcome: result.outcome,
            files_scanned: result.files_read,
            summary: `${result.detail} (commit ${actual.slice(0, 7)})`,
            commit: actual,
          }
        : null;
      scanned += 1;
    }
  } catch (error) {
    failed.push(`${id} scan: ${(error as Error).message.split('\n')[0]}`);
  }
  try {
    if (token && app.files.length && !app.provenance) {
      const n = await attest(new URL(url).pathname.slice(1), app.files, tmp);
      if (n) {
        app.provenance = `GitHub build attestation verified for ${n} of ${app.files.length} release files.`;
        app.verified_build = n === app.files.length ? true : null;
      }
    }
  } catch (error) {
    const { message, stderr } = error as Error & { stderr?: Buffer };
    failed.push(`${id} attestation: ${String(stderr ?? '').trim().split('\n').slice(-3).join(' | ') || message}`);
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  save();
}

const count = (o: string) => Object.values(snapshot.apps).filter((a) => a.security_scan?.outcome === o).length;
console.log(`Scanned ${scanned}. pass: ${count('pass')}, needs review: ${count('human')}, failed to run: ${failed.length}.`);
if (failed.length) console.error(failed.join('\n'));
