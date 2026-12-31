<div align="center">

# BloodHub

![BloodHub Banner](.github/assets/banner.png)

**Open-source app store, package registry, and alternative-finder for projects from the Blood programming language ecosystem.** *(Unofficial)*

**Try it live:** <https://bloodhub-store.vercel.app>

[![Blood Apps](https://img.shields.io/badge/Blood_Apps-169-D6182C?style=flat-square&labelColor=1E1D20)](#status--data-honesty)
[![Incumbents](https://img.shields.io/badge/Incumbents-99-58555E?style=flat-square&labelColor=1E1D20)](#status--data-honesty)
[![Claims](https://img.shields.io/badge/Claims-188_extracted-FF3B4E?style=flat-square&labelColor=1E1D20)](#status--data-honesty)
[![CLI + MCP](https://img.shields.io/badge/Interfaces-CLI_%7C_REST_%7C_MCP-D6182C?style=flat-square&labelColor=1E1D20)](#api--mcp-endpoints)
[![Runtime](https://img.shields.io/badge/Runtime-Bun-FBF0DF?style=flat-square&logo=bun&logoColor=FBF0DF&labelColor=1E1D20)](#package-manager--scripts)
[![License: MIT](https://img.shields.io/badge/License-MIT-35333A?style=flat-square&labelColor=1E1D20)](LICENSE)
[![CI](https://img.shields.io/github/actions/workflow/status/nasaomar165/bloodhub/check.yml?style=flat-square&label=CI&labelColor=1E1D20)](https://github.com/nasaomar165/bloodhub/actions/workflows/check.yml)
[![GitHub Stars](https://img.shields.io/github/stars/nasaomar165/bloodhub?style=flat-square&color=FF2442&labelColor=1E1D20)](https://github.com/nasaomar165/bloodhub/stargazers)

</div>

## Status & Data Honesty

- BloodHub indexes **169** open-source Blood projects imported from [`devswha/awesome-blood`](https://github.com/devswha/awesome-blood) (CC0-1.0), **99** incumbent programs, and **21** shared features.
- Snapshot data lives in `registry/snapshots/github-snapshot.json`, refreshed daily by GitHub Actions, and is validated strictly with Zod (`core/src/snapshot.ts`), including 64-character lowercase hex `sha256` digests and `https://github.com/` release URLs.
- Star counts belong to each project's own GitHub repository.
- Feature claims live in `registry/claims/{appId}.toml`. On `2026-12-30` BloodHub recorded claims for **104** apps from their own repository READMEs, **188** claims in total — each a verbatim one-line quote with a line-anchored `evidence` URL on the project's `README.md`, `source = "extracted"`, and a `checked` date. No claim was written without a matching line in that repository.
- `alternatives_to` notes only state what the project's own repository says; where BloodHub (not the author) makes the link, the note says so, and every entry carries a `checked` date.
- Release archives, platforms, and build checks are marked unknown / not checked until `registry:sync` reads GitHub releases with checksums. As of 2026-12-30, 7 projects have `verified_build: true`.
- A red-flag scan (`registry:scan`) reads each project's source without running it. `pass` means no red flag was found, not that the app is safe; other results wait for human review.
- Blocked apps in `registry/security.toml` suppress `install_command` (`null`) and download `files` (`[]`), expose `blocked_reason`, and sort after non-blocked entries. Blocking individual `sha256` hashes removes only those files; if every release file is blocked, the whole app is treated as blocked.

## Add Your App

Open a pull request that adds one file, `registry/apps/<app-id>.toml` (lowercase letters, digits, `.`, `_`, `-`):

```toml
name = "my-app"
repository = "https://github.com/you/my-app"
category = "terminal"
```

`category` is one of `data`, `development`, `games`, `productivity`, `server`, `social`, `system`, `terminal`. All other fields are optional and defined in `core/src/types.ts`. Don't edit `registry/snapshots`; the daily sync fills it.

To claim a feature, add `registry/claims/<app-id>.toml`, using a feature ID from `registry/features.toml`. Every quote must be copied exactly from the line its `evidence` URL points to:

```toml
single-binary = { state = "yes", source = "extracted", evidence = "https://github.com/you/my-app/blob/<commit>/README.md#L10", quote = "exact words from that line", checked = "YYYY-MM-DD" }
```

Run `bun run lint`, `bun run test` and `bun run registry:quotes` before opening the pull request.

## Repository Layout

```text
bloodhub/
├── registry/               # TOML manifests, taxonomy, security policy & snapshot
│   ├── apps/               # 169 project manifests
│   ├── snapshots/          # github-snapshot.json
│   ├── incumbents.toml     # Popular programs Blood tools can replace
│   ├── features.toml       # Unified feature taxonomy
│   └── security.toml       # Blocked apps, versions, or file hashes
├── scripts/                # Importer, GitHub sync, security scan and evidence checks
├── cli/                    # bloodhub command line (TypeScript, runs with Bun)
├── core/                   # Registry loader, Zod validation, search/compare engine & index builder
├── api/                    # Runtime-agnostic REST API + read-only MCP server (POST /mcp)
├── checker/                # Automated .blood source red-flag scanner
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

# Scan app sources for red flags (all apps, or the IDs you name)
bun run registry:scan -- [app-id ...]

# Check that every claim quote is on its evidence line
bun run registry:quotes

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
bun cli/bloodhub.ts --help
```

`check` runs the red-flag rules from `checker/` on local files; nothing is uploaded, and a pass does not prove the code is safe.

Exit codes: `0` ok, `1` network or server error, `2` wrong usage, `3` nothing matched, `4` red flags to review.

It talks to `https://bloodhub-store.vercel.app` by default. Use `--api http://localhost:3000` (or `BLOODHUB_API`) to target a local `bun run dev` server. See `cli/README.md` for all options.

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
- `GITHUB_TOKEN` — Optional; used by `registry:sync`, by the attestation check in `registry:scan`, and by the daily GitHub Actions workflow

## License

MIT. See `LICENSE`.

## Credit

The registry design, REST/MCP contracts, and claim model follow [Rustyard](https://github.com/rustyardorg/rustyard) (MIT License). Initial project entries come from [`devswha/awesome-blood`](https://github.com/devswha/awesome-blood) (CC0-1.0).
