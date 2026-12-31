import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  createRateLimiter,
  handleApiRequest,
  MAX_BODY_BYTES,
  RATE_LIMIT_RPM,
  tooManyRequests,
} from './_src/handler.ts';
import type { RegistryIndex } from '../core/src/index.ts';
import { scanSourceLines } from '../checker/src/flags.ts';
import { SITE_HOST } from '../core/src/site.ts';

// Keep raw body stream so /mcp and /api/checker/scan enforce their own byte caps.
export const config = {
  api: {
    bodyParser: false,
  },
};

const MAX_SCAN_BODY_BYTES = 64 * 1024;
const __dirname = path.dirname(fileURLToPath(import.meta.url));

function loadIndex(): RegistryIndex | null {
  const candidates = [
    path.resolve(process.cwd(), 'registry/dist/index.json'),
    path.resolve(__dirname, '../registry/dist/index.json'),
  ];
  for (const file of candidates) {
    if (!fs.existsSync(file)) continue;
    try {
      return JSON.parse(fs.readFileSync(file, 'utf8')) as RegistryIndex;
    } catch (err) {
      console.error(`[BloodHub] Failed to parse ${file}:`, err);
    }
  }
  console.error('[BloodHub] registry/dist/index.json not found. Ensure registry:build runs during deploy.');
  return null;
}

const currentIndex = loadIndex();
const rateLimiter = createRateLimiter(RATE_LIMIT_RPM, 60_000);

function firstHeader(value: string | string[] | undefined): string | null {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw ? raw.split(',')[0].trim() || null : null;
}

function clientIp(req: IncomingMessage): string | undefined {
  return (
    firstHeader(req.headers['x-forwarded-for']) ??
    firstHeader(req.headers['x-real-ip']) ??
    req.socket?.remoteAddress
  );
}

function send(res: ServerResponse, status: number, headers: Record<string, string>, body: string) {
  res.statusCode = status;
  for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
  res.end(status === 204 ? undefined : body);
}

function sendJson(res: ServerResponse, status: number, value: unknown) {
  send(
    res,
    status,
    { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
    JSON.stringify(value)
  );
}

async function readRawBody(req: IncomingMessage, maxBytes: number): Promise<Buffer | null> {
  const chunks: Buffer[] = [];
  let total = 0;
  let overflow = false;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > maxBytes) {
      overflow = true;
      continue;
    }
    chunks.push(buf);
  }
  return overflow ? null : Buffer.concat(chunks);
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const proto = firstHeader(req.headers['x-forwarded-proto']) ?? 'https';
  const host = firstHeader(req.headers.host) ?? SITE_HOST;
  const origin = (process.env.APP_URL?.trim() || `${proto}://${host}`).replace(/\/+$/, '');

  const rawUrl = req.url ?? '/';
  const safePath = rawUrl.startsWith('/') ? rawUrl.replace(/^\/+/, '/') : `/${rawUrl}`;
  const parsed = new URL(safePath, origin);
  const pathOnly = parsed.pathname;
  const method = req.method ?? 'GET';

  if (pathOnly === '/healthz') {
    return sendJson(res, 200, { ok: true, apps: currentIndex?.apps.length ?? 0 });
  }

  if (pathOnly === '/api/checker/scan') {
    if (!rateLimiter.check(clientIp(req))) {
      const limited = tooManyRequests();
      return send(res, limited.status, limited.headers, limited.body);
    }
    if (method !== 'POST') {
      return sendJson(res, 405, { error: 'Use POST with { filename, content }.' });
    }
    const raw = await readRawBody(req, MAX_SCAN_BODY_BYTES);
    if (raw === null) {
      return sendJson(res, 413, { error: 'Request body too large (max 64kb).' });
    }
    let body: Record<string, unknown> = {};
    if (raw.length > 0) {
      try {
        const value = JSON.parse(raw.toString('utf8'));
        if (value && typeof value === 'object') body = value as Record<string, unknown>;
      } catch {
        return sendJson(res, 400, { error: 'Invalid JSON request body.' });
      }
    }
    const filename = typeof body.filename === 'string' ? body.filename.slice(0, 120) : 'main.blood';
    const content = typeof body.content === 'string' ? body.content.slice(0, 50_000) : '';
    const findings = scanSourceLines(filename, content);
    return sendJson(res, 200, {
      filename,
      outcome: findings.length === 0 ? 'pass' : 'human',
      findings,
      detail: findings.length === 0 ? `No red flag in ${filename}.` : findings.join('; '),
    });
  }

  const isApi =
    pathOnly === '/mcp' ||
    pathOnly === '/openapi.json' ||
    pathOnly.startsWith('/v1/') ||
    pathOnly === '/v1' ||
    pathOnly === '/api/info';

  if (!isApi) {
    return sendJson(res, 404, { error: 'Not found. See /openapi.json' });
  }

  if (!rateLimiter.check(clientIp(req))) {
    const limited = tooManyRequests();
    return send(res, limited.status, limited.headers, limited.body);
  }

  const rawBody =
    pathOnly === '/mcp' && method === 'POST' ? await readRawBody(req, MAX_BODY_BYTES) : null;
  const normalizedUrl =
    pathOnly === '/api/info' ? `${origin}/` : `${origin}${parsed.pathname}${parsed.search}`;

  try {
    const apiRes = handleApiRequest(
      {
        method,
        url: normalizedUrl,
        body: rawBody,
        protocolVersion: firstHeader(req.headers['mcp-protocol-version']),
      },
      currentIndex
    );
    return send(res, apiRes.status, apiRes.headers, apiRes.body);
  } catch (err) {
    console.error('[BloodHub] Unhandled API error:', err);
    return sendJson(res, 500, { error: 'Internal server error.' });
  }
}
