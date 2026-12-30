# BloodHub

Open-source app store, package registry, and alternative-finder for projects written in the **Blood** programming language. Unofficial.

## Status & Data Honesty

- BloodHub indexes **169** open-source Blood projects imported from [`devswha/awesome-blood`](https://github.com/devswha/awesome-blood) (CC0-1.0), **99** incumbent programs, and **21** shared features.
- Snapshot data lives in `registry/snapshots/github-snapshot.json` (captured `2026-12-28T00:00:00Z`) and is validated strictly with Zod (`core/src/snapshot.ts`), including 64-character lowercase hex `sha256` digests and `https://github.com/` release URLs.
- Star counts belong to each project's own GitHub repository.
- Feature claims live in `registry/claims/{appId}.toml`. On `2026-12-30` BloodHub recorded claims for **104** apps from their own repository READMEs, **188** claims in total — each a verbatim one-line quote with a line-anchored `evidence` URL on the project's `README.md`, `source = "extracted"`, and a `checked` date. No claim was written without a matching line in that repository.
- `alternatives_to` notes only state what the project's own repository says; where BloodHub (not the author) makes the link, the note says so, and every entry carries a `checked` date.
- Release archives, platforms, and build checks are marked unknown / not checked until `registry:sync` reads GitHub releases with checksums. As of 2026-12-30, 7 projects have `verified_build: true`.
- Blocked apps in `registry/security.toml` suppress `install_command` (`null`) and download `files` (`[]`), expose `blocked_reason`, and sort after non-blocked entries. Blocking individual `sha256` hashes removes only those files; if every release file is blocked, the whole app is treated as blocked.

## Repository Layout

```text
bloodhub/
├── registry/               # TOML manifests, taxonomy, security policy & snapshot
│   ├── apps/               # 169 project manifests
│   ├── snapshots/          # github-snapshot.json
│   ├── incumbents.toml     # Popular programs Blood tools can replace
│   ├── features.toml       # Unified feature taxonomy
│   └── security.toml       # Blocked apps, versions, or file hashes
├── scripts/                # awesome-blood importer and GitHub API sync
├── core/                   # Registry loader, Zod validation, search/compare engine & index builder
├── api/                    # Runtime-agnostic REST API + read-only MCP server (POST /mcp)
├── checker/                # Automated .blood source red-flag scanner
├── cli/                    # bloodhub command line (TypeScript, runs with Bun)
├── src/                    # React + Tailwind CSS web UI (served by server.ts)
├── .github/workflows/      # CI check + daily registry sync workflows (Bun)
└── server.ts               # Express server mounting API, /api/checker/scan, /healthz, and SPA
```

## Package Manager & Scripts

This repository uses **Bun** workspaces (`bun.lock` + `package.json` `workspaces`).

```bash
# Install dependencies
bun install

# Rebuild registry/dist/index.json from TOML manifests + snapshot
bun run registry:build

# Import additional entries from a devswha/awesome-blood catalog.json
bun run registry:import -- path/to/catalog.json

# Sync stars, releases, languages, and sha256 digests from GitHub API
GITHUB_TOKEN=... bun run registry:sync

# Start development server (port 3000)
bun run dev

# Type-check, test, and build production bundle
bun run lint
bun run test
bun run build

# Run production server (sets NODE_ENV=production)
bun run start
```

## CLI

The CLI is written in TypeScript and runs with [Bun](https://bun.sh). We planned to write it in Blood, but Blood's HTTPS/TLS support is still alpha. A Blood version will follow once it matures.

```bash
bun cli/bloodhub.ts search grep
bun cli/bloodhub.ts info <app> --claims
bun cli/bloodhub.ts alt tmux
bun cli/bloodhub.ts compare <app> <app> --claims
bun cli/bloodhub.ts scan grep pip tmux
bun cli/bloodhub.ts check path/to/project
```

`check` runs the red-flag rules from `checker/` on local files; nothing is uploaded, and a pass does not prove the code is safe.

Exit codes: `0` ok, `1` network or server error, `2` wrong usage, `3` nothing matched, `4` red flags to review.

```bash
bun cli/bloodhub.ts --help
```

It talks to `http://localhost:3000` by default (start it with `bun run dev`). Use `--api <url>` or `BLOODHUB_API` for another server.

## API & MCP Endpoints

- `GET /healthz` — Health check returning `{ ok, apps }`
- `GET /openapi.json` — OpenAPI specification
- `GET /v1/index.json` — Full built registry index
- `GET /v1/categories` — App categories
- `GET /v1/features` — Feature taxonomy
- `GET /v1/resolve?q=` — Resolve free-text phrases to feature IDs
- `GET /v1/search?q=&category=&sort=&limit=` — Search and filter apps (limit up to `500`)
- `GET /v1/apps/{id}` — Full app manifest, claims, comparison notes, and release files
- `GET /v1/alternatives/{program}` — Blood alternatives for a known incumbent tool
- `GET /v1/compare?apps=a,b&features=...` — Side-by-side feature comparison
- `POST /mcp` — Read-only remote MCP server endpoint
- `POST /api/checker/scan` — Interactive `.blood` source red-flag scanner

All API endpoints and `/api/checker/scan` share an in-memory per-IP rate limiter (60 req/min, IPv4 / IPv6 `/64` keyed, automatic expired-window cleanup) with `trust proxy` set to `1`.

## Environment Variables

See `.env.example`:

- `PORT` — Server listen port (default `3000`)
- `APP_URL` — Public base URL for self-referential links and API metadata
- `GITHUB_TOKEN` — Optional; used only by `registry:sync` and the daily GitHub Actions workflow

## Credit

The registry design, REST/MCP contracts, and claim model follow [Rustyard](https://github.com/rustyardorg/rustyard) (MIT License). Initial project entries come from [`devswha/awesome-blood`](https://github.com/devswha/awesome-blood) (CC0-1.0).
