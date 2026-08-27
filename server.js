// mcp-studio server
//
// A thin Express backend that speaks the Model Context Protocol (over stdio)
// to two child MCP servers - r-stats-mcp and ena-mcp - and exposes their
// tools to a small browser UI in public/.
//
// It does not reimplement any statistics or ENA logic: every tool call is
// forwarded verbatim to the real MCP server via @modelcontextprotocol/sdk's
// Client + StdioClientTransport, exactly like Claude Code or Claude Desktop
// would call it.

import "dotenv/config";
import express from "express";
import multer from "multer";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3300;

// ---------------------------------------------------------------------------
// MCP server definitions - one entry per backend we connect to.
// ---------------------------------------------------------------------------

const workDir = process.env.R_MCP_WORKDIR || path.join(__dirname, "data");
fs.mkdirSync(workDir, { recursive: true });

const serverDefs = {
  rstats: {
    label: "r-stats-mcp",
    command: process.env.UV_BIN || "uv",
    args: [
      "run",
      "--directory",
      process.env.RSTATS_DIR || "",
      "r-stats-mcp",
    ],
    env: {
      R_MCP_RSCRIPT: process.env.R_MCP_RSCRIPT || "",
      R_LIBS_USER: process.env.R_LIBS_USER || "",
      R_MCP_WORKDIR: workDir,
    },
  },
  ena: {
    label: "ena-mcp",
    command: process.env.NODE_BIN || "node",
    args: [process.env.ENA_INDEX || ""],
    env: {
      ENA_SESSION_COOKIE_FILE: process.env.ENA_SESSION_COOKIE_FILE || "",
    },
  },
};

/** @type {Record<string, {client: Client, status: string, error?: string, tools: any[]}>} */
const servers = {};

async function connectServer(id, def) {
  servers[id] = { client: null, status: "connecting", tools: [] };
  try {
    const transport = new StdioClientTransport({
      command: def.command,
      args: def.args,
      env: { ...process.env, ...def.env },
      stderr: "pipe",
    });
    const client = new Client({ name: "mcp-studio", version: "0.1.0" });
    await client.connect(transport);
    const { tools } = await client.listTools();
    servers[id] = { client, status: "connected", tools };
    console.log(`[${id}] connected - ${tools.length} tools`);
  } catch (err) {
    servers[id] = { client: null, status: "error", error: String(err?.message || err), tools: [] };
    console.error(`[${id}] failed to connect:`, err);
  }
}

// ---------------------------------------------------------------------------
// Express app
// ---------------------------------------------------------------------------

const app = express();
app.use(express.json({ limit: "10mb" }));
app.use(express.static(path.join(__dirname, "public")));

const upload = multer({ dest: workDir });

app.get("/api/servers", (req, res) => {
  const out = {};
  for (const [id, def] of Object.entries(serverDefs)) {
    out[id] = {
      label: def.label,
      status: servers[id]?.status || "unknown",
      error: servers[id]?.error,
      toolCount: servers[id]?.tools?.length || 0,
    };
  }
  res.json(out);
});

app.get("/api/tools", (req, res) => {
  const out = {};
  for (const id of Object.keys(serverDefs)) {
    out[id] = servers[id]?.tools || [];
  }
  res.json(out);
});

app.post("/api/call", async (req, res) => {
  const { server, tool, args } = req.body || {};
  const entry = servers[server];
  if (!entry || entry.status !== "connected") {
    return res.status(400).json({ error: `Server "${server}" is not connected (status: ${entry?.status || "unknown"})` });
  }
  try {
    const result = await entry.client.callTool({ name: tool, arguments: args || {} });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: String(err?.message || err) });
  }
});

app.post("/api/upload", upload.single("file"), (req, res) => {
  if (!req.file) return res.status(400).json({ error: "No file uploaded" });
  const dest = path.join(workDir, req.file.originalname);
  fs.renameSync(req.file.path, dest);
  res.json({ filename: req.file.originalname });
});

app.listen(PORT, () => {
  console.log(`mcp-studio listening on http://localhost:${PORT}`);
});

// Connect to both MCP servers on startup (independently - one failing
// shouldn't block the other).
for (const [id, def] of Object.entries(serverDefs)) {
  connectServer(id, def);
}

process.on("SIGINT", async () => {
  for (const entry of Object.values(servers)) {
    try {
      await entry.client?.close();
    } catch {
      /* ignore */
    }
  }
  process.exit(0);
});
