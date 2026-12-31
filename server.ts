import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import { createRateLimiter, handleApiRequest, MAX_BODY_BYTES, RATE_LIMIT_RPM, tooManyRequests } from './api/_src/handler.ts';
import { buildIndex, loadRegistryFromDisk, type RegistryIndex } from './core/src/index.ts';
import { scanSourceLines } from './checker/src/flags.ts';
import { SITE_URL } from './core/src/site.ts';

const PORT = Number(process.env.PORT ?? 3000);
const isProd = process.env.NODE_ENV === 'production';

const registryDir = path.resolve(process.cwd(), 'registry');
let currentIndex: RegistryIndex | null = null;

try {
  const loaded = loadRegistryFromDisk(registryDir);
  currentIndex = buildIndex(loaded);
  const outDir = path.resolve(registryDir, 'dist');
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'index.json'), JSON.stringify(currentIndex, null, 2) + '\n', 'utf8');
  console.log(`[BloodHub] Loaded registry: ${currentIndex.apps.length} apps, ${currentIndex.incumbents.length} incumbents, ${currentIndex.features.length} features`);
} catch (err) {
  console.error('[BloodHub] Failed to load registry:', err);
}

// Per-minute rate limiter keyed by IPv4 or IPv6 /64, with expired-window cleanup
const rateLimiter = createRateLimiter(RATE_LIMIT_RPM, 60_000);

const app = express();
// Cloud Run terminates TLS at a single Google Front End hop
app.set('trust proxy', 1);

// Collect raw body bytes for /mcp with MAX_BODY_BYTES cap
app.use('/mcp', (req, res, next) => {
  if (req.method !== 'POST') return next();
  const chunks: Buffer[] = [];
  let total = 0;
  let overflow = false;
  req.on('data', (chunk: Buffer) => {
    total += chunk.length;
    if (total > MAX_BODY_BYTES) {
      overflow = true;
      return;
    }
    chunks.push(chunk);
  });
  req.on('end', () => {
    (req as Request & { rawBody?: Uint8Array | null }).rawBody = overflow ? null : Buffer.concat(chunks);
    next();
  });
});

// Mount /api info, /openapi.json, /v1/*, and /mcp using the shared runtime-agnostic handler
const mountApiPaths = ['/v1', '/mcp', '/openapi.json', '/api/v1'];

app.get('/healthz', (_req: Request, res: Response) => {
  res.status(200).json({ ok: true, apps: currentIndex?.apps.length ?? 0 });
});

app.use((req: Request, res: Response, next) => {
  const pathOnly = req.path;
  const isApi =
    pathOnly === '/mcp' ||
    pathOnly === '/openapi.json' ||
    pathOnly.startsWith('/v1/') ||
    pathOnly === '/v1' ||
    pathOnly === '/api/info';

  if (!isApi) return next();

  if (!rateLimiter.check(req.ip)) {
    const limited = tooManyRequests();
    res.status(limited.status);
    Object.entries(limited.headers).forEach(([k, v]) => res.setHeader(k, v));
    return res.send(limited.body);
  }

  const origin = (process.env.APP_URL?.trim() || SITE_URL).replace(/\/+$/, '');
  const normalizedUrl = pathOnly === '/api/info' ? `${origin}/` : `${origin}${req.originalUrl}`;

  const rawBody = (req as Request & { rawBody?: Uint8Array | null }).rawBody ?? null;
  const protoHeader = req.headers['mcp-protocol-version'];
  const protocolVersion = Array.isArray(protoHeader) ? protoHeader[0] : (protoHeader ?? null);

  try {
    const apiRes = handleApiRequest(
      {
        method: req.method,
        url: normalizedUrl,
        body: req.method === 'POST' ? rawBody : null,
        protocolVersion,
      },
      currentIndex
    );

    res.status(apiRes.status);
    Object.entries(apiRes.headers).forEach(([k, v]) => res.setHeader(k, v));
    return res.send(apiRes.body);
  } catch (err) {
    console.error('[BloodHub] Unhandled API error:', err);
    return res.status(500).json({ error: 'Internal server error.' });
  }
});

// Lightweight checker endpoint so users can test .blood red-flag rules interactively
app.use('/api/checker/scan', (req: Request, res: Response, next) => {
  if (!rateLimiter.check(req.ip)) {
    const limited = tooManyRequests();
    res.status(limited.status);
    Object.entries(limited.headers).forEach(([k, v]) => res.setHeader(k, v));
    return res.send(limited.body);
  }
  return next();
}, express.json({ limit: '64kb' }), (req: Request, res: Response) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Use POST with { filename, content }.' });
  }
  const filename = typeof req.body?.filename === 'string' ? req.body.filename.slice(0, 120) : 'main.blood';
  const content = typeof req.body?.content === 'string' ? req.body.content.slice(0, 50_000) : '';
  const findings = scanSourceLines(filename, content);
  return res.status(200).json({
    filename,
    outcome: findings.length === 0 ? 'pass' : 'human',
    findings,
    detail: findings.length === 0 ? `No red flag in ${filename}.` : findings.join('; '),
  });
});

// Note mountApiPaths reference kept explicit for readability
void mountApiPaths;

// Express error handler so malformed JSON or middleware errors return JSON instead of dropping sockets
app.use((err: Error & { status?: number; type?: string }, _req: Request, res: Response, _next: express.NextFunction) => {
  if (res.headersSent) return;
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON request body.' });
  }
  console.error('[BloodHub] Server error:', err);
  return res.status(err.status && err.status >= 400 && err.status < 600 ? err.status : 500).json({
    error: 'Internal server error.',
  });
});

async function start() {
  if (isProd) {
    const distDir = path.resolve(process.cwd(), 'dist');
    const indexHtml = path.join(distDir, 'index.html');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      if (!fs.existsSync(indexHtml)) {
        return res.status(503).send('Production build missing. Run npm run build.');
      }
      return res.sendFile(indexHtml);
    });
  } else {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`[BloodHub] Server running on http://0.0.0.0:${PORT}`);
  });
  // Exceed reverse-proxy / Google Front End idle keep-alive (typically 60s)
  // to avoid intermittent 502 Bad Gateway socket-close races.
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;
  server.requestTimeout = 30_000;
}

start().catch((err) => {
  console.error('[BloodHub] Server startup failed:', err);
  process.exit(1);
});
