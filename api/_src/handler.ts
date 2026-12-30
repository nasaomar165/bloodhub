import {
  CATEGORIES,
  compareApps,
  findAlternatives,
  getAppDetail,
  listCategories,
  listFeatures,
  normalize,
  RegistryIndex,
  resolveFeatures,
  searchApps,
} from '../../core/src/index.ts';
import { ApiResponse, handleMcp, MAX_BODY_BYTES } from './mcp.ts';

export const MAX_QUERY_CHARS = 200;
export const DEFAULT_LIMIT = 20;
export const MAX_LIMIT = 500;
export const MAX_FEATURES = 10;
export const MAX_COMPARE_APPS = 8;
export const MAX_COMPARE_FEATURES = 30;
export const RATE_LIMIT_RPM = 60;

const CACHE_HEADER = 'public, max-age=300';

const CORS_HEADERS: Record<string, string> = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, HEAD, POST, OPTIONS',
  'access-control-allow-headers':
    'Content-Type, Accept, Authorization, Mcp-Session-Id, Mcp-Protocol-Version, Last-Event-ID',
  'access-control-expose-headers': 'Mcp-Session-Id, Mcp-Protocol-Version, Retry-After',
  'access-control-max-age': '86400',
};

export interface ApiRequest {
  method: string;
  url: string;
  body: Uint8Array | null;
  protocolVersion: string | null;
}

function finalize(res: ApiResponse): ApiResponse {
  const headers: Record<string, string> = {
    ...CORS_HEADERS,
    ...res.headers,
    'x-content-type-options': 'nosniff',
  };
  if (!headers['cache-control']) {
    headers['cache-control'] = 'no-store';
  }
  return { ...res, headers };
}

function jsonResponse(status: number, value: unknown, cacheable = false): ApiResponse {
  return {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': cacheable ? CACHE_HEADER : 'no-store',
    },
    body: JSON.stringify(value),
  };
}

function errorResponse(status: number, message: string, extraHeaders: Record<string, string> = {}): ApiResponse {
  return {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      ...extraHeaders,
    },
    body: JSON.stringify({ error: message }),
  };
}

export function tooManyRequests(): ApiResponse {
  return finalize(
    errorResponse(
      429,
      `Too many requests: the limit is ${RATE_LIMIT_RPM} a minute. Try again shortly.`,
      { 'retry-after': '60' }
    )
  );
}

export function limitKey(ip: string | null | undefined): string {
  if (!ip) return 'unknown';
  const trimmed = ip.trim().toLowerCase();
  if (trimmed.startsWith('::ffff:')) {
    return trimmed.slice('::ffff:'.length);
  }
  if (trimmed.includes(':')) {
    const halves = trimmed.split('::');
    const left = halves[0] ? halves[0].split(':') : [];
    const right = halves[1] ? halves[1].split(':') : [];
    const missing = Math.max(0, 8 - left.length - right.length);
    const full = [...left, ...Array(missing).fill('0'), ...right].slice(0, 8).map((s) => parseInt(s || '0', 16).toString(16));
    return `${full[0]}:${full[1]}:${full[2]}:${full[3]}::/64`;
  }
  return trimmed;
}

export interface RateLimiter {
  check: (ip: string | null | undefined, now?: number) => boolean;
  size: () => number;
  sweep: (now?: number) => number;
}

export function createRateLimiter(
  maxRpm: number = RATE_LIMIT_RPM,
  windowMs: number = 60_000
): RateLimiter {
  const windows = new Map<string, { count: number; resetAt: number }>();
  let lastSweepAt = 0;

  function sweep(now: number = Date.now()): number {
    let removed = 0;
    for (const [k, entry] of windows) {
      if (now >= entry.resetAt) {
        windows.delete(k);
        removed += 1;
      }
    }
    lastSweepAt = now;
    return removed;
  }

  function check(ip: string | null | undefined, now: number = Date.now()): boolean {
    if (now - lastSweepAt >= windowMs || windows.size > 1000) {
      sweep(now);
    }
    const key = limitKey(ip);
    const entry = windows.get(key);
    if (!entry || now >= entry.resetAt) {
      windows.set(key, { count: 1, resetAt: now + windowMs });
      return true;
    }
    if (entry.count >= maxRpm) return false;
    entry.count += 1;
    return true;
  }

  return {
    check,
    size: () => windows.size,
    sweep,
  };
}

function parseBool(value: string | null, name: string): boolean | undefined {
  if (value === null || value === '') return undefined;
  const lower = value.toLowerCase();
  if (lower === 'true') return true;
  if (lower === 'false') return false;
  throw new Error(`${name} must be true or false`);
}

function parseLimit(value: string | null): number {
  if (value === null || value === '') return DEFAULT_LIMIT;
  if (!/^\d+$/.test(value)) {
    throw new Error(`limit must be a whole number from 1 to ${MAX_LIMIT}`);
  }
  const num = Number(value);
  if (num < 1 || num > MAX_LIMIT) {
    throw new Error(`limit must be a whole number from 1 to ${MAX_LIMIT}`);
  }
  return num;
}

