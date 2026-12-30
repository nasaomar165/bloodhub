#!/usr/bin/env bun
// The BloodHub command line. Exit codes: 0 ok, 1 network or server error, 2 wrong usage, 3 nothing matched,
// 4 `check` found something a person should look at.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, join, relative } from 'node:path';
import { parseArgs } from 'node:util';
import { MAX_FILE_BYTES, scanFiles } from '../checker/src/flags.ts';

export const VERSION = '0.1.0';
// Swap this to the production https:// URL before release.
export const DEFAULT_API = 'https://bloodhub-store.vercel.app';

export const USAGE = `bloodhub: find open-source software written in Blood

Usage:
  bloodhub search [query...] [--category C] [--feature F]... [--include-unknown] [--limit N]
  bloodhub info <app> [--claims]
  bloodhub alt <program> [--limit N]
  bloodhub compare <app> <app> [app...] [--feature F]... [--claims]
  bloodhub scan <tool> [tool...]     Blood replacements for tools you use
  bloodhub check [path]              look for red flags in local source

All commands:
  --json         print the API response as JSON
  --api <url>    API address (or set BLOODHUB_API)
  --no-color     accepted; output has no color
  -v, --version  print the CLI version
  -h, --help     print this help
`;

interface Out {
  out: (line: string) => void;
  err: (line: string) => void;
}

interface App {
  id: string;
  description: string;
  repository: string;
  category: string;
  license: string;
  stars: number;
  version: string | null;
  platforms: string[];
  blocked_reason: string | null;
  claims: Array<{ feature: string; state: string; os?: string[]; quote: string | null; evidence: string | null }>;
}

// Registry text comes from other people: drop control characters so it cannot drive the terminal.
export const clean = (s: unknown) =>
  String(s ?? '')
    .replace(/[\t\r\n]+/g, ' ')
    .replace(/[\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '');

// True when value is an object whose listed keys are all strings.
const hasStrings = (value: unknown, ...keys: string[]) =>
  typeof value === 'object' && value !== null && keys.every((k) => typeof (value as Record<string, unknown>)[k] === 'string');

const MAX_SCAN_TOOLS = 12;
const MAX_COMPARE_APPS = 8;
const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;
const SKIPPED_DIRS = new Set(['.git', 'node_modules', 'target', 'dist']);

// Source and install scripts: the files the red-flag rules look at.
const isCheckable = (name: string) => /\.(blood|rs|sh|bash|ps1|bat|cmd)$/i.test(name) || /^install/i.test(name);

// Symbolic links inside a folder are neither files nor folders here, so they are never followed.
function listSources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return SKIPPED_DIRS.has(entry.name) ? [] : listSources(path);
    return entry.isFile() && isCheckable(entry.name) ? [path] : [];
  });
}

// Runs on this machine only: nothing is sent to the API.
function check(target: string, json: boolean, io: Out): number {
  let files: Array<{ name: string; bytes: Uint8Array }>;
  let tooLarge: Uint8Array | undefined; // one stand-in shared by every oversized file
  try {
    const single = statSync(target).isFile();
    files = (single ? [target] : listSources(target)).map((path) => ({
      name: single ? basename(path) : relative(target, path),
      // An oversized file is not loaded; the checker reports it as unread.
      bytes: statSync(path).size > MAX_FILE_BYTES ? (tooLarge ??= new Uint8Array(MAX_FILE_BYTES + 1)) : readFileSync(path),
    }));
  } catch {
    io.err(`Could not read ${clean(target)}`);
    return 2;
  }
  if (files.length === 0) {
    io.err('No source files to check.');
    return 3;
  }

  const result = scanFiles(files);
  if (json) {
    io.out(JSON.stringify(result));
  } else {
    for (const finding of result.findings) io.out(clean(finding));
    for (const file of result.missed) io.out(`Not read: ${clean(file)}`);
    io.out(
      result.outcome === 'pass'
        ? `No red flag in ${count(result.files_read, 'file')}. This does not prove the code is safe.`
        : `${count(result.findings.length, 'red flag')}, ${count(result.missed.length, 'file')} not read. Review by hand.`
    );
  }
  return result.outcome === 'pass' ? 0 : 4;
}

