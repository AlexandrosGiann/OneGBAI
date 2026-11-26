#!/usr/bin/env node
// tiny-model-scout: find recent AI models that fit on devices with < 1 GB of memory.
// Zero dependencies. Requires Node.js 18+ (global fetch).
//
// Usage:
//   node scout.mjs [--source hf,ollama,youtube] [--query "text"] [--days 60]
//                  [--limit 30] [--budget-mb 1024] [--json]
//
// Examples:
//   node scout.mjs                                  # all sources, last 60 days
//   node scout.mjs --source hf --query embedding    # small embedding models on HF
//   node scout.mjs --source ollama --query vision
//   node scout.mjs --json > results.json

const args = parseArgs(process.argv.slice(2));
const SOURCES = (args.source || "hf,ollama,youtube").split(",").map((s) => s.trim());
const QUERY = args.query || "";
const DAYS = Number(args.days || 60);
const LIMIT = Number(args.limit || 30);
const BUDGET_MB = Number(args["budget-mb"] || 1024);
const AS_JSON = Boolean(args.json);
const UA = "Mozilla/5.0 (compatible; tiny-model-scout/1.0)";

// Approximate bytes per parameter for common weight formats.
const BYTES_PER_PARAM = {
  fp32: 4,
  "fp16/bf16": 2,
  int8_q8_0: 1.07,
  q6_k: 0.82,
  q5_k_m: 0.71,
  q4_k_m: 0.6,
  q4_0: 0.56,
  q3_k_m: 0.49,
  q2_k: 0.42,
};
// Runtime overhead (KV cache, activations, runtime itself) we reserve from the budget.
const OVERHEAD_MB = 200;

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) continue;
    const key = a.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith("--")) out[key] = true;
    else { out[key] = next; i++; }
  }
  return out;
}

async function get(url, type = "json") {
  const res = await fetch(url, { headers: { "User-Agent": UA, "Accept-Language": "en" } });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url}`);
  return type === "json" ? res.json() : res.text();
}

function parseParamString(s) {
  // "135m" -> 135e6, "0.5b" -> 5e8, "1.7B" -> 1.7e9
  const m = String(s).trim().toLowerCase().match(/^([\d.]+)\s*([kmbt])$/);
  if (!m) return null;
  const mult = { k: 1e3, m: 1e6, b: 1e9, t: 1e12 }[m[2]];
  return Number(m[1]) * mult;
}

function fitReport(params) {
  if (!params) return { fits: "unknown", formats: {} };
  const usable = BUDGET_MB - OVERHEAD_MB;
  const formats = {};
  let best = null;
  for (const [fmt, bpp] of Object.entries(BYTES_PER_PARAM)) {
    const mb = Math.round((params * bpp) / 1048576);
    formats[fmt] = mb;
    if (mb <= usable && !best) best = fmt; // first (= highest precision) that fits
  }
  return { fits: best ? "yes" : "no", bestFormat: best, formats };
}

function fmtParams(p) {
  if (!p) return "?";
  return p >= 1e9 ? `${(p / 1e9).toFixed(2)}B` : `${Math.round(p / 1e6)}M`;
}

const cutoff = Date.now() - DAYS * 86400000;

// ---------------- Hugging Face ----------------
async function scoutHF() {
  const expand = ["safetensors", "gguf", "createdAt", "lastModified", "downloads", "likes", "pipeline_tag", "tags", "library_name"]
    .map((e) => `expand[]=${e}`).join("&");
  const q = QUERY ? `&search=${encodeURIComponent(QUERY)}` : "";
  // Fetch a wider pool sorted by recency, then filter locally by parameter count.
  // Two pools: trending (what people actually use right now) + newest (brand-new uploads).
  const base = `https://huggingface.co/api/models?limit=1000${q}&${expand}`;
  const pools = await Promise.all([
    get(`${base}&sort=trendingScore`),
    get(`${base}&sort=createdAt&direction=-1`),
  ]);
  const seen = new Set();
  const list = pools.flat().filter((m) => !seen.has(m.id) && seen.add(m.id));
  const out = [];
  for (const m of list) {
    const created = Date.parse(m.createdAt || 0);
    if (created < cutoff) continue;
    const params = m.safetensors?.total ?? m.gguf?.total ?? null;
    if (!params || params > 2.0e9) continue; // > 2B params cannot fit 1 GB even at 2-bit
    if (params < 1e6) continue; // skip toy/test repos
    const fit = fitReport(params);
    if (fit.fits !== "yes") continue;
    const tags = m.tags || [];
    out.push({
      source: "huggingface",
      id: m.id,
      url: `https://huggingface.co/${m.id}`,
      created: m.createdAt,
      params,
      task: m.pipeline_tag || null,
      library: m.library_name || null,
      downloads: m.downloads ?? 0,
      likes: m.likes ?? 0,
      availableFormats: detectFormatsFromTags(tags, m),
      license: (tags.find((t) => t.startsWith("license:")) || "").replace("license:", "") || null,
      fit,
    });
  }
  // Rank: recent + popular. Popularity dominates noise from empty test uploads.
  out.sort((a, b) => (b.likes * 10 + b.downloads) - (a.likes * 10 + a.downloads));
  return out.slice(0, LIMIT);
}

