import { normalize, stemToken } from './loader.ts';
import {
  AppDetail,
  AppKind,
  Category,
  CategoryRecord,
  Claim,
  Comparison,
  Coverage,
  FeatureChip,
  FeatureDef,
  FeatureEvidence,
  FeatureRecord,
  FeatureRef,
  IncumbentRecord,
  IndexApp,
  LicenseFamily,
  Os,
  RegistryIndex,
  Resolution,
  ResolvedFeatureMatch,
  SCHEMA_VERSION,
  SearchResponse,
  SearchResultItem,
} from './types.ts';

const SKIP_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'with', 'for', 'of', 'to', 'in', 'on', 'that', 'is', 'like', 'app', 'apps',
]);

const NEGATION_WORDS = new Set(['without', 'no', 'exclude', 'excluding']);

export const CATEGORY_LABELS: Record<Category, string> = {
  data: 'Data',
  development: 'Development',
  games: 'Games',
  productivity: 'Productivity',
  server: 'Server',
  social: 'Social',
  system: 'System',
  terminal: 'Terminal',
};

export function licenseFamilyOf(license: string): LicenseFamily | null {
  const lower = license.toLowerCase();
  if (/(gpl|agpl|lgpl|mpl|epl|cc-by-sa)/.test(lower)) return 'copyleft';
  if (/(mit|apache|bsd|isc|unlicense|zlib|mpl-2\.0|0bsd)/.test(lower)) return 'permissive';
  return null;
}