function listParam(url: URL, name: string, maxItems: number): string[] {
  const out: string[] = [];
  for (const val of url.searchParams.getAll(name)) {
    for (const part of val.split(',')) {
      const t = part.trim();
      if (t) out.push(t);
    }
  }
  if (out.length > maxItems) {
    throw new Error(`${name} takes at most ${maxItems} values`);
  }
  for (const item of out) {
    if (Array.from(item).length > MAX_QUERY_CHARS) {
      throw new Error(`a value in ${name} is longer than ${MAX_QUERY_CHARS} characters`);
    }
  }
  return out;
}

function capped(val: string, label: string): string {
  if (Array.from(val).length > MAX_QUERY_CHARS) {
    throw new Error(`${label} is longer than ${MAX_QUERY_CHARS} characters`);
  }
  return val;
}

function getSegment(pathname: string, prefix: string): string | null | undefined {
  if (!pathname.startsWith(prefix)) return undefined;
  const rest = pathname.slice(prefix.length);
  if (!rest || rest.includes('/')) return undefined;
  try {
    return decodeURIComponent(rest);
  } catch {
    return null;
  }
}

export function handleApiRequest(req: ApiRequest, index: RegistryIndex | null): ApiResponse {
  if (req.method === 'OPTIONS') {
    return finalize({ status: 204, headers: { 'cache-control': 'no-store' }, body: '' });
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(req.url);
  } catch {
    return finalize(errorResponse(400, 'Bad request URL.'));
  }

  const trimmed = parsedUrl.pathname.replace(/\/+$/, '');
  const pathname = trimmed === '' ? '/' : trimmed;

  let res: ApiResponse;
  if (pathname === '/mcp') {
    if (req.method === 'POST') {
      res = handleMcp(req.body, req.protocolVersion, index);
    } else {
      res = errorResponse(405, 'Use POST for MCP requests.', { allow: 'POST, OPTIONS' });
    }
  } else if (req.method !== 'GET' && req.method !== 'HEAD') {
    res = errorResponse(405, 'Only GET is supported here.', { allow: 'GET, HEAD, OPTIONS' });
  } else {
    res = routeGet(pathname, parsedUrl, index);
  }

  if (req.method === 'HEAD') {
    res = { ...res, body: '' };
  }
  return finalize(res);
}

