import fs from 'node:fs';
import path from 'node:path';
import { parse as parseToml } from 'smol-toml';
import {
  Claim,
  ClaimEntrySchema,
  FeatureDef,
  FeatureSchema,
  Incumbent,
  IncumbentSchema,
  ManifestSchema,
  RawManifest,
  SecurityPolicy,
  SecurityPolicySchema,
  SnapshotData,
  SnapshotDataSchema,
} from './types.ts';

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'for', 'with', 'without', 'no', 'not', 'in', 'on', 'of', 'to', 'app', 'apps',
]);

const REPLACEMENT_WORDS = new Set([
  'alternative', 'alternatives', 'instead', 'replace', 'replacement', 'replaces',
]);

export function normalize(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ');
}

export function stemToken(token: string): string {
  const t = token.toLowerCase();
  if (t.length > 5 && t.endsWith('ing')) return t.slice(0, -3);
  if (t.length > 3 && t.endsWith('s') && !t.endsWith('ss')) return t.slice(0, -1);
  return t;
}

export interface LoadedRegistry {
  incumbents: Incumbent[];
  features: FeatureDef[];
  security: SecurityPolicy;
  manifests: Array<{ id: string; file: string; manifest: RawManifest }>;
  claimsByApp: Record<string, Claim[]>;
  snapshot: SnapshotData;
}

export function validateFeatureTaxonomy(features: FeatureDef[], incumbents: Incumbent[]): string[] {
  const errors: string[] = [];
  const incumbentTokens = new Set<string>();
  for (const inc of incumbents) {
    incumbentTokens.add(normalize(inc.id));
    incumbentTokens.add(normalize(inc.name));
    if (inc.maker) incumbentTokens.add(normalize(inc.maker));
    for (const a of inc.aliases) incumbentTokens.add(normalize(a));
  }

  const seenIds = new Set<string>();
  for (const f of features) {
    if (seenIds.has(f.id)) {
      errors.push(`Duplicate feature id: ${f.id}`);
    }
    seenIds.add(f.id);

    for (const candidate of [f.id, f.name, ...f.aliases]) {
      const norm = normalize(candidate);
      if (incumbentTokens.has(norm)) {
        errors.push(`Feature "${f.id}" term "${candidate}" collides with an incumbent name/alias/maker.`);
      }
      const words = norm.split(' ').filter(Boolean);
      if (words.length > 0 && words.every((w) => STOP_WORDS.has(w))) {
        errors.push(`Feature "${f.id}" term "${candidate}" consists only of stop words.`);
      }
      if (words.some((w) => REPLACEMENT_WORDS.has(w))) {
        errors.push(`Feature "${f.id}" term "${candidate}" contains a replacement keyword.`);
      }
    }
  }
  return errors;
}

export function parseAppManifestToml(tomlText: string, fileId: string): { id: string; manifest: RawManifest } {
  const parsed = parseToml(tomlText);
  const manifest = ManifestSchema.parse(parsed);
  const id = manifest.id ?? fileId;
  return { id, manifest };
}

export function parseClaimsToml(tomlText: string, appId: string, validFeatureIds: Set<string>): Claim[] {
  const parsed = parseToml(tomlText) as Record<string, unknown>;
  const claims: Claim[] = [];
  for (const [key, value] of Object.entries(parsed)) {
    if (key === 'sites') continue;
    if (!validFeatureIds.has(key)) {
      throw new Error(`Claim in ${appId}.toml references unknown feature "${key}".`);
    }
    const entry = ClaimEntrySchema.parse(value);
    claims.push({
      feature: key,
      state: entry.state,
      source: entry.source,
      evidence: entry.evidence,
      quote: entry.quote ?? null,
      checked: entry.checked ?? null,
      note: entry.note ?? null,
      os: entry.os ?? [],
    });
  }
  return claims;
}

