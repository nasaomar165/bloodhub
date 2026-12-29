import fs from 'node:fs';

const file = process.argv[2];
if (!file) throw new Error('Usage: tsx scripts/import-awesome.ts path/to/catalog.json');
const catalog = JSON.parse(fs.readFileSync(file, 'utf8'));

const CATEGORY: Record<string, string> = {
  'ai-agents': 'development', 'ui-mobile': 'productivity', 'browsers-web': 'server',
  'databases-data': 'data', 'graphics-media': 'productivity', 'games-physics': 'games',
  'systems-runtimes': 'system', 'cli-tui': 'terminal', libraries: 'development',
  'editors-packaging': 'development', 'benchmarks-verification': 'development',
};

const snapshotPath = 'registry/snapshots/github-snapshot.json';
const snapshot = fs.existsSync(snapshotPath)
  ? JSON.parse(fs.readFileSync(snapshotPath, 'utf8'))
  : {
      snapshot_at: `${catalog.updated_at}T00:00:00Z`,
      source: 'devswha/awesome-blood (CC0-1.0)',
      note: 'Stars, licenses and descriptions imported from awesome-blood. Run the sync to read releases from GitHub.',
      apps: {},
    };

const taken = new Map<string, string>();
const repos = new Set<string>();
for (const f of fs.readdirSync('registry/apps')) {
  const repo = /repository = "([^"]+)"/.exec(fs.readFileSync(`registry/apps/${f}`, 'utf8'))![1];
  taken.set(f.replace(/\.toml$/, ''), repo);
  repos.add(repo.toLowerCase());
}

const clean = (s: string) => s.toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^[^a-z0-9]+/, '');
const entries = catalog.repos.filter((r: any) => r.category !== 'awesome-registries' && !r.archived);
const counts = new Map<string, number>();
for (const r of entries) {
  const n = clean(r.slug.split('/')[1]);
  counts.set(n, (counts.get(n) ?? 0) + 1);
}

let added = 0;
for (const r of entries) {
  const repository = `https://github.com/${r.slug}`;
  if (repos.has(repository.toLowerCase())) continue;
  const [owner, repoName] = r.slug.split('/');
  const short = clean(repoName);
  const clash = counts.get(short)! > 1 || taken.has(short);
  const id = clash ? clean(`${owner}-${repoName}`) : short;
  const name = clash ? `${repoName} (${owner})` : repoName;
  const lines = [
    `name = ${JSON.stringify(name)}`,
    `repository = ${JSON.stringify(repository)}`,
    `category = "${CATEGORY[r.category] ?? 'development'}"`,
    ...(r.category === 'libraries' ? ['kind = "library"'] : []),
  ];
  fs.writeFileSync(`registry/apps/${id}.toml`, lines.join('\n') + '\n');
  taken.set(id, repository);
  snapshot.apps[id] ??= {
    description: String(r.description).slice(0, 280),
    license: r.license || 'Unknown',
    stars: r.stars,
    repo_created_at: null, blood_share: null, language: 'Blood', version: null, released_at: null,
    verified_build: null, provenance: null, new_project: null, large_repo: null, good_to_know: null,
    platforms: null, files: [], security_scan: null, distribution: null, source_url: repository,
  };
  added++;
}
fs.writeFileSync(snapshotPath, JSON.stringify(snapshot, null, 1) + '\n');
console.log(`Imported ${added} apps.`);
