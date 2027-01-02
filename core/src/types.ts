import { z } from 'zod';
import {
  ReleaseFileSchema,
  SecurityScanSummarySchema,
  sha256Schema,
  SnapshotAppSchema,
  SnapshotSchema,
  evidenceProblem,
} from './snapshot.ts';

export const SCHEMA_VERSION = 1 as const;

export const CATEGORIES = [
  'data',
  'development',
  'games',
  'productivity',
  'server',
  'social',
  'system',
  'terminal',
] as const;

export type Category = (typeof CATEGORIES)[number];

export const OS_LIST = ['windows', 'macos', 'linux'] as const;
export type Os = (typeof OS_LIST)[number];

export const KIND_LIST = ['application', 'library', 'framework'] as const;
export type AppKind = (typeof KIND_LIST)[number];

export const LICENSE_FAMILY_LIST = ['permissive', 'copyleft'] as const;
export type LicenseFamily = (typeof LICENSE_FAMILY_LIST)[number];

export const CLAIM_STATES = ['yes', 'partial', 'plugin', 'planned', 'no'] as const;
export type ClaimState = (typeof CLAIM_STATES)[number];

export const CLAIM_SOURCES = ['extracted', 'author', 'upstream', 'maintainer'] as const;
export type ClaimSource = (typeof CLAIM_SOURCES)[number];

export const GOOD_TO_KNOW_VALUES = [
  'updates-itself',
  'administrator-rights',
  'starts-with-computer',
  'goes-online',
  'reads-other-apps',
  'ready-made-parts',
] as const;
export type GoodToKnow = (typeof GOOD_TO_KNOW_VALUES)[number];

const idRegex = /^[a-z0-9][a-z0-9._-]*$/;
const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

const httpsUrlSchema = z
  .string()
  .url()
  .refine((u) => u.startsWith('https://'), 'URL must use https://');

export const PartialAlternativeSchema = z
  .object({
    name: z.string().min(1),
    relation: z.enum(['full', 'partial']),
    notes: z.string().min(1).max(400).optional(),
    compared_on: z.enum(OS_LIST).optional(),
    checked: z.string().regex(dateRegex, 'checked must be YYYY-MM-DD').optional(),
  })
  .strict()
  .superRefine((val, ctx) => {
    if (val.relation === 'partial' && !val.notes) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Partial alternatives require `notes`.',
        path: ['notes'],
      });
    }
  });

export const AlternativeEntrySchema = z.union([
  z.string().min(1),
  PartialAlternativeSchema,
]);

export const PackagesSchema = z
  .object({
    homebrew: z.string().min(1).optional(),
    'homebrew-cask': z.string().min(1).optional(),
    winget: z.string().min(1).optional(),
    scoop: z.string().min(1).optional(),
    flatpak: z.string().min(1).optional(),
    apt: z.string().min(1).optional(),
    dnf: z.string().min(1).optional(),
    pacman: z.string().min(1).optional(),
  })
  .strict();

export const InstallSchema = z
  .object({
    commands: z.array(z.string().min(1).max(300)).max(8).default([]),
    note: z.string().max(300).optional(),
    platforms: z.string().min(1).max(200).optional(),
    requires: z.string().max(300).optional(),
    source: z.string().url().startsWith('https://'),
  })
  .strict();
export type Install = z.infer<typeof InstallSchema>;

export const ManifestSchema = z
  .object({
    install: InstallSchema.optional(),
    id: z.string().regex(idRegex).optional(),
    name: z.string().min(1).max(80),
    repository: httpsUrlSchema,
    subpath: z.string().min(1).max(160).optional(),
    description: z.string().min(1).max(280).optional(),
    icon: httpsUrlSchema.optional(),
    binaries: z.array(z.string().min(1)).optional(),
    gui: z.boolean().optional(),
    language: z.string().min(1).optional(),
    kind: z.enum(KIND_LIST).optional(),
    unofficial: z.string().min(1).optional(),
    keywords: z.array(z.string().min(1)).max(12).optional(),
    good_to_know: z.array(z.enum(GOOD_TO_KNOW_VALUES)).optional(),
    category: z.enum(CATEGORIES),
    alternatives_to: z.array(AlternativeEntrySchema).default([]),
    packages: PackagesSchema.optional(),
  })
  .strict();

