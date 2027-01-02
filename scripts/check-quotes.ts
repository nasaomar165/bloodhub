import fs from 'node:fs';
import path from 'node:path';
import { parse as parseToml } from 'smol-toml';
import { evidenceProblem } from '../core/src/snapshot.ts';

interface ClaimEntry {
  evidence?: unknown;
  quote?: unknown;
}

interface ClaimCheck {
  file: string;
  appId: string;
  feature: string;
  evidence: string;
  quote: string;
}

interface ParsedEvidence {
  rawUrl: string;
  startLine: number;
  endLine: number;
}

interface Failure {
  appId: string;
  feature: string;
  evidence: string;
  reason: string;
}

const CONCURRENCY = 8;
const FETCH_TIMEOUT_MS = 15_000;

function parseEvidenceUrl(evidence: string): ParsedEvidence | null {
  let url: URL;
  try {
    url = new URL(evidence);
  } catch {
    return null;
  }

  const lineMatch = /^#L(\d+)(?:-L(\d+))?$/.exec(url.hash);
  if (!lineMatch) return null;

  const startLine = Number.parseInt(lineMatch[1], 10);
  const endLine = lineMatch[2] ? Number.parseInt(lineMatch[2], 10) : startLine;
  if (!Number.isInteger(startLine) || startLine < 1 || endLine < startLine) {
    return null;
  }

  if (url.hostname === 'github.com') {
    const parts = url.pathname.split('/').filter(Boolean);
    // /<owner>/<repo>/blob/<ref>/<path...>
    if (parts.length < 5 || parts[2] !== 'blob') return null;
    const [owner, repo, , ref, ...fileParts] = parts;
    return {
      rawUrl: `https://raw.githubusercontent.com/${owner}/${repo}/${ref}/${fileParts.join('/')}`,
      startLine,
      endLine,
    };
  }

  if (url.hostname === 'raw.githubusercontent.com') {
    url.hash = '';
    return {
      rawUrl: url.toString(),
      startLine,
      endLine,
    };
  }

  return null;
}

function createRawFetcher() {
  const cache = new Map<string, Promise<string[]>>();

  return (rawUrl: string): Promise<string[]> => {
    const existing = cache.get(rawUrl);
    if (existing) return existing;

    const promise = (async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
      try {
        const res = await fetch(rawUrl, {
          signal: controller.signal,
          headers: { 'User-Agent': 'BloodHub-Quote-Checker' },
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status} ${res.statusText}`.trim());
        }
        const text = await res.text();
        return text.replace(/\r\n/g, '\n').split('\n');
      } catch (err) {
        if ((err as Error).name === 'AbortError') {
          throw new Error(`Fetch timed out after ${FETCH_TIMEOUT_MS}ms`);
        }
        throw err instanceof Error ? err : new Error(String(err));
      } finally {
        clearTimeout(timer);
      }
    })();

    cache.set(rawUrl, promise);
    return promise;
  };
}

async function runPool<T>(items: T[], concurrency: number, worker: (item: T) => Promise<void>) {
  let index = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (index < items.length) {
      const current = index++;
      await worker(items[current]);
    }
  });
  await Promise.all(runners);
}

async function main() {
  const claimsDir = path.resolve(process.cwd(), 'registry', 'claims');
  if (!fs.existsSync(claimsDir)) {
    console.error(`Claims directory not found: ${claimsDir}`);
    process.exit(1);
  }

  const files = fs
    .readdirSync(claimsDir)
    .filter((f) => f.endsWith('.toml'))
    .sort();

  const checks: ClaimCheck[] = [];
  const failures: Failure[] = [];

  for (const file of files) {
    const appId = file.slice(0, -'.toml'.length);
    const fullPath = path.join(claimsDir, file);
    let parsed: Record<string, unknown>;
    try {
      const raw = fs.readFileSync(fullPath, 'utf8');
      parsed = parseToml(raw) as Record<string, unknown>;
    } catch (err) {
      failures.push({
        appId,
        feature: '*',
        evidence: file,
        reason: `TOML parse error: ${(err as Error).message}`,
      });
      continue;
    }

    for (const [feature, value] of Object.entries(parsed)) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) {
        failures.push({
          appId,
          feature,
          evidence: file,
          reason: 'Claim entry is not a TOML table/object',
        });
        continue;
      }
      const entry = value as ClaimEntry;
      const evidence = typeof entry.evidence === 'string' ? entry.evidence.trim() : '';
      const quote = typeof entry.quote === 'string' ? entry.quote : '';

      if (!evidence) {
        failures.push({ appId, feature, evidence: '(missing)', reason: 'Missing evidence URL' });
        continue;
      }
      if (!quote) {
        failures.push({ appId, feature, evidence, reason: 'Missing quote' });
        continue;
      }

      checks.push({ file, appId, feature, evidence, quote });
    }
  }

  const fetchLines = createRawFetcher();
  let passed = 0;

  await runPool(checks, CONCURRENCY, async (claim) => {
    const problem = evidenceProblem(claim.evidence);
    if (problem) {
      failures.push({ appId: claim.appId, feature: claim.feature, evidence: claim.evidence, reason: problem });
      return;
    }

    const parsedUrl = parseEvidenceUrl(claim.evidence);
    if (!parsedUrl) {
      failures.push({
        appId: claim.appId,
        feature: claim.feature,
        evidence: claim.evidence,
        reason: 'Evidence URL must be a GitHub blob URL with a #L line anchor',
      });
      return;
    }

    let lines: string[];
    try {
      lines = await fetchLines(parsedUrl.rawUrl);
    } catch (err) {
      failures.push({
        appId: claim.appId,
        feature: claim.feature,
        evidence: claim.evidence,
        reason: `Fetch failed (${parsedUrl.rawUrl}): ${(err as Error).message}`,
      });
      return;
    }

    if (parsedUrl.startLine > lines.length || parsedUrl.endLine > lines.length) {
      failures.push({
        appId: claim.appId,
        feature: claim.feature,
        evidence: claim.evidence,
        reason: `Line #L${parsedUrl.startLine} out of range (file has ${lines.length} lines)`,
      });
      return;
    }

    const slice = lines.slice(parsedUrl.startLine - 1, parsedUrl.endLine).join('\n');
    if (slice.includes(claim.quote)) {
      passed += 1;
      return;
    }

    const otherLine = lines.findIndex((line) => line.includes(claim.quote));
    const hint = otherLine >= 0 ? ` (found on line #L${otherLine + 1})` : '';
    failures.push({
      appId: claim.appId,
      feature: claim.feature,
      evidence: claim.evidence,
      reason: `Quote not found on line #L${parsedUrl.startLine}${hint}\n  expected: ${JSON.stringify(claim.quote)}\n  actual:   ${JSON.stringify(slice)}`,
    });
  });

  if (failures.length > 0) {
    console.error(`\nQuote check failures (${failures.length}):`);
    for (const f of failures) {
      console.error(`FAIL ${f.appId} / ${f.feature}\n  url: ${f.evidence}\n  ${f.reason}`);
    }
  }

  console.log(
    `\nChecked ${checks.length} claims across ${files.length} files: ${passed} passed, ${failures.length} failed.`
  );

  if (failures.length > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Unexpected error in check-quotes:', err);
  process.exit(1);
});
