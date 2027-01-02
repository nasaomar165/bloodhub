// Collects every app's README and latest release notes into review files under readmes/.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { parse } from 'smol-toml';

const token = process.env.GITHUB_TOKEN;
const LIMIT = 150_000; // characters per part, small enough to upload for review

async function gh(path: string, accept: string): Promise<string | null> {
  const res = await fetch(`https://api.github.com/${path}`, {
    headers: { Accept: accept, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

mkdirSync('readmes', { recursive: true });
let part = 1;
let buffer = '';
const failed: string[] = [];
const flush = () => {
  if (buffer) writeFileSync(`readmes/part-${String(part++).padStart(2, '0')}.md`, buffer);
  buffer = '';
};

for (const file of readdirSync('registry/apps').filter((f) => f.endsWith('.toml')).sort()) {
  const id = file.slice(0, -5);
  const app = parse(readFileSync(`registry/apps/${file}`, 'utf8')) as { repository: string; subpath?: string };
  const repo = new URL(app.repository).pathname.replace(/^\/|\/$|\.git$/g, '');
  const dir = app.subpath ? `/${app.subpath.replace(/^\/+|\/+$/g, '')}` : '';
  try {
    const readme = await gh(`repos/${repo}/readme${dir}`, 'application/vnd.github.raw+json');
    const latest = await gh(`repos/${repo}/releases/latest`, 'application/vnd.github+json');
    const release = latest ? JSON.parse(latest) : null;
    const assets = (release?.assets ?? []).map((a: { name: string }) => a.name).join(', ');
    const entry = [
      `\n\n===== APP: ${id} | ${app.repository}${dir} =====`,
      release ? `RELEASE ${release.tag_name} | assets: ${assets || 'none'}\n${release.body ?? ''}` : 'RELEASE: none',
      `----- README -----\n${readme ?? '(no README)'}`,
    ].join('\n');
    if (buffer.length + entry.length > LIMIT) flush();
    buffer += entry;
    console.log(`ok ${id}`);
  } catch (error) {
    failed.push(`${id}: ${(error as Error).message}`);
  }
}
flush();
console.log(`Wrote ${part - 1} files to readmes/. Failed: ${failed.length}`);
failed.forEach((f) => console.log(f));