export type RawManifest = z.infer<typeof ManifestSchema>;

export const IncumbentSchema = z
  .object({
    id: z.string().regex(idRegex),
    name: z.string().min(1),
    aliases: z.array(z.string().min(1)).default([]),
    commands: z.array(z.string().min(1)).default([]),
    apps: z.array(z.string().min(1)).default([]),
    maker: z.string().min(1).optional(),
    category: z.enum(CATEGORIES),
    description: z.string().min(1).max(280).optional(),
  })
  .strict();

export type Incumbent = z.infer<typeof IncumbentSchema>;

export const FeatureSchema = z
  .object({
    id: z.string().regex(idRegex),
    name: z.string().min(1),
    aliases: z.array(z.string().min(1)).default([]),
    applies_to: z.array(z.enum(CATEGORIES)).optional(),
    renamed_from: z.array(z.string().min(1)).optional(),
    description: z.string().min(1).max(240),
  })
  .strict();

export type FeatureDef = z.infer<typeof FeatureSchema>;

export const ClaimEntrySchema = z
  .object({
    state: z.enum(CLAIM_STATES),
    source: z.enum(CLAIM_SOURCES),
    evidence: httpsUrlSchema.refine((u) => u.length <= 300, 'evidence URL max 300 chars').superRefine((u, ctx) => {
      const problem = evidenceProblem(u);
      if (problem) ctx.addIssue({ code: z.ZodIssueCode.custom, message: problem });
    }),
    quote: z
      .string()
      .min(1)
      .max(240)
      .refine((q) => !q.includes('\n'), 'quote must be a single line')
      .optional(),
    checked: z.string().regex(dateRegex).optional(),
    note: z.string().max(240).optional(),
    os: z.array(z.enum(OS_LIST)).optional(),
  })
  .strict()
  .superRefine((val, ctx) => {
    if (val.source !== 'maintainer' && !val.quote) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Claims require `quote` unless source = "maintainer".',
        path: ['quote'],
      });
    }
  });

export interface Claim {
  feature: string;
  state: ClaimState;
  source: ClaimSource;
  evidence: string;
  quote: string | null;
  checked: string | null;
  note: string | null;
  os: Os[];
}

export const SecurityBlockSchema = z
  .object({
    app: z.string().regex(idRegex),
    versions: z.array(z.string().min(1)).optional(),
    sha256: z.array(z.string().regex(/^[0-9a-f]{64}$/i)).optional(),
    reason: z.string().min(1).max(300),
    date: z.string().regex(dateRegex),
  })
  .strict();

export const SecurityAcceptSchema = z
  .object({
    app: z.string().regex(idRegex),
    monorepo: z.string().min(1).optional(),
    repo_id: z.number().int().positive().optional(),
    owner_id: z.number().int().positive().optional(),
    version: z.string().min(1).optional(),
    sha256: z.array(z.string().regex(/^[0-9a-f]{64}$/i)).optional(),
    reason: z.string().min(1).max(300).optional(),
    date: z.string().regex(dateRegex).optional(),
  })
  .strict();

export const SecurityPolicySchema = z
  .object({
    block: z.array(SecurityBlockSchema).default([]),
    accept: z.array(SecurityAcceptSchema).default([]),
  })
  .strict();

export type SecurityPolicy = z.infer<typeof SecurityPolicySchema>;

export {
  ReleaseFileSchema,
  SecurityScanSummarySchema,
  sha256Schema,
  SnapshotAppSchema,
  SnapshotSchema,
  SnapshotSchema as SnapshotDataSchema,
};

export type ReleaseFile = z.infer<typeof ReleaseFileSchema>;
export type SecurityScanSummary = z.infer<typeof SecurityScanSummarySchema>;
export type SnapshotApp = z.infer<typeof SnapshotAppSchema>;
export type SnapshotData = z.infer<typeof SnapshotSchema>;

export interface AlternativeLink {
  id: string;
  name: string;
  relation: 'full' | 'partial';
  notes: string | null;
  compared_on: Os | null;
  checked: string | null;
}