function detectFormatsFromTags(tags, m) {
  const f = new Set();
  const t = tags.map((x) => x.toLowerCase());
  if (m.gguf || t.includes("gguf")) f.add("GGUF");
  if (m.safetensors || t.includes("safetensors")) f.add("safetensors");
  if (t.includes("onnx")) f.add("ONNX");
  if (t.includes("transformers.js")) f.add("transformers.js (ONNX/WebGPU)");
  if (t.includes("mlx")) f.add("MLX");
  if (t.includes("tflite") || t.includes("litert")) f.add("TFLite/LiteRT");
  if (t.includes("pytorch")) f.add("PyTorch");
  if (t.includes("coreml")) f.add("CoreML");
  if (t.includes("openvino")) f.add("OpenVINO");
  if (t.includes("executorch")) f.add("ExecuTorch");
  if (t.includes("mlc-llm") || t.includes("mlc")) f.add("MLC");
  return [...f];
}

// ---------------- Ollama ----------------
async function scoutOllama() {
  const q = encodeURIComponent(QUERY);
  const html = await get(`https://ollama.com/search?q=${q}&o=newest`, "text");
  const out = [];
  // Markup changes from time to time, so parse loosely: one <li> per model with an /library/<name> link.
  const decode = (s) => s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
  const blocks = html.split(/<li[\s>]/).slice(1).filter((b) => b.includes("<h2"));
  for (const b of blocks) {
    // Official models: /library/<name>; community models: /<user>/<name>
    const path = (b.match(/<a href="\/([^"]+)"/) || [])[1];
    if (!path) continue;
    const name = path.replace(/^library\//, "");
    if (!name) continue;
    const desc = decode((b.match(/<p[^>]*>([^<]+)</) || [])[1]?.trim() || "");
    // Size tags are lowercase (e.g. 270m, 1b, 0.6b); download counts use uppercase (29.9M).
    const sizes = [...new Set([...b.matchAll(/>\s*(\d+(?:\.\d+)?[mb])\s*</g)].map((x) => x[1]))];
    const KNOWN_CAPS = ["tools", "vision", "thinking", "embedding", "audio", "cloud", "code"];
    const caps = [...b.matchAll(/>\s*([a-z]+)\s*<\/span>/g)].map((x) => x[1]).filter((c) => KNOWN_CAPS.includes(c));
    const updated = (b.match(/title="Updated ([^"]+)"/) || [])[1] || "";
    const pulls = (b.match(/title="([\d,]+) downloads"/) || [])[1] || "";
    const small = sizes
      .map((s) => ({ tag: s, params: parseParamString(s) }))
      .filter((s) => s.params && fitReport(s.params).fits === "yes");
    if (!small.length) continue;
    out.push({
      source: "ollama",
      id: name,
      url: `https://ollama.com/${path}`,
      updated,
      pulls,
      description: desc,
      capabilities: caps,
      smallTags: small.map((s) => ({ tag: `${name}:${s.tag}`, params: s.params, fit: fitReport(s.params) })),
      availableFormats: ["GGUF (Ollama blob)"],
    });
    if (out.length >= LIMIT) break;
  }
  return out;
}

// ---------------- YouTube ----------------
async function scoutYouTube() {
  const query = QUERY ? `${QUERY} small model run locally` : "tiny AI model runs on phone Raspberry Pi";
  // sp=CAI%3D => sort by upload date
  const html = await get(`https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&sp=CAI%3D`, "text");
  const m = html.match(/var ytInitialData = (\{.*?\});<\/script>/s);
  if (!m) return [];
  let data;
  try { data = JSON.parse(m[1]); } catch { return []; }
  const out = [];
  const walk = (node) => {
    if (!node || typeof node !== "object" || out.length >= 60) return;
    if (node.videoRenderer) {
      const v = node.videoRenderer;
      out.push({
        source: "youtube",
        id: v.videoId,
        url: `https://www.youtube.com/watch?v=${v.videoId}`,
        title: v.title?.runs?.map((r) => r.text).join("") || "",
        channel: v.ownerText?.runs?.[0]?.text || "",
        published: v.publishedTimeText?.simpleText || "",
        views: v.viewCountText?.simpleText || "",
      });
      return;
    }
    for (const k in node) walk(node[k]);
  };
  walk(data);
  // YouTube ignores sort params for non-JS clients, so filter/sort by the relative age text ourselves.
  const maxDays = Math.max(DAYS, 120);
  const dated = out.map((v) => ({ ...v, ageDays: ageToDays(v.published) })).sort((a, b) => a.ageDays - b.ageDays);
  const recent = dated.filter((v) => v.ageDays <= maxDays);
  // If nothing is recent enough, still return the freshest few so the agent has something to check.
  return (recent.length ? recent : dated).slice(0, LIMIT);
}

function ageToDays(txt) {
  // "3 days ago", "2 weeks ago", "4mo ago", "1y ago", "Streamed 5 hours ago"
  const m = String(txt).toLowerCase().match(/(\d+)\s*(second|minute|min|hour|h|day|d|week|w|month|mo|year|y)/);
  if (!m) return 9999;
  const n = Number(m[1]);
  const u = m[2];
  if (["second", "minute", "min", "hour", "h"].includes(u)) return 0;
  if (["day", "d"].includes(u)) return n;
  if (["week", "w"].includes(u)) return n * 7;
  if (["month", "mo"].includes(u)) return n * 30;
  return n * 365;
}

// ---------------- main ----------------
const runners = { hf: scoutHF, huggingface: scoutHF, ollama: scoutOllama, youtube: scoutYouTube, yt: scoutYouTube };
const results = {};
const errors = {};
await Promise.all(SOURCES.map(async (s) => {
  const fn = runners[s];
  if (!fn) { errors[s] = "unknown source"; return; }
  try { results[s] = await fn(); } catch (e) { errors[s] = String(e.message || e); }
}));

const meta = { query: QUERY, days: DAYS, budgetMB: BUDGET_MB, overheadMB: OVERHEAD_MB, generated: new Date().toISOString() };

if (AS_JSON) {
  console.log(JSON.stringify({ meta, results, errors }, null, 2));
} else {
  console.log(`# tiny-model-scout  (budget ${BUDGET_MB} MB, ${OVERHEAD_MB} MB reserved for runtime, last ${DAYS} days, query="${QUERY}")\n`);
  for (const [src, items] of Object.entries(results)) {
    console.log(`## ${src} (${items.length})`);
    for (const it of items) {
      if (it.source === "huggingface") {
        console.log(`- ${it.id}  [${fmtParams(it.params)}] task=${it.task ?? "?"} lib=${it.library ?? "?"} ↓${it.downloads} ♥${it.likes} created=${it.created?.slice(0, 10)}`);
        console.log(`    best format that fits: ${it.fit.bestFormat} (~${it.fit.formats[it.fit.bestFormat]} MB) | formats: ${it.availableFormats.join(", ") || "?"} | license: ${it.license ?? "?"}`);
        console.log(`    ${it.url}`);
      } else if (it.source === "ollama") {
        console.log(`- ${it.id}  ${it.capabilities.length ? `[${it.capabilities.join(", ")}] ` : ""}updated ${it.updated} pulls ${it.pulls}`);
        console.log(`    ${it.description}`);
        console.log(`    small tags: ${it.smallTags.map((t) => `${t.tag} (${fmtParams(t.params)}, best=${t.fit.bestFormat})`).join("; ")}`);
        console.log(`    ${it.url}`);
      } else {
        console.log(`- ${it.title}  — ${it.channel} (${it.published}, ${it.views})`);
        console.log(`    ${it.url}`);
      }
    }
    console.log("");
  }
  for (const [src, err] of Object.entries(errors)) console.log(`! ${src}: ${err}`);
}
