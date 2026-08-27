// Minimal client: fetch tool lists from both MCP servers, render a schema-driven
// form for whichever tool is selected, and show call results (text + images).

const state = { tools: { rstats: [], ena: [] } };

async function refreshStatus() {
  const res = await fetch("/api/servers");
  const data = await res.json();
  const bar = document.getElementById("status-bar");
  bar.innerHTML = Object.entries(data)
    .map(([id, s]) => {
      const cls = s.status === "connected" ? "connected" : s.status === "connecting" ? "connecting" : "error";
      const label = s.status === "connected" ? `${s.label} 已連線（${s.toolCount} 個工具）` : `${s.label}：${s.status}${s.error ? " – " + escapeHtml(s.error) : ""}`;
      return `<span class="status-chip"><span class="dot ${cls}"></span>${label}</span>`;
    })
    .join("");
  return data;
}

async function loadTools() {
  const res = await fetch("/api/tools");
  state.tools = await res.json();
  populateSelect("rstats");
  populateSelect("ena");
}

function populateSelect(server) {
  const select = document.getElementById(`${server}-tool-select`);
  select.innerHTML = "";
  for (const tool of state.tools[server]) {
    const opt = document.createElement("option");
    opt.value = tool.name;
    opt.textContent = tool.name;
    select.appendChild(opt);
  }
  select.onchange = () => renderForm(server);
  if (state.tools[server].length) renderForm(server);
}

function renderForm(server) {
  const tool = state.tools[server].find((t) => t.name === document.getElementById(`${server}-tool-select`).value);
  document.getElementById(`${server}-tool-desc`).textContent = tool?.description || "";
  const container = document.getElementById(`${server}-form`);
  container.innerHTML = "";
  if (!tool) return;

  const schema = tool.inputSchema || {};
  const props = schema.properties || {};
  const required = new Set(schema.required || []);

  for (const [name, propSchema] of Object.entries(props)) {
    const row = document.createElement("div");
    row.className = "field-row";
    const isReq = required.has(name);
    row.innerHTML = `<label>${name}${isReq ? '<span class="req"> *</span>' : ""} <span class="hint">(${describeType(propSchema)})</span></label>`;

    let input;
    if (propSchema.enum) {
      input = document.createElement("select");
      for (const v of propSchema.enum) {
        const opt = document.createElement("option");
        opt.value = v;
        opt.textContent = v;
        input.appendChild(opt);
      }
    } else if (propSchema.type === "boolean") {
      input = document.createElement("select");
      ["", "true", "false"].forEach((v) => {
        const opt = document.createElement("option");
        opt.value = v;
        opt.textContent = v || "(未設定)";
        input.appendChild(opt);
      });
    } else if (propSchema.type === "number" || propSchema.type === "integer") {
      input = document.createElement("input");
      input.type = "number";
    } else if (propSchema.type === "array" || propSchema.type === "object") {
      input = document.createElement("textarea");
      input.placeholder = propSchema.type === "array" ? 'JSON 陣列，例如 ["a","b"]' : "JSON 物件";
    } else {
      input = document.createElement("input");
      input.type = "text";
      if (propSchema.description) input.placeholder = propSchema.description;
    }
    input.dataset.field = name;
    input.dataset.schemaType = propSchema.type || "";
    row.appendChild(input);
    if (propSchema.description) {
      const desc = document.createElement("div");
      desc.className = "hint";
      desc.textContent = propSchema.description;
      row.appendChild(desc);
    }
    container.appendChild(row);
  }
}

function describeType(schema) {
  if (schema.enum) return `enum: ${schema.enum.join("|")}`;
  return schema.type || "any";
}

function collectArgs(server) {
  const container = document.getElementById(`${server}-form`);
  const args = {};
  for (const input of container.querySelectorAll("[data-field]")) {
    const name = input.dataset.field;
    const type = input.dataset.schemaType;
    const raw = input.value;
    if (raw === "" || raw === undefined) continue;
    if (type === "number" || type === "integer") args[name] = Number(raw);
    else if (type === "boolean") args[name] = raw === "true";
    else if (type === "array" || type === "object") {
      try {
        args[name] = JSON.parse(raw);
      } catch (e) {
        throw new Error(`欄位 "${name}" 不是合法的 JSON：${e.message}`);
      }
    } else args[name] = raw;
  }
  return args;
}

async function callTool(server, tool, args) {
  const res = await fetch("/api/call", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ server, tool, args }),
  });
  const data = await res.json();
  return { ok: res.ok, data };
}

function renderResult(server, payload) {
  const el = document.getElementById(`${server}-result`);
  el.innerHTML = "";
  if (payload.error) {
    el.innerHTML = `<div class="error">${escapeHtml(payload.error)}</div>`;
    return;
  }
  const content = payload.content || [];
  if (!content.length) {
    el.textContent = JSON.stringify(payload, null, 2);
    return;
  }
  for (const item of content) {
    if (item.type === "text") {
      const pre = document.createElement("div");
      pre.textContent = item.text;
      el.appendChild(pre);
    } else if (item.type === "image") {
      const img = document.createElement("img");
      img.src = `data:${item.mimeType || "image/png"};base64,${item.data}`;
      el.appendChild(img);
    } else {
      const pre = document.createElement("pre");
      pre.textContent = JSON.stringify(item, null, 2);
      el.appendChild(pre);
    }
  }
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

async function runTool(server) {
  const toolName = document.getElementById(`${server}-tool-select`).value;
  const resultEl = document.getElementById(`${server}-result`);
  try {
    const args = collectArgs(server);
    resultEl.textContent = "執行中…";
    const { data } = await callTool(server, toolName, args);
    renderResult(server, data);
  } catch (err) {
    resultEl.innerHTML = `<div class="error">${escapeHtml(err.message)}</div>`;
  }
}

// --- wiring ------------------------------------------------------------

document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add("active");
  });
});

document.getElementById("rstats-run-btn").addEventListener("click", () => runTool("rstats"));
document.getElementById("ena-run-btn").addEventListener("click", () => runTool("ena"));

document.querySelectorAll(".quick-btn").forEach((btn) => {
  btn.addEventListener("click", async () => {
    const { server, tool } = btn.dataset;
    document.getElementById(`${server}-tool-select`).value = tool;
    renderForm(server);
    await runTool(server);
  });
});

document.getElementById("upload-btn").addEventListener("click", async () => {
  const fileInput = document.getElementById("csv-file");
  const resultEl = document.getElementById("upload-result");
  if (!fileInput.files.length) {
    resultEl.textContent = "請先選擇檔案";
    return;
  }
  const form = new FormData();
  form.append("file", fileInput.files[0]);
  resultEl.textContent = "上傳中…";
  const res = await fetch("/api/upload", { method: "POST", body: form });
  const data = await res.json();
  resultEl.textContent = res.ok ? `已上傳：${data.filename}` : `錯誤：${data.error}`;
});

refreshStatus();
loadTools();
setInterval(refreshStatus, 5000);