function routeGet(pathname: string, url: URL, index: RegistryIndex | null): ApiResponse {
  if (pathname === '/') {
    return jsonResponse(
      200,
      {
        name: 'BloodHub registry API',
        docs: '/agents',
        openapi: '/openapi.json',
        mcp: '/mcp',
        index: '/v1/index.json',
        endpoints: [
          '/v1/index.json',
          '/v1/categories',
          '/v1/search?q=',
          '/v1/apps/{id}',
          '/v1/alternatives/{program}',
          '/v1/features',
          '/v1/resolve?q=',
          '/v1/compare?apps=',
        ],
      },
      true
    );
  }

  if (pathname === '/openapi.json') {
    return jsonResponse(
      200,
      {
        openapi: '3.1.0',
        info: {
          title: 'BloodHub Registry API',
          version: '0.1.0',
          description: 'Open read-only REST API and remote MCP endpoint for the BloodHub package registry.',
        },
        paths: {
          '/v1/index.json': { get: { summary: 'Full deterministic registry index' } },
          '/v1/search': { get: { summary: 'Search Blood apps and alternatives' } },
          '/v1/apps/{id}': { get: { summary: 'Get full app detail, files, and evidence claims' } },
          '/v1/alternatives/{program}': { get: { summary: 'Find Blood replacements for an incumbent program' } },
          '/v1/categories': { get: { summary: 'List registry categories with counts' } },
          '/v1/features': { get: { summary: 'List unified feature taxonomy' } },
          '/v1/resolve': { get: { summary: 'Deterministically parse words as features' } },
          '/v1/compare': { get: { summary: 'Compare 2–8 apps side by side' } },
          '/mcp': { post: { summary: 'Read-only remote MCP JSON-RPC endpoint' } },
        },
      },
      true
    );
  }

  if (!index) {
    return errorResponse(503, 'Registry data is not available right now. Try again in a minute.', {
      'retry-after': '60',
    });
  }

  try {
    if (pathname === '/v1/index.json') {
      return jsonResponse(200, index, true);
    }

    if (pathname === '/v1/categories') {
      return jsonResponse(200, listCategories(index), true);
    }

    if (pathname === '/v1/features') {
      const cat = url.searchParams.get('category');
      let categoryNorm: string | null = null;
      if (cat && cat !== '') {
        const c = normalize(capped(cat, 'the category'));
        if (!CATEGORIES.includes(c as (typeof CATEGORIES)[number])) {
          return errorResponse(400, `category must be one of ${CATEGORIES.join(', ')}`);
        }
        categoryNorm = c;
      }
      return jsonResponse(200, listFeatures(index, categoryNorm), true);
    }

    if (pathname === '/v1/resolve') {
      const q = url.searchParams.get('q') ?? url.searchParams.get('text');
      if (q === null) {
        return errorResponse(400, 'q is required: the words to read as features.');
      }
      return jsonResponse(200, resolveFeatures(index, capped(q, 'the text')), true);
    }

    if (pathname === '/v1/search') {
      const need = listParam(url, 'need', MAX_FEATURES);
      const without = listParam(url, 'without', MAX_FEATURES);
      const qParam = url.searchParams.get('q');
      if (qParam === null && need.length === 0) {
        return errorResponse(
          400,
          'q is required unless need is given: a program to replace, an app name or keywords.'
        );
      }
      const query = capped(qParam ?? '', 'the query');
      const osRaw = url.searchParams.get('os');
      const os =
        osRaw && osRaw !== ''
          ? (['windows', 'macos', 'linux'].includes(osRaw)
              ? (osRaw as 'windows' | 'macos' | 'linux')
              : (() => {
                  throw new Error('os must be one of windows, macos, linux');
                })())
          : undefined;
      const osOnly = parseBool(url.searchParams.get('os_only'), 'os_only') ?? false;
      if (osOnly && !os) {
        throw new Error('os_only needs os');
      }
      const gui = parseBool(url.searchParams.get('gui'), 'gui');
      const kindRaw = url.searchParams.get('kind');
      const kind =
        kindRaw && kindRaw !== ''
          ? (['application', 'library', 'framework'].includes(kindRaw.toLowerCase())
              ? (kindRaw.toLowerCase() as 'application' | 'library' | 'framework')
              : (() => {
                  throw new Error('kind must be one of application, library, framework');
                })())
          : undefined;
      const licRaw = url.searchParams.get('license');
      const license =
        licRaw && licRaw !== ''
          ? (['permissive', 'copyleft'].includes(licRaw.toLowerCase())
              ? (licRaw.toLowerCase() as 'permissive' | 'copyleft')
              : (() => {
                  throw new Error('license must be one of permissive, copyleft');
                })())
          : undefined;
      const categoryRaw = url.searchParams.get('category');
      const category = categoryRaw && categoryRaw !== '' ? capped(categoryRaw, 'the category') : undefined;
      const sortRaw = url.searchParams.get('sort');
      const sort =
        sortRaw && ['suggested', 'stars', 'name', 'updated'].includes(sortRaw)
          ? (sortRaw as 'suggested' | 'stars' | 'name' | 'updated')
          : 'suggested';

      const found = searchApps(index, {
        query,
        os,
        category,
        filter: { os, os_only: osOnly, gui, kind, license },
        need,
        without,
        include_unknown: parseBool(url.searchParams.get('include_unknown'), 'include_unknown') ?? false,
        limit: parseLimit(url.searchParams.get('limit')),
        sort,
      });
      return jsonResponse(200, found, true);
    }

    if (pathname === '/v1/compare') {
      const ids = Array.from(new Set(listParam(url, 'apps', MAX_COMPARE_APPS)));
      if (ids.length < 2) {
        return errorResponse(400, `apps needs 2 to ${MAX_COMPARE_APPS} different app ids`);
      }
      const features = listParam(url, 'features', MAX_COMPARE_FEATURES);
      try {
        return jsonResponse(200, compareApps(index, ids, features), true);
      } catch (e) {
        const missingId = (e as Error & { missingId?: string }).missingId;
        if (missingId) {
          return errorResponse(
            404,
            `No application with id "${missingId}". Search with /v1/search?q=.`
          );
        }
        throw e;
      }
    }

    const appId = getSegment(pathname, '/v1/apps/');
    if (appId !== undefined) {
      if (appId === null) {
        return errorResponse(404, 'No application with this id. Search with /v1/search?q=.');
      }
      const app = getAppDetail(index, appId);
      return app
        ? jsonResponse(200, app, true)
        : errorResponse(404, 'No application with this id. Search with /v1/search?q=.');
    }

    const program = getSegment(pathname, '/v1/alternatives/');
    if (program !== undefined) {
      if (program === null) {
        return errorResponse(404, 'BloodHub does not know this program. Search with /v1/search?q=.');
      }
      const found = findAlternatives(index, capped(program, 'the program name'));
      return found
        ? jsonResponse(200, found, true)
        : errorResponse(404, 'BloodHub does not know this program. Search with /v1/search?q=.');
    }
  } catch (err) {
    return errorResponse(400, (err as Error).message);
  }

  return errorResponse(404, 'Not found. See /openapi.json');
}

export { MAX_BODY_BYTES };
