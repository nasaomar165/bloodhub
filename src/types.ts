export type Os = 'windows' | 'macos' | 'linux';
export type Category =
  | 'data'
  | 'development'
  | 'games'
  | 'productivity'
  | 'server'
  | 'social'
  | 'system'
  | 'terminal';
export type ClaimState = 'yes' | 'partial' | 'plugin' | 'planned' | 'no';
export type ClaimSource = 'extracted' | 'author' | 'upstream' | 'maintainer';

export interface AlternativeLink {
  id: string;
  name: string;
  relation: 'full' | 'partial';
  notes: string | null;
  compared_on: Os | null;
  checked: string | null;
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

export interface ReleaseFile {
  os: Os;
  arch: string;
  variant?: string | null;
  name: string;
  url: string;
  sha256: string;
  size_bytes: number | null;
}

export interface SecurityScanSummary {
  outcome: 'pass' | 'human' | 'fail';
  files_scanned: number;
  summary: string;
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
  kind: 'application' | 'library' | 'framework';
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

export interface SearchResponse {
  schema: number;
  generated_at: string;
  query: string;
  items: SearchResultItem[];
  also: SearchResultItem[];
  features: {
    read: Array<{ id: string; name: string }>;
    read_without: Array<{ id: string; name: string }>;
    need: Array<{ id: string; name: string }>;
    without: Array<{ id: string; name: string }>;
    include_unknown: boolean;
    unknown_left_out: number;
  };
}

export interface AppDetail {
  id: string;
  name: string;
  repository: string;
  subpath: string | null;
  description: string;
  category: Category;
  kind: 'application' | 'library' | 'framework';
  gui: boolean;
  binaries: string[];
  keywords: string[];
  language: string;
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
  good_to_know: string[];
  github_language?: string | null;
  homepage?: string | null;
  pushed_at?: string | null;
  archived?: boolean;
  install?: { commands: string[]; note?: string; platforms?: string; requires?: string; source: string } | null;
  platforms: Os[];
  files: ReleaseFile[];
  alternatives_to: AlternativeLink[];
  security_scan: SecurityScanSummary | null;
  distribution: string | null;
  source_url: string | null;
  blocked_reason: string | null;
  install_command: string | null;
  page: string;
  features: FeatureChip[];
  feature_evidence: FeatureEvidence[];
}

export interface IncumbentRecord {
  id: string;
  name: string;
  aliases: string[];
  commands: string[];
  apps: string[];
  maker?: string;
  category: Category;
  description?: string;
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

export interface FeatureRecord {
  id: string;
  name: string;
  aliases: string[];
  applies_to?: Category[];
  description: string;
  apps: number;
}

export interface CategoryRecord {
  id: Category;
  name: string;
  apps: number;
}

export interface Resolution {
  features: Array<{ id: string; name: string; words: string }>;
  without: Array<{ id: string; name: string; words: string }>;
  other_words: string[];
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
  schema: number;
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

export interface IndexClaim {
  feature: string;
  state: ClaimState;
  os: Os[];
}

export interface IndexAppSummary extends SearchResultItem {
  claims?: IndexClaim[];
  keywords?: string[];
  binaries?: string[];
}

export interface RegistryIndexSummary {
  schema: number;
  generated_at: string;
  source: string;
  note: string;
  incumbents: Array<{
    id: string;
    name: string;
    aliases: string[];
    commands: string[];
    maker?: string;
    category: Category;
    description?: string;
  }>;
  features: FeatureRecord[];
  apps: IndexAppSummary[];
}

export type ViewRoute =
  | { page: 'landing' }
  | { page: 'catalog'; query?: string; category?: string }
  | { page: 'app'; id: string }
  | { page: 'alternatives'; program?: string }
  | { page: 'compare'; apps?: string[] }
  | { page: 'agents' }
  | { page: 'about' };
