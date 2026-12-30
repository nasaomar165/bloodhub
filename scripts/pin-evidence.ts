// Pins claim evidence from blob/HEAD to a real commit, only after re-reading the quote there.
// Usage: tsx scripts/pin-evidence.ts          (dry run, writes nothing)
//        tsx scripts/pin-evidence.ts --write
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parse as parseToml } from 'smol-toml';

export interface Deps {
  resolveCommit: (repoUrl: string) => string;
  fetchText: (url: string) => Promise<string>;
}

const realDeps: Deps = {
  resolveCommit: (repoUrl) =>
    execFileSync('git', ['ls-remote', repoUrl, 'HEAD'], {
      encoding: 'utf8',
      timeout: 60_000,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
    }).split('\t')[0].trim(),
  fetchText: async (url) => {
    const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.text();
  },
};

const HEAD_URL = /^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+)\/blob\/HEAD\/([^#?]+)(\?[^#]*)?#L(\d+)(?:-L(\d+))?$/;

export async function pinEvidence(claimsDir: string, write: boolean, deps: Deps = realDeps) {
  const report = { pinned: [] as string[], moved: [] as string[], review: [] as string[], errors: [] as string[] };
  const commits = new Map<string, string>();
  const pages = new Map<string, string[]>();

  for (const file of fs.readdirSync(claimsDir).filter((f) => f.endsWith('.toml')).sort()) {
    const full = path.join(claimsDir, file);
    const lines = fs.readFileSync(full, 'utf8').split('\n');
    const claims = parseToml(lines.join('\n')) as Record<string, { evidence?: string; quote?: string }>;
    let changed = false;

    for (const [feature, claim] of Object.entries(claims)) {
      const evidence = claim?.evidence ?? '';
      if (!evidence.includes('/blob/HEAD/')) continue;
      const id = `${file.replace('.toml', '')}/${feature}`;
      const match = HEAD_URL.exec(evidence);
      if (!match || !claim.quote) {
        report.review.push(`${id}: unsupported URL or missing quote`);
        continue;
      }
      const [, owner, repo, filePath, , start, end] = match;
      try {
        const repoUrl = `https://github.com/${owner}/${repo}`;
        const sha = commits.get(repoUrl) ?? deps.resolveCommit(repoUrl);
        if (!/^([0-9a-f]{40}|[0-9a-f]{64})$/.test(sha)) throw new Error('no commit returned');
        commits.set(repoUrl, sha);

        const rawUrl = `https://raw.githubusercontent.com/${owner}/${repo}/${sha}/${filePath}`;
        const text = pages.get(rawUrl) ?? (await deps.fetchText(rawUrl)).split(/\r?\n/);
        pages.set(rawUrl, text);

        let anchor = end ? `#L${start}-L${end}` : `#L${start}`;
        let moved = false;
        if (!text.slice(Number(start) - 1, Number(end ?? start)).join('\n').includes(claim.quote)) {
          const found = text.flatMap((line, i) => (line.includes(claim.quote!) ? [i + 1] : []));
          if (found.length !== 1) {
            report.review.push(`${id}: quote found ${found.length} times at ${sha.slice(0, 7)} (${evidence})`);
            continue;
          }
          anchor = `#L${found[0]}`;
          moved = true;
        }

        const next = evidence.replace('/blob/HEAD/', `/blob/${sha}/`).replace(/#.*$/, anchor);
        const row = lines.findIndex((l) => l.startsWith(`${feature} =`) && l.includes(`"${evidence}"`));
        if (row === -1) {
          report.review.push(`${id}: claim is not on a single line, edit by hand`);
          continue;
        }
        lines[row] = lines[row].replace(`"${evidence}"`, () => `"${next}"`);
        changed = true;
        report.pinned.push(id);
        if (moved) report.moved.push(`${id}: #L${start} -> ${anchor}`);
      } catch (error) {
        report.errors.push(`${id}: ${(error as Error).message.split('\n')[0]}`);
      }
    }
    if (write && changed) fs.writeFileSync(full, lines.join('\n'));
  }
  return report;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const write = process.argv.includes('--write');
  pinEvidence(path.resolve('registry/claims'), write).then((r) => {
    const section = (title: string, rows: string[]) => `\n## ${title} (${rows.length})\n${rows.map((x) => `- ${x}`).join('\n')}`;
    const out = [
      `# Pin evidence (${write ? 'written' : 'dry run'})`,
      `Can be pinned: ${r.pinned.length}`,
      section('Line number changed', r.moved),
      section('Needs your review (left unchanged)', r.review),
      section('Errors (left unchanged)', r.errors),
    ].join('\n');
    console.log(out);
    if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, out + '\n');
    if (r.errors.length && !r.pinned.length) process.exitCode = 1;
  });
}