function tokenize(text: string): string[] {
  return normalize(text)
    .replace(/[^a-z0-9.+ ]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

function matchesPhrase(tokens: string[], start: number, phraseTokens: string[]): boolean {
  if (start + phraseTokens.length > tokens.length) return false;
  for (let i = 0; i < phraseTokens.length; i += 1) {
    if (stemToken(tokens[start + i]) !== stemToken(phraseTokens[i])) return false;
  }
  return true;
}

export function resolveFeatures(index: RegistryIndex, text: string): Resolution {
  const rawTokens = tokenize(text);
  const candidates: Array<{ feature: FeatureDef; phrase: string; tokens: string[] }> = [];
  for (const feature of index.features) {
    for (const phrase of [feature.id, feature.name, ...feature.aliases]) {
      const tokens = tokenize(phrase);
      if (tokens.length > 0) {
        candidates.push({ feature, phrase, tokens });
      }
    }
  }
  candidates.sort((a, b) => b.tokens.length - a.tokens.length || b.phrase.length - a.phrase.length);

  const features: ResolvedFeatureMatch[] = [];
  const without: ResolvedFeatureMatch[] = [];
  const other_words: string[] = [];
  const seenPos = new Set<string>();
  const seenNeg = new Set<string>();

  let i = 0;
  let negated = false;

  while (i < rawTokens.length) {
    const tok = rawTokens[i];
    if (NEGATION_WORDS.has(tok)) {
      negated = true;
      i += 1;
      continue;
    }
    if (tok === 'and' || tok === 'with') {
      if (tok === 'with') negated = false;
      i += 1;
      continue;
    }

    let matched: { feature: FeatureDef; phrase: string; tokens: string[] } | null = null;
    for (const cand of candidates) {
      if (matchesPhrase(rawTokens, i, cand.tokens)) {
        matched = cand;
        break;
      }
    }

    if (matched) {
      const entry: ResolvedFeatureMatch = {
        id: matched.feature.id,
        name: matched.feature.name,
        words: rawTokens.slice(i, i + matched.tokens.length).join(' '),
      };
      if (negated) {
        if (!seenNeg.has(entry.id)) {
          without.push(entry);
          seenNeg.add(entry.id);
        }
      } else if (!seenPos.has(entry.id)) {
        features.push(entry);
        seenPos.add(entry.id);
      }
      i += matched.tokens.length;
      continue;
    }

    if (!SKIP_WORDS.has(tok)) {
      other_words.push(tok);
    }
    negated = false;
    i += 1;
  }

  return { features, without, other_words };
}

export function resolveFeatureIds(index: RegistryIndex, rawTerms: string[]): string[] {
  const ids: string[] = [];
  const seen = new Set<string>();
  for (const raw of rawTerms) {
    const norm = normalize(raw);
    if (!norm) continue;
    let found = index.features.find((f) => {
      if (normalize(f.id) === norm || normalize(f.name) === norm) return true;
      if (f.renamed_from?.some((r) => normalize(r) === norm)) return true;
      return f.aliases.some((a) => {
        const an = normalize(a);
        return an === norm || stemToken(an) === stemToken(norm);
      });
    });
    if (!found) {
      const suggestion = index.features.find(
        (f) =>
          f.id.includes(norm.slice(0, 3)) ||
          normalize(f.name).includes(norm.slice(0, 3)) ||
          norm.startsWith(f.id.slice(0, 3))
      );
      const hint = suggestion ? ` Did you mean \`${suggestion.id}\`?` : '';
      throw new Error(`unknown feature \`${raw}\`.${hint}`);
    }
    if (!seen.has(found.id)) {
      seen.add(found.id);
      ids.push(found.id);
    }
  }
  return ids;
}

function claimForOs(app: IndexApp, featureId: string, os?: Os): Claim | null {
  const claim = app.claims.find((c) => c.feature === featureId);
  if (!claim) return null;
  if (os && claim.os.length > 0 && !claim.os.includes(os)) return null;
  return claim;
}

function computeCoverage(app: IndexApp, askedIds: string[], os?: Os): Coverage | null {
  if (askedIds.length === 0) return null;
  const cov: Coverage = { has: [], partly: [], lacks: [], planned: [], unknown: [] };
  for (const fid of askedIds) {
    const claim = claimForOs(app, fid, os);
    if (!claim) cov.unknown.push(fid);
    else if (claim.state === 'yes') cov.has.push(fid);
    else if (claim.state === 'partial' || claim.state === 'plugin') cov.partly.push(fid);
    else if (claim.state === 'planned') cov.planned.push(fid);
    else cov.lacks.push(fid);
  }
  return cov;
}

function featureChips(index: RegistryIndex, app: IndexApp, os?: Os): FeatureChip[] {
  const fMap = new Map(index.features.map((f) => [f.id, f]));
  return app.claims
    .filter((c) => !os || c.os.length === 0 || c.os.includes(os))
    .map((c) => ({
      id: c.feature,
      name: fMap.get(c.feature)?.name ?? c.feature,
      state: c.state,
      os: c.os,
    }));
}

function toSearchResult(
  index: RegistryIndex,
  app: IndexApp,
  alternativeTo: SearchResultItem['alternative_to'],
  coverage: Coverage | null,
  os?: Os
): SearchResultItem {
  return {
    id: app.id,
    name: app.name,
    description: app.description,
    category: app.category,
    kind: app.kind,
    gui: app.gui,
    language: app.language,
    blood_share: app.blood_share,
    license: app.license,
    stars: app.stars,
    version: app.version,
    released_at: app.released_at,
    verified_build: app.verified_build,
    new_project: app.new_project,
    large_repo: app.large_repo,
    distribution: app.distribution,
    platforms: app.platforms,
    alternatives_to: app.alternatives_to,
    alternative_to: alternativeTo,
    features: featureChips(index, app, os),
    coverage,
    blocked_reason: app.blocked_reason,
    install_command: app.install_command,
    page: app.page,
  };
}

export interface SearchFilter {
  os?: Os;
  os_only?: boolean;
  gui?: boolean;
  kind?: AppKind;
  license?: LicenseFamily;
}

export interface SearchParams {
  query: string;
  os?: Os;
  category?: string;
  filter: SearchFilter;
  need: string[];
  without: string[];
  include_unknown: boolean;
  limit: number;
  sort?: 'suggested' | 'stars' | 'name' | 'updated';
}

export function searchApps(index: RegistryIndex, params: SearchParams): SearchResponse {
  const needIds = resolveFeatureIds(index, params.need);
  const withoutIds = resolveFeatureIds(index, params.without);
  const resolved = params.query.trim() ? resolveFeatures(index, params.query) : { features: [], without: [], other_words: [] };
  const readIds = resolved.features.map((f) => f.id);
  const readWithoutIds = resolved.without.map((f) => f.id);

  const askedIds = Array.from(new Set([...needIds, ...readIds, ...withoutIds, ...readWithoutIds]));
  const queryNorm = normalize(params.query);
  const queryWords = resolved.other_words.filter((w) => !['with', 'without', 'no'].includes(w));

  const categoryNorm = params.category ? normalize(params.category) : null;

  // Match incumbent if user typed a program name
  const matchedIncumbent = queryNorm
    ? index.incumbents.find((inc) => {
        if (normalize(inc.id) === queryNorm || normalize(inc.name) === queryNorm) return true;
        if (inc.maker && normalize(inc.maker) === queryNorm) return true;
        return inc.aliases.some((a) => normalize(a) === queryNorm) || inc.commands.some((c) => normalize(c) === queryNorm);
      })
    : undefined;

  let unknownLeftOut = 0;

  interface Ranked {
    app: IndexApp;
    score: number;
    alt: SearchResultItem['alternative_to'];
    coverage: Coverage | null;
  }

  const ranked: Ranked[] = [];
  const featureById = new Map(index.features.map((f) => [f.id, f]));

  for (const app of index.apps) {
    if (categoryNorm && normalize(app.category) !== categoryNorm) continue;
    if (params.filter.os_only && params.os && !app.platforms.includes(params.os)) continue;
    if (params.filter.gui !== undefined && app.gui !== params.filter.gui) continue;
    if (params.filter.kind && app.kind !== params.filter.kind) continue;
    if (params.filter.license && licenseFamilyOf(app.license) !== params.filter.license) continue;

    // Strict without exclusion
    const violatesWithout = withoutIds.some((fid) => {
      const claim = claimForOs(app, fid, params.os);
      return claim && (claim.state === 'yes' || claim.state === 'partial' || claim.state === 'plugin');
    });
    if (violatesWithout) continue;

    // Strict need exclusion
    const unknownNeedIds: string[] = [];
    let lacksNeed = false;
    let partialNeedCount = 0;
    for (const fid of needIds) {
      const claim = claimForOs(app, fid, params.os);
      if (!claim) {
        unknownNeedIds.push(fid);
      } else if (claim.state === 'no' || claim.state === 'planned') {
        lacksNeed = true;
      } else if (claim.state === 'partial' || claim.state === 'plugin') {
        partialNeedCount += 1;
      }
    }
    if (lacksNeed) continue;
    const hasUnknownNeed = unknownNeedIds.length > 0;
    if (hasUnknownNeed) {
      const appliesToApp = unknownNeedIds.every((fid) => {
        const applies = featureById.get(fid)?.applies_to;
        return !applies || applies.length === 0 || applies.includes(app.category);
      });
      if (!appliesToApp) continue;
      if (!params.include_unknown) {
        unknownLeftOut += 1;
        continue;
      }
    }

    let score = 0;
    let matchedAlt: SearchResultItem['alternative_to'] = null;

    // Direct incumbent match
    if (matchedIncumbent) {
      const alt = app.alternatives_to.find((a) => a.id === matchedIncumbent.id);
      if (alt) {
        score += alt.relation === 'full' ? 200 : 140;
        matchedAlt = { id: alt.id, name: alt.name, relation: alt.relation, notes: alt.notes };
      }
    }

    // Helper: match whole word for short terms (<=2 chars), substring otherwise
    const matchesTerm = (haystack: string, term: string): boolean => {
      if (!haystack || !term) return false;
      if (term.length <= 2) {
        const words = tokenize(haystack);
        return words.includes(term);
      }
      return haystack.includes(term);
    };

    let hasTextMatch = false;

    // Text matching
    if (queryNorm) {
      const idNorm = normalize(app.id);
      const nameNorm = normalize(app.name);
      const descNorm = normalize(app.description);
      const kwNorms = app.keywords.map(normalize);
      const altNorms = app.alternatives_to.map((a) => ({ alt: a, norm: normalize(a.name), id: normalize(a.id) }));

      if (idNorm === queryNorm || nameNorm === queryNorm) {
        score += 220;
        hasTextMatch = true;
      } else if (queryNorm.length >= 3 && (idNorm.includes(queryNorm) || nameNorm.includes(queryNorm))) {
        score += 110;
        hasTextMatch = true;
      }

      for (const word of queryWords) {
        if (matchesTerm(idNorm, word) || matchesTerm(nameNorm, word)) {
          score += 45;
          hasTextMatch = true;
        }
        if (normalize(app.category) === word) {
          score += 30;
          hasTextMatch = true;
        }
        if (kwNorms.some((k) => k === word || matchesTerm(k, word))) {
          score += 28;
          hasTextMatch = true;
        }
        if (word.length >= 3 && descNorm.includes(word)) {
          score += 16;
          hasTextMatch = true;
        }
        for (const a of altNorms) {
          if (a.id === word || matchesTerm(a.norm, word)) {
            score += a.alt.relation === 'full' ? 75 : 50;
            hasTextMatch = true;
            if (!matchedAlt) {
              matchedAlt = {
                id: a.alt.id,
                name: a.alt.name,
                relation: a.alt.relation,
                notes: a.alt.notes,
              };
            }
          }
        }
      }
    } else {
      score += 50;
    }

    // Soft ranking for query-read features & need completeness
    let hasPositiveReadFeature = false;
    for (const fid of needIds) {
      const claim = claimForOs(app, fid, params.os);
      if (claim?.state === 'yes') score += 60;
      else if (claim?.state === 'partial' || claim?.state === 'plugin') score += 30;
    }
    score -= partialNeedCount * 8;
    if (hasUnknownNeed) score -= 50;

    for (const fid of readIds) {
      const claim = claimForOs(app, fid, params.os);
      if (claim?.state === 'yes') {
        score += 40;
        hasPositiveReadFeature = true;
      } else if (claim?.state === 'partial' || claim?.state === 'plugin') {
        score += 20;
        hasPositiveReadFeature = true;
      } else if (claim?.state === 'no') {
        score -= 35;
      }
    }
    for (const fid of readWithoutIds) {
      const claim = claimForOs(app, fid, params.os);
      if (claim?.state === 'yes') score -= 45;
      else if (claim?.state === 'partial' || claim?.state === 'plugin') score -= 20;
      else if (claim?.state === 'no') score += 15;
    }

    // Keep only matching apps for non-empty queries (unless matched via incumbent, text, positive read feature, or explicit need filter)
    const onlyNegatedRead =
      queryNorm !== '' &&
      !matchedAlt &&
      readIds.length === 0 &&
      queryWords.length === 0 &&
      readWithoutIds.length > 0;
    if (
      queryNorm &&
      needIds.length === 0 &&
      !matchedAlt &&
      !hasTextMatch &&
      !hasPositiveReadFeature &&
      !onlyNegatedRead
    ) {
      continue;
    }

    // OS preference boost
    if (params.os && !params.filter.os_only && app.platforms.includes(params.os)) {
      score += 12;
    }
    if (app.verified_build === true) score += 6;
    if (app.blocked_reason) score -= 500;

    const coverage = computeCoverage(app, askedIds, params.os);
    ranked.push({ app, score, alt: matchedAlt, coverage });
  }

  const sortMode = params.sort ?? 'suggested';
  ranked.sort((a, b) => {
    const aBlocked = Boolean(a.app.blocked_reason);
    const bBlocked = Boolean(b.app.blocked_reason);
    if (aBlocked !== bBlocked) return aBlocked ? 1 : -1;
    if (sortMode === 'stars') return b.app.stars - a.app.stars || (b.app.blood_share ?? -1) - (a.app.blood_share ?? -1);
    if (sortMode === 'name') return a.app.name.localeCompare(b.app.name);
    if (sortMode === 'updated') return (b.app.released_at ?? '').localeCompare(a.app.released_at ?? '');
    return b.score - a.score || b.app.stars - a.app.stars || a.app.id.localeCompare(b.app.id);
  });

  const fMap = new Map(index.features.map((f) => [f.id, f.name]));
  const toRef = (id: string): FeatureRef => ({ id, name: fMap.get(id) ?? id });

  const items = ranked
    .slice(0, params.limit)
    .map((r) => toSearchResult(index, r.app, r.alt, r.coverage, params.os));

  return {
    schema: SCHEMA_VERSION,
    generated_at: index.generated_at,
    query: params.query,
    items,
    also: [],
    features: {
      read: readIds.map(toRef),
      read_without: readWithoutIds.map(toRef),
      need: needIds.map(toRef),
      without: withoutIds.map(toRef),
      include_unknown: params.include_unknown,
      unknown_left_out: unknownLeftOut,
    },
  };
}

export function getAppDetail(index: RegistryIndex, id: string): AppDetail | null {
  const app = index.apps.find((a) => a.id === id);
  if (!app) return null;
  const feature_evidence: FeatureEvidence[] = app.claims.map((c) => ({
    id: c.feature,
    source: c.source,
    url: c.evidence,
    quote: c.quote,
    checked: c.checked,
    note: c.note,
  }));
  return {
    ...app,
    features: featureChips(index, app),
    feature_evidence,
  };
}

export function findAlternatives(index: RegistryIndex, program: string): IncumbentRecord | null {
  const norm = normalize(program);
  const inc = index.incumbents.find((entry) => {
    if (normalize(entry.id) === norm || normalize(entry.name) === norm) return true;
    if (entry.maker && normalize(entry.maker) === norm) return true;
    return (
      entry.aliases.some((a) => normalize(a) === norm) ||
      entry.commands.some((c) => normalize(c) === norm)
    );
  });
  if (!inc) return null;

  const alternatives = index.apps
    .map((app) => {
      const link = app.alternatives_to.find((a) => a.id === inc.id);
      if (!link) return null;
      return {
        id: app.id,
        name: app.name,
        description: app.description,
        relation: link.relation,
        notes: link.notes,
        compared_on: link.compared_on,
        checked: link.checked,
        verified_build: app.verified_build,
        blood_share: app.blood_share,
        stars: app.stars,
        version: app.version,
        platforms: app.platforms,
        blocked_reason: app.blocked_reason,
        install_command: app.install_command,
        page: app.page,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => {
      const aBlocked = Boolean(a.blocked_reason);
      const bBlocked = Boolean(b.blocked_reason);
      if (aBlocked !== bBlocked) return aBlocked ? 1 : -1;
      if (a.relation !== b.relation) return a.relation === 'full' ? -1 : 1;
      return b.stars - a.stars || a.id.localeCompare(b.id);
    });

  return {
    ...inc,
    alternatives,
  };
}

export function listCategories(index: RegistryIndex): { schema: number; generated_at: string; items: CategoryRecord[] } {
  const counts = new Map<Category, number>();
  for (const app of index.apps) {
    counts.set(app.category, (counts.get(app.category) ?? 0) + 1);
  }
  const items: CategoryRecord[] = Array.from(counts.entries())
    .map(([id, apps]) => ({ id, name: CATEGORY_LABELS[id], apps }))
    .sort((a, b) => b.apps - a.apps || a.id.localeCompare(b.id));
  return { schema: SCHEMA_VERSION, generated_at: index.generated_at, items };
}

export function listFeatures(
  index: RegistryIndex,
  category?: string | null
): { schema: number; generated_at: string; items: FeatureRecord[] } {
  const catNorm = category ? normalize(category) : null;
  const items: FeatureRecord[] = index.features
    .filter((f) => !catNorm || !f.applies_to || f.applies_to.some((c) => c === catNorm))
    .map((f) => {
      const apps = index.apps.filter((app) =>
        app.claims.some((c) => c.feature === f.id && (c.state === 'yes' || c.state === 'partial' || c.state === 'plugin'))
      ).length;
      return { ...f, apps };
    });
  return { schema: SCHEMA_VERSION, generated_at: index.generated_at, items };
}

export function compareApps(
  index: RegistryIndex,
  appIds: string[],
  rawFeatures: string[] = []
): Comparison {
  const apps = appIds.map((id) => {
    const app = index.apps.find((a) => a.id === id);
    if (!app) {
      const err = new Error(`No application with id "${id}".`);
      (err as Error & { missingId?: string }).missingId = id;
      throw err;
    }
    return app;
  });

  const featureIds =
    rawFeatures.length > 0
      ? resolveFeatureIds(index, rawFeatures)
      : Array.from(new Set(apps.flatMap((a) => a.claims.map((c) => c.feature))));

  const features = featureIds
    .map((fid) => index.features.find((f) => f.id === fid))
    .filter((f): f is FeatureDef => Boolean(f))
    .map((f) => ({
      id: f.id,
      name: f.name,
      description: f.description,
      cells: apps.map((app) => {
        const claim = app.claims.find((c) => c.feature === f.id);
        if (!claim) {
          return { state: null, os: [], evidence: null };
        }
        return {
          state: claim.state,
          os: claim.os,
          evidence: {
            source: claim.source,
            url: claim.evidence,
            quote: claim.quote,
            checked: claim.checked,
            note: claim.note,
          },
        };
      }),
    }));

  return {
    schema: SCHEMA_VERSION,
    generated_at: index.generated_at,
    apps: apps.map((a) => ({
      id: a.id,
      name: a.name,
      category: a.category,
      version: a.version,
      verified_build: a.verified_build,
      platforms: a.platforms,
      blocked_reason: a.blocked_reason,
      page: a.page,
    })),
    features,
  };
}
