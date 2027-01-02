<div align="center">

# BloodHub

![BloodHub Banner](.github/assets/banner.png)

**Open-source app store, package registry, and alternative-finder for projects from the Blood programming language ecosystem.** *(Unofficial)*

**Try it live:** <https://bloodhub-store.vercel.app>

[![Blood Apps](https://img.shields.io/badge/Blood_Apps-170-D6182C?style=flat-square&labelColor=1E1D20)](#status--data-honesty)
[![Incumbents](https://img.shields.io/badge/Incumbents-99-58555E?style=flat-square&labelColor=1E1D20)](#status--data-honesty)
[![Claims](https://img.shields.io/badge/Claims-190_extracted-FF3B4E?style=flat-square&labelColor=1E1D20)](#status--data-honesty)
[![CLI + MCP](https://img.shields.io/badge/Interfaces-CLI_%7C_REST_%7C_MCP-D6182C?style=flat-square&labelColor=1E1D20)](#api--mcp-endpoints)
[![Runtime](https://img.shields.io/badge/Runtime-Bun-FBF0DF?style=flat-square&logo=bun&logoColor=FBF0DF&labelColor=1E1D20)](#package-manager--scripts)
[![License: MIT](https://img.shields.io/badge/License-MIT-35333A?style=flat-square&labelColor=1E1D20)](LICENSE)
[![CI](https://img.shields.io/github/actions/workflow/status/nasaomar165/bloodhub/check.yml?style=flat-square&label=CI&labelColor=1E1D20)](https://github.com/nasaomar165/bloodhub/actions/workflows/check.yml)
[![GitHub Stars](https://img.shields.io/github/stars/nasaomar165/bloodhub?style=flat-square&color=FF2442&labelColor=1E1D20)](https://github.com/nasaomar165/bloodhub/stargazers)

</div>

## Status & Data Honesty

- BloodHub indexes **170** open-source Blood projects imported from [`devswha/awesome-blood`](https://github.com/devswha/awesome-blood) (CC0-1.0), **99** incumbent programs, and **21** shared features.
- Snapshot data lives in `registry/snapshots/github-snapshot.json`, refreshed daily by GitHub Actions, and is validated strictly with Zod (`core/src/snapshot.ts`), including 64-character lowercase hex `sha256` digests and `https://github.com/` release URLs.
- Star counts belong to each project's own GitHub repository.
- Feature claims live in `registry/claims/{appId}.toml`. BloodHub has recorded **190** claims for **105** apps from their own repository READMEs — each a verbatim one-line quote with a line-anchored `evidence` URL pinned to a full commit SHA of the project's `README.md`, `source = "extracted"`, and a `checked` date. No claim was written without a matching line in that repository.
- **69** apps have install instructions (`[install]`) and **15** are marked as graphical (`gui = true`). Both are written by hand in `registry/apps`; the sync does not fill them.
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

`category` is one of `data`, `development`, `games`, `productivity`, `server`, `social`, `system`, `terminal`. All other fields are optional and defined in `core/src/types.ts`.

### What the daily sync fills in

Don't write these yourself, and don't edit `registry/snapshots`: description, license, stars, releases and download files (with SHA-256), GitHub topics (shown as `keywords`), GitHub language, website, last push date and archived status.

- Topics: set them on your GitHub repository. `blood`, `blood-lang` and the names of other programs are left out.
- Language: an app is shown as `Blood` when `.blood` files are at least 50% of its code.
- Downloads: a release file is listed only if its name says the system (`linux`, `macos` or `darwin`, `windows`) or has a system-specific extension such as `.dmg`, `.deb` or `.exe`, and GitHub reports its SHA-256. Add `x86_64` or `arm64` to the name, for example `my-app-1.0.0-linux-x86_64.tar.gz`.

### What only you can tell us

The sync cannot read these from your repository. Add the ones that apply to your `.toml` file:

```toml
name = "my-app"
repository = "https://github.com/you/my-app"
category = "terminal"
kind = "application"          # or "library", "framework"
gui = true                    # it has a graphical interface
binaries = ["myapp"]          # command names, if they differ from the app id
keywords = ["fuzzy-finder"]   # up to 12, listed before GitHub topics
good_to_know = ["goes-online"]

[install]                     # keep this table at the end of the file
commands = ["brew install you/tap/my-app"]
platforms = "macOS on Apple silicon, Linux x86-64"
requires = "glibc 2.34 or later"
note = "Anything the user should know before running it."
source = "https://github.com/you/my-app#install"
```

- `[install]` shows a **How to install** box on the app page. `source` is required and must be an `https://` link to your instructions. `commands` (up to 8), `platforms`, `requires` and `note` are optional, but give at least a command or a note. Leave out anything you don't state in your own docs.
- `good_to_know` values: `updates-itself`, `administrator-rights`, `starts-with-computer`, `goes-online`, `reads-other-apps`, `ready-made-parts`.

### Feature claims

To claim a feature, add `registry/claims/<app-id>.toml`, using a feature ID from `registry/features.toml`. Every quote must be copied exactly from the line its `evidence` URL points to, and the URL must use the full commit SHA (`main`, `HEAD`, tags and short SHAs are rejected):

```toml
single-binary = { state = "yes", source = "extracted", evidence = "https://github.com/you/my-app/blob/<40-character-commit-sha>/README.md#L10", quote = "exact words from that line", checked = "YYYY-MM-DD" }
```

Run `bun run lint`, `bun run test` and `bun run registry:quotes` before opening the pull request.

## Repository Layout

```text
bloodhub/
├── registry/               # TOML manifests, taxonomy, security policy & snapshot
│   ├── apps/               #  project manifests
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
