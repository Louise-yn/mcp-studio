# MCP Studio

> This repo also hosts an unrelated project in [`english-essay-ideas/`](./english-essay-ideas) —
> a small platform for browsing Taiwan's GSAT (學測) English essay topics (111–115 學年度) and
> associated writing idea packs. See that folder's own README for details.

A tiny web UI that connects to two MCP (Model Context Protocol) servers over
stdio — [r-stats-mcp](https://github.com/ian3738/r-stats-mcp) and
[ena-mcp](https://github.com/ian3738/ena-mcp) — and lets you call their tools
from a browser instead of an LLM chat. It doesn't reimplement any of their
logic: every request goes through `@modelcontextprotocol/sdk`'s real MCP
client, the same way Claude Code or Claude Desktop would talk to them.

## What it does

- Spawns both MCP servers as child processes and connects to them as an MCP
  client (`StdioClientTransport`).
- Lists every tool each server exposes, with its JSON-schema, and renders a
  simple form for it.
- Lets you upload a data file for `r-stats-mcp`'s `data_load` tool.
- Shows tool results (markdown text and any embedded PNG/SVG images) in the
  browser.

## Requirements

- Node.js ≥ 20
- A working local clone + build of `r-stats-mcp` (needs R ≥ 4.0, Python ≥
  3.12, `uv`) and `ena-mcp` (needs Node ≥ 20). See each project's own README
  for setup instructions.
- For ENA tools: a webENA session cookie, as described in ena-mcp's README.

## Setup

```bash
npm install
cp .env.example .env
# edit .env: point RSTATS_DIR / ENA_INDEX / R_MCP_RSCRIPT etc. at your machine
npm start
```

Then open http://localhost:3300.

## Notes

- `.env` is machine-specific (absolute paths, cookie file location) and is
  git-ignored on purpose — copy `.env.example` and fill in your own paths.
- Uploaded files and `R_MCP_WORKDIR` live under `data/`, also git-ignored.
- This is a thin demo/dev tool, not a production deployment: there's no auth
  on the web UI itself, so don't expose it beyond localhost as-is.

## License

MIT
