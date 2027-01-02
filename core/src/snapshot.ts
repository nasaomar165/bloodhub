import { z } from 'zod';

const os = z.enum(['windows', 'macos', 'linux']);
const idRegex = /^[a-z0-9][a-z0-9._-]*$/;

export const sha256Schema = z
  .string()
  .regex(/^[0-9a-f]{64}$/, 'sha256 must be exactly 64 lowercase hex characters');

export const ReleaseFileSchema = z
  .object({
    os,
    arch: z.string().min(1),
    variant: z.string().min(1).nullable().optional(),
    name: z.string().min(1),
    url: z.string().url().startsWith('https://github.com/'),
    sha256: sha256Schema,
    size_bytes: z.number().int().nonnegative().nullable(),
  })
  .strict();

export const commitShaRegex = /^([0-9a-f]{40}|[0-9a-f]{64})$/;

// Why an evidence URL cannot be accepted, or null when it is fine.
export function evidenceProblem(evidence: string): string | null {
  if (/[<>]|%3c|%3e/i.test(evidence)) return 'evidence URL contains a <placeholder>';
  let url: URL;
  try {
    url = new URL(evidence);
  } catch {
    return 'evidence is not a valid URL';
  }
  const parts = url.pathname.split('/');
  const ref =
    url.hostname === 'github.com' && parts[3] === 'blob' ? parts[4]
    : url.hostname === 'raw.githubusercontent.com' ? parts[3]
    : undefined;
  return ref !== undefined && !commitShaRegex.test(ref) ? 'evidence URL must pin a full commit SHA' : null;
}

export const SecurityScanSummarySchema = z
  .object({
    outcome: z.enum(['pass', 'human', 'fail']),
    files_scanned: z.number().int().nonnegative(),
    summary: z.string(),
    commit: z.string().regex(commitShaRegex).optional(),
  })
  .strict();

const goodToKnowSchema = z.enum([
  'updates-itself',
  'administrator-rights',
  'starts-with-computer',
  'goes-online',
  'reads-other-apps',
  'ready-made-parts',
]);

export const SnapshotAppSchema = z
  .object({
    description: z.string(),
    license: z.string().min(1),
    stars: z.number().int().nonnegative(),
    repo_created_at: z.string().min(1).nullable(),
    blood_share: z.number().min(0).max(100).nullable(),
    language: z.string().min(1),
    version: z.string().min(1).nullable(),
    released_at: z.string().min(1).nullable(),
    verified_build: z.boolean().nullable(),
    provenance: z.string().nullable(),
    new_project: z.boolean().nullable(),
    large_repo: z.boolean().nullable(),
    good_to_know: z.array(goodToKnowSchema).nullable(),
    platforms: z.array(os).nullable(),
    files: z.array(ReleaseFileSchema),
    security_scan: SecurityScanSummarySchema.nullable(),
    replaced_files: z.array(z.string().min(1)).optional(),
    distribution: z.string().nullable().optional(),
    source_url: z.string().url().startsWith('https://').nullable().optional(),
    topics: z.array(z.string().min(1)).optional(),
    github_language: z.string().min(1).nullable().optional(),
    homepage: z.string().url().startsWith('https://').nullable().optional(),
    pushed_at: z.string().min(1).nullable().optional(),
    archived: z.boolean().optional(),
  })
  .strict();

export const SnapshotSchema = z
  .object({
    snapshot_at: z.string().min(1),
    source: z.string().min(1),
    note: z.string(),
    apps: z.record(z.string().regex(idRegex), SnapshotAppSchema),
  })
  .strict();

export type SnapshotSchemaData = z.infer<typeof SnapshotSchema>;
