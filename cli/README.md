# BloodHub CLI

Search the [BloodHub](../README.md) registry of open-source Blood software from your terminal.

The CLI is written in TypeScript for now. We planned to write it in Blood, but Blood's HTTPS/TLS support is still alpha. A Blood version will follow once it matures.

## Requirements

- [Bun](https://bun.sh)
- A clone of this repository (`check` uses the rules in `checker/`)
- A running BloodHub API for every command except `check`

## Quick start

Run these from the repository root:

```bash
bun install
bun run dev                          # starts the API on https://bloodhub-store.vercel.app
```

In a second terminal:

```bash
bun cli/bloodhub.ts search grep
```

## Commands

| Command | What it does |
|---|---|
| `search [query...]` | Find apps by words, category or feature |
| `info <app>` | Show one app |
| `alt <program>` | List Blood alternatives to a program |
| `compare <app> <app> [app...]` | Compare the features of 2 to 8 apps |
| `scan <tool> [tool...]` | Check up to 12 tools you use for Blood alternatives |
| `check [path]` | Look for red flags in local source (default: current folder) |

```bash
bun cli/bloodhub.ts search --category terminal --limit 5
bun cli/bloodhub.ts search --feature mcp-server --include-unknown
bun cli/bloodhub.ts info alexeira-bloodcast --claims
bun cli/bloodhub.ts alt pip
bun cli/bloodhub.ts compare alexeira-bloodcast b2d --feature mcp-server
bun cli/bloodhub.ts scan grep pip tmux
bun cli/bloodhub.ts check path/to/project
```

## Options

| Option | Applies to | Meaning |
|---|---|---|
| `--category <name>` | `search` | One of `data`, `development`, `games`, `productivity`, `server`, `social`, `system`, `terminal` |
| `--feature <id>` | `search`, `compare` | Repeat it to ask for several features |
| `--include-unknown` | `search` | With `--feature`, also list apps that have no evidence for it |
| `--limit <n>` | `search`, `alt` | 1 to 500, default 20 |
| `--claims` | `info`, `compare` | Show the evidence behind each feature |
| `--json` | all commands | Print JSON |
| `--api <url>` | all but `check` | API address |
| `--no-color` | all commands | Accepted; output has no color |
| `-v`, `--version` | | Print the CLI version |
| `-h`, `--help` | | Print help |

## API address

The default is `https://bloodhub-store.vercel.app`. Use `--api` or the `BLOODHUB_API` environment variable for another server; `--api` wins. Plain `http` is accepted for localhost only.

The API allows 60 requests a minute. `scan` sends one request for each tool.

## Checking local source

`check` runs on your machine and uploads nothing. It reads `.blood`, `.rs`, shell and Windows scripts, and files whose names start with `install`. It skips `.git`, `node_modules`, `target` and `dist`, and does not follow symbolic links inside a folder. Files over 2 MB are reported as not read.

A pass means no rule matched. It does not prove the code is safe.

## Exit codes

| Code | Meaning |
|---|---|
| `0` | Success |
| `1` | Network or server error |
| `2` | Wrong usage, or `check` could not read the path |
| `3` | Nothing matched |
| `4` | `check` found red flags, or could not read some files |

## Tests

```bash
bun run test
```