export function loadRegistryFromDisk(registryDir: string): LoadedRegistry {
  const incumbentsRaw = parseToml(fs.readFileSync(path.join(registryDir, 'incumbents.toml'), 'utf8')) as {
    incumbent?: unknown[];
  };
  const incumbents = (incumbentsRaw.incumbent ?? []).map((entry) => IncumbentSchema.parse(entry));

  const featuresRaw = parseToml(fs.readFileSync(path.join(registryDir, 'features.toml'), 'utf8')) as {
    feature?: unknown[];
  };
  const features = (featuresRaw.feature ?? []).map((entry) => FeatureSchema.parse(entry));

  const featureErrors = validateFeatureTaxonomy(features, incumbents);
  if (featureErrors.length > 0) {
    throw new Error(`Invalid features.toml:\n${featureErrors.join('\n')}`);
  }

  const securityRaw = parseToml(fs.readFileSync(path.join(registryDir, 'security.toml'), 'utf8'));
  const security = SecurityPolicySchema.parse(securityRaw);

  const acceptedMonorepos = new Set<string>();
  for (const acc of security.accept) {
    if (acc.monorepo) {
      acceptedMonorepos.add(`${acc.app}@https://github.com/${acc.monorepo.toLowerCase()}`);
    }
  }

  const appsDir = path.join(registryDir, 'apps');
  const appFiles = fs
    .readdirSync(appsDir)
    .filter((f) => f.endsWith('.toml'))
    .sort();

  const manifests: Array<{ id: string; file: string; manifest: RawManifest }> = [];
  const seenNames = new Set<string>();
  const seenRepos = new Set<string>();
  const seenIds = new Set<string>();

  for (const file of appFiles) {
    const fileId = file.slice(0, -'.toml'.length);
    const content = fs.readFileSync(path.join(appsDir, file), 'utf8');
    const parsed = parseAppManifestToml(content, fileId);

    if (seenIds.has(parsed.id)) {
      throw new Error(`Duplicate app id "${parsed.id}" in ${file}`);
    }
    seenIds.add(parsed.id);

    const lowerName = parsed.manifest.name.toLowerCase();
    if (seenNames.has(lowerName)) {
      throw new Error(`Duplicate app name "${parsed.manifest.name}" in ${file}`);
    }
    seenNames.add(lowerName);

    const repoNorm = parsed.manifest.repository.toLowerCase().replace(/\/$/, '');
    const allowMonorepo =
      Boolean(parsed.manifest.subpath) && acceptedMonorepos.has(`${parsed.id}@${repoNorm}`);

    const repoKey = allowMonorepo ? `${repoNorm}#${parsed.manifest.subpath}` : repoNorm;
    if (seenRepos.has(repoKey)) {
      throw new Error(`Duplicate repository "${parsed.manifest.repository}" in ${file}`);
    }
    seenRepos.add(repoKey);

    manifests.push({ id: parsed.id, file, manifest: parsed.manifest });
  }

  const validFeatureIds = new Set(features.map((f) => f.id));
  const claimsByApp: Record<string, Claim[]> = {};
  const claimsDir = path.join(registryDir, 'claims');
  if (fs.existsSync(claimsDir)) {
    const claimFiles = fs
      .readdirSync(claimsDir)
      .filter((f) => f.endsWith('.toml'))
      .sort();
    for (const file of claimFiles) {
      const appId = file.slice(0, -'.toml'.length);
      if (!seenIds.has(appId)) {
        throw new Error(`Claims file "${file}" has no matching app manifest.`);
      }
      const content = fs.readFileSync(path.join(claimsDir, file), 'utf8');
      claimsByApp[appId] = parseClaimsToml(content, appId, validFeatureIds);
    }
  }

  const snapshotPath = path.join(registryDir, 'snapshots', 'github-snapshot.json');
  const snapshot = SnapshotDataSchema.parse(JSON.parse(fs.readFileSync(snapshotPath, 'utf8')));

  return {
    incumbents,
    features,
    security,
    manifests,
    claimsByApp,
    snapshot,
  };
}