type Fetched = { ok: true; data: any; body: string } | { ok: false; status: number; reason: string };

// One GET. status is 0 when the server could not be reached.
async function request(url: string, api: string, get: (url: string) => Promise<Response>): Promise<Fetched> {
  let res: Response;
  let body: string;
  try {
    res = await get(url);
    body = await res.text();
  } catch {
    return { ok: false, status: 0, reason: `Could not reach the API at ${clean(api)}` };
  }
  if (res.status === 429) return { ok: false, status: 429, reason: 'Too many requests. Wait a minute and try again.' };
  let data: any;
  try {
    data = JSON.parse(body);
  } catch {
    if (res.ok) return { ok: false, status: res.status, reason: 'The API returned invalid JSON.' };
  }
  if (!res.ok) {
    const reason = typeof data?.error === 'string' ? clean(data.error) : `The API answered with status ${res.status}.`;
    return { ok: false, status: res.status, reason };
  }
  return { ok: true, data, body };
}

async function scan(tools: string[], api: string, json: boolean, io: Out, get: (url: string) => Promise<Response>) {
  const results: Array<{ query: string; match: any }> = [];
  for (const query of tools) {
    const res = await request(`${api}/v1/alternatives/${encodeURIComponent(query)}`, api, get);
    if (res.ok === false) {
      if (res.status !== 404) {
        io.err(res.reason);
        return 1;
      }
      results.push({ query, match: null });
      continue;
    }
    const list = res.data?.alternatives;
    if (!Array.isArray(list) || !list.every((a: unknown) => hasStrings(a, 'id', 'relation'))) {
      io.err('The API returned an unexpected response.');
      return 1;
    }
    results.push({ query, match: res.data });
  }

  const found = results.filter((r) => r.match?.alternatives.length).length;
  if (json) {
    io.out(JSON.stringify(results));
  } else {
    for (const { query, match } of results) {
      const [best, ...others] = match?.alternatives ?? [];
      if (!best) {
        io.out(`${clean(query)}: no Blood replacement listed yet`);
        continue;
      }
      const flag = best.blocked_reason ? ' [BLOCKED]' : '';
      const more = others.length ? `, ${others.length} more` : '';
      io.out(`${clean(query)}: ${clean(best.id)}${flag} (${clean(best.relation)}${more})`);
    }
    io.out(`${found} of ${results.length} have a Blood alternative.`);
  }
  return found ? 0 : 3;
}

function isComparison(data: any): boolean {
  return (
    Array.isArray(data?.apps) &&
    data.apps.every((a: unknown) => hasStrings(a, 'id')) &&
    Array.isArray(data.features) &&
    data.features.every(
      (f: any) => hasStrings(f, 'name') && Array.isArray(f.cells) && f.cells.length === data.apps.length
    )
  );
}

function printComparison(data: any, evidence: boolean, io: Out): void {
  io.out(data.apps.map((a: any) => `${clean(a.id)}${a.blocked_reason ? ' [BLOCKED]' : ''}`).join(' vs '));
  if (data.features.length === 0) io.out('No feature evidence for these apps.');
  for (const feature of data.features) {
    io.out(clean(feature.name));
    feature.cells.forEach((cell: any, i: number) => {
      const only = Array.isArray(cell?.os) && cell.os.length ? ` (${cell.os.map(clean).join(', ')} only)` : '';
      io.out(`  ${clean(data.apps[i].id)}: ${clean(cell?.state ?? 'unknown')}${only}`);
      if (evidence && cell?.evidence?.quote) io.out(`    "${clean(cell.evidence.quote)}"`);
      if (evidence && cell?.evidence?.url) io.out(`    ${clean(cell.evidence.url)}`);
    });
  }
}

