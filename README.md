# BloodHub

An open app store for software written in **Blood**: browse projects, find Blood alternatives to the programs you use, and compare them.

BloodHub is a community project. It is not affiliated with Anomaly or the Blood language team.

## Status

- 169 projects, first imported from [devswha/awesome-blood](https://github.com/devswha/awesome-blood) (CC0-1.0).
- Stars, licenses and descriptions come from that import until the GitHub sync runs.
- No build is verified, and no feature claims are documented yet, so comparisons show "unknown".
- The `bloodhub` command line client shown in the UI is planned and does not exist yet.

Listing a project does not mean it is safe. Check the source before you run it.

## Add your app

Open a pull request that adds one file, `registry/apps/<id>.toml`. The id is lowercase letters, digits, `.`, `_` or `-`.

```toml
name = "my-app"
repository = "https://github.com/you/my-app"
category = "terminal"
```

`category` is one of `data`, `development`, `games`, `productivity`, `server`, `social`, `system`, `terminal`.

If your app replaces a program listed in `registry/incumbents.toml`, say so:

```toml
alternatives_to = [
  { name = "grep", relation = "partial", notes = "What it covers and what is missing." },
]
```

Do not add stars, versions or checksums by hand. The sync reads them from GitHub.

## Run it locally

You need [Bun](https://bun.sh) and Node.js 22 or later. `bun run start` uses Linux/macOS shell syntax.

```bash
bun install
bun run dev            # development server on http://localhost:3000

bun run lint
bun run test
bun run build
bun run start          # production server, after the build
```

`PORT` changes the port.

## Registry data

| Path | Content |
| --- | --- |
| `registry/apps/` | One manifest per project |
| `registry/incumbents.toml` | Programs that Blood projects can replace |
| `registry/features.toml` | Feature names used in comparisons |
| `registry/security.toml` | Blocked apps, versions or file hashes |
| `registry/snapshots/` | Data read from GitHub |

To refresh the data yourself:

```bash
GITHUB_TOKEN=... bun run registry:sync
```

The **Sync registry** workflow does this daily. A project that fails to sync keeps its previous data, and the workflow can still finish green, so check the `Synced X/169` line in its log.

A download is listed only when GitHub provides a SHA-256 digest for it.

## API

| Endpoint | Returns |
| --- | --- |
| `GET /v1/index.json` | The whole registry |
| `GET /v1/search?q=` | Search results |
| `GET /v1/apps/{id}` | One app |
| `GET /v1/alternatives/{program}` | Blood alternatives to a program |
| `GET /v1/categories` | Categories |
| `GET /v1/features` | Features |
| `GET /v1/resolve?q=` | Features read from a phrase |
| `GET /v1/compare?apps=a,b` | Side-by-side comparison |
| `GET /openapi.json` | API description |
| `POST /mcp` | Read-only MCP server for AI agents |

The API allows 60 requests a minute per address.

## Project layout

```text
registry/   data
scripts/    import and GitHub sync
core/       loading, validation, search
api/        REST and MCP handlers
checker/    red-flag scan for .blood source
src/        web interface (React, Tailwind CSS)
server.ts   web server
```

## Credits

- The registry design is inspired by [Rustyard](https://github.com/rustyardorg/rustyard).
- The first project list comes from [awesome-blood](https://github.com/devswha/awesome-blood).
