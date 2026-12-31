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

export const SecurityScanSummarySchema = z
  .object({
    outcome: z.enum(['pass', 'human', 'fail']),
    files_scanned: z.number().int().nonnegative(),
    summary: z.string(),
    commit: z.string().regex(/^([0-9a-f]{40}|[0-9a-f]{64})$/).optional(),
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