// Plain http is only for a server on this machine.
function apiBase(value: string): string | null {
  try {
    const url = new URL(value);
    const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1' || url.hostname === '[::1]';
    if (url.protocol !== 'https:' && !(url.protocol === 'http:' && local)) return null;
    return value.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

function parse(argv: string[]) {
  try {
    return parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        json: { type: 'boolean' },
        claims: { type: 'boolean' },
        help: { type: 'boolean', short: 'h' },
        version: { type: 'boolean', short: 'v' },
        'no-color': { type: 'boolean' },
        api: { type: 'string' },
        category: { type: 'string' },
        feature: { type: 'string', multiple: true },
        'include-unknown': { type: 'boolean' },
        limit: { type: 'string' },
      },
    });
  } catch {
    return null;
  }
}

export async function run(
  argv: string[],
  io: Out,
  env: Record<string, string | undefined> = {},
  get: (url: string) => Promise<Response> = (url) => fetch(url, { signal: AbortSignal.timeout(15_000) })
): Promise<number> {
  const parsed = parse(argv);
  if (argv.length === 0 || parsed?.values.help) {
    io.out(USAGE);
    return 0;
  }
  if (parsed?.values.version) {
    io.out(`bloodhub ${VERSION}`);
    return 0;
  }

  const usage = () => {
    io.err(USAGE);
    return 2;
  };
  if (!parsed) return usage();

  const { values, positionals } = parsed;
  const [command, ...rest] = positionals;
  if (!['search', 'info', 'alt', 'compare', 'scan', 'check'].includes(command)) return usage();

  if (command === 'check') {
    return rest.length > 1 ? usage() : check(rest[0] ?? '.', values.json === true, io);
  }
  const tools = Array.from(new Set(rest.join(' ').toLowerCase().split(/[\s,;]+/).filter(Boolean)));
  if (command === 'scan' && (tools.length === 0 || tools.length > MAX_SCAN_TOOLS)) return usage();
  const apps = Array.from(new Set(rest.filter(Boolean)));
  if (command === 'compare' && (apps.length < 2 || apps.length > MAX_COMPARE_APPS)) return usage();

  const target = command === 'search' ? rest.join(' ') : (rest[0] ?? '');
  if ((command === 'info' || command === 'alt') && rest.length !== 1) return usage();
  if (command === 'search' && !target && !values.feature?.some(Boolean) && !values.category) return usage();

  const limit = Number(values.limit ?? 20);
  if (!Number.isInteger(limit) || limit < 1 || limit > 500) return usage();

  const api = apiBase(values.api ?? (env.BLOODHUB_API || DEFAULT_API));
  if (!api) {
    io.err('The API address must use https (http is accepted for localhost only).');
    return 2;
  }

  if (command === 'scan') return scan(tools, api, values.json === true, io, get);

  let url = `${api}/v1/${command === 'info' ? 'apps' : 'alternatives'}/${encodeURIComponent(target)}`;
  if (command === 'search') {
    const query = new URLSearchParams({ q: target, limit: String(limit) });
    if (values.category) query.set('category', values.category);
    for (const feature of values.feature ?? []) if (feature) query.append('need', feature);
    if (values['include-unknown']) query.set('include_unknown', 'true');
    url = `${api}/v1/search?${query}`;
  } else if (command === 'compare') {
    const query = new URLSearchParams({ apps: apps.join(',') });
    for (const feature of values.feature ?? []) if (feature) query.append('features', feature);
    url = `${api}/v1/compare?${query}`;
  }

  const res = await request(url, api, get);
  if (res.ok === false) {
    if (res.status === 404) {
      // For compare the server names the missing app.
      io.err(command === 'compare' ? res.reason : `Not found: ${clean(target)}`);
      return 3;
    }
    io.err(res.reason);
    return 1;
  }
  const { data, body } = res;

  if (command === 'search') {
    if (!Array.isArray(data?.items) || !data.items.every((i: unknown) => hasStrings(i, 'id', 'description'))) {
      io.err('The API returned an unexpected response.');
      return 1;
    }
    if (values.json) io.out(body);
    const leftOut = Number(data.features?.unknown_left_out ?? 0);
    if (!values.json && leftOut > 0) {
      io.err(`Left out ${leftOut} with no evidence for the feature (add --include-unknown to list them).`);
    }
    if (data.items.length === 0) {
      io.err('No apps matched.');
      return 3;
    }
    if (values.json) return 0;
    for (const item of data.items) {
      const flag = item.blocked_reason ? ' [BLOCKED]' : '';
      io.out(`${clean(item.id)}${flag}  (stars ${clean(item.stars)})`);
      io.out(`  ${clean(item.description)}`);
    }
  } else if (command === 'compare') {
    if (!isComparison(data)) {
      io.err('The API returned an unexpected response.');
      return 1;
    }
    if (values.json) io.out(body);
    else printComparison(data, values.claims === true, io);
  } else if (command === 'alt') {
    if (!Array.isArray(data?.alternatives) || !data.alternatives.every((a: unknown) => hasStrings(a, 'id', 'relation'))) {
      io.err('The API returned an unexpected response.');
      return 1;
    }
    const alternatives = data.alternatives.slice(0, limit);
    if (values.json) io.out(JSON.stringify({ ...data, alternatives }));
    if (alternatives.length === 0) {
      io.err(`No Blood alternative listed for ${clean(data.name ?? target)}.`);
      return 3;
    }
    if (values.json) return 0;
    for (const alt of alternatives) {
      const flag = alt.blocked_reason ? ' [BLOCKED]' : '';
      io.out(`${clean(alt.id)}${flag}  (${clean(alt.relation)})`);
      if (alt.notes) io.out(`  ${clean(alt.notes)}`);
    }
  } else {
    const badClaims = Array.isArray(data?.claims) && !data.claims.every((x: unknown) => hasStrings(x, 'feature', 'state'));
    if (!hasStrings(data, 'id', 'description', 'repository', 'category', 'license') || badClaims) {
      io.err('The API returned an unexpected response.');
      return 1;
    }
    if (values.json) {
      io.out(body);
      return 0;
    }
    const app = data as App;
    const platforms = Array.isArray(app.platforms) ? app.platforms : [];
    const claims = Array.isArray(app.claims) ? app.claims : [];
    io.out(clean(app.id));
    io.out(`  ${clean(app.description)}`);
    if (app.blocked_reason) io.out(`  BLOCKED: ${clean(app.blocked_reason)}`);
    io.out(`  repository: ${clean(app.repository)}`);
    io.out(`  category:   ${clean(app.category)}`);
    io.out(`  license:    ${clean(app.license)}`);
    io.out(`  stars:      ${clean(app.stars)}`);
    if (app.version) io.out(`  version:    ${clean(app.version)}`);
    if (platforms.length) io.out(`  platforms:  ${platforms.map(clean).join(', ')}`);
    io.out(`  claims:     ${claims.length} (details: --claims)`);
    if (values.claims) {
      for (const c of claims) {
        const only = Array.isArray(c.os) && c.os.length ? ` (${c.os.map(clean).join(', ')} only)` : '';
        io.out(`  - ${clean(c.feature)}: ${clean(c.state)}${only}`);
        if (c.quote) io.out(`    "${clean(c.quote)}"`);
        if (c.evidence) io.out(`    ${clean(c.evidence)}`);
      }
    }
  }
  return 0;
}

// `main` is set by Bun; the cast keeps tsc happy without Bun's types.
if ((import.meta as { main?: boolean }).main) {
  process.exitCode = await run(
    process.argv.slice(2),
    { out: (l) => console.log(l), err: (l) => console.error(l) },
    process.env
  );
}