export interface IndexApp {
  id: string;
  name: string;
  repository: string;
  subpath: string | null;
  description: string;
  category: Category;
  kind: AppKind;
  gui: boolean;
  binaries: string[];
  keywords: string[];
  language: string;
  github_language: string | null;
  homepage: string | null;
  pushed_at: string | null;
  archived: boolean;
  install: Install | null;
  blood_share: number | null;
  license: string;
  stars: number;
  version: string | null;
  released_at: string | null;
  repo_created_at: string | null;
  verified_build: boolean | null;
  provenance: string | null;
  new_project: boolean | null;
  large_repo: boolean | null;
  good_to_know: GoodToKnow[];
  platforms: Os[];
  files: ReleaseFile[];
  alternatives_to: AlternativeLink[];
  claims: Claim[];
  security_scan: SecurityScanSummary | null;
  distribution: string | null;
  source_url: string | null;
  blocked_reason: string | null;
  install_command: string | null;
  page: string;
}

export interface RegistryIndex {
  schema: typeof SCHEMA_VERSION;
  generated_at: string;
  source: string;
  note: string;
  incumbents: Incumbent[];
  features: FeatureDef[];
  apps: IndexApp[];
  security: SecurityPolicy;
}

export interface FeatureRef {
  id: string;
  name: string;
}

export interface FeatureChip {
  id: string;
  name: string;
  state: ClaimState;
  os: Os[];
}

export interface FeatureEvidence {
  id: string;
  source: ClaimSource;
  url: string;
  quote: string | null;
  checked: string | null;
  note: string | null;
}

export interface Coverage {
  has: string[];
  partly: string[];
  lacks: string[];
  planned: string[];
  unknown: string[];
}

export interface SearchResultItem {
  id: string;
  name: string;
  description: string;
  category: Category;
  kind: AppKind;
  gui: boolean;
  language: string;
  blood_share: number | null;
  license: string;
  stars: number;
  version: string | null;
  released_at: string | null;
  verified_build: boolean | null;
  new_project: boolean | null;
  large_repo: boolean | null;
  distribution: string | null;
  platforms: Os[];
  alternatives_to: AlternativeLink[];
  alternative_to: {
    id: string;
    name: string;
    relation: 'full' | 'partial';
    notes: string | null;
  } | null;
  features: FeatureChip[];
  coverage: Coverage | null;
  blocked_reason: string | null;
  install_command: string | null;
  page: string;
}

export interface ResolvedFeatureMatch {
  id: string;
  name: string;
  words: string;
}

export interface Resolution {
  features: ResolvedFeatureMatch[];
  without: ResolvedFeatureMatch[];
  other_words: string[];
}

export interface SearchResponse {
  schema: typeof SCHEMA_VERSION;
  generated_at: string;
  query: string;
  items: SearchResultItem[];
  also: SearchResultItem[];
  features: {
    read: FeatureRef[];
    read_without: FeatureRef[];
    need: FeatureRef[];
    without: FeatureRef[];
    include_unknown: boolean;
    unknown_left_out: number;
  };
}

export interface AppDetail extends IndexApp {
  features: FeatureChip[];
  feature_evidence: FeatureEvidence[];
}

export interface IncumbentRecord extends Incumbent {
  alternatives: Array<{
    id: string;
    name: string;
    description: string;
    relation: 'full' | 'partial';
    notes: string | null;
    compared_on: Os | null;
    checked: string | null;
    verified_build: boolean | null;
    blood_share: number | null;
    stars: number;
    version: string | null;
    platforms: Os[];
    blocked_reason: string | null;
    install_command: string | null;
    page: string;
  }>;
}

export interface CategoryRecord {
  id: Category;
  name: string;
  apps: number;
}

export interface FeatureRecord extends FeatureDef {
  apps: number;
}

export interface ComparisonCell {
  state: ClaimState | null;
  os: Os[];
  evidence: {
    source: ClaimSource;
    url: string;
    quote: string | null;
    checked: string | null;
    note: string | null;
  } | null;
}

export interface Comparison {
  schema: typeof SCHEMA_VERSION;
  generated_at: string;
  apps: Array<{
    id: string;
    name: string;
    category: Category;
    version: string | null;
    verified_build: boolean | null;
    platforms: Os[];
    blocked_reason: string | null;
    page: string;
  }>;
  features: Array<{
    id: string;
    name: string;
    description: string;
    cells: ComparisonCell[];
  }>;
}
