import fs from 'node:fs';
import path from 'node:path';
import { buildIndex } from './builder.ts';
import { loadRegistryFromDisk } from './loader.ts';
import { resolveFeatures } from './search.ts';

const cmd = process.argv[2] ?? 'build';
const registryDir = path.resolve(process.cwd(), 'registry');

if (cmd === 'validate') {
  const loaded = loadRegistryFromDisk(registryDir);
  buildIndex(loaded);
  console.log(
    `OK: validated ${loaded.manifests.length} apps, ${loaded.incumbents.length} incumbents, ${loaded.features.length} features.`
  );
} else if (cmd === 'build') {
  const loaded = loadRegistryFromDisk(registryDir);
  const index = buildIndex(loaded);
  const outDir = path.resolve(registryDir, 'dist');
  fs.mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, 'index.json');
  fs.writeFileSync(outFile, JSON.stringify(index, null, 2) + '\n', 'utf8');
  console.log(`Built ${outFile} (${index.apps.length} apps, schema=${index.schema})`);
} else if (cmd === 'resolve') {
  const text = process.argv.slice(3).join(' ');
  const loaded = loadRegistryFromDisk(registryDir);
  const index = buildIndex(loaded);
  console.log(JSON.stringify(resolveFeatures(index, text), null, 2));
} else {
  console.error(`Unknown command: ${cmd}. Use build | validate | resolve <text>.`);
  process.exit(1);
}
