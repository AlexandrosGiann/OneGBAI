---
name: tiny-model-scout
description: Finds new and recent AI models (LLMs, vision, speech, embeddings, OCR, TTS, classifiers) that can run on devices with less than 1 GB of memory, by searching Ollama, Hugging Face and YouTube. Checks why each model is worth using, suggests concrete ways to use it, lists the formats it is available in (GGUF, ONNX, safetensors, MLX, TFLite, ...), and asks the user whether to convert or port it to pure JavaScript, pure Rust or another target. Use when the user asks for tiny / small / edge / on-device / under-1GB / Raspberry Pi / phone / browser models, "what new small models came out", or wants to port a small model to JS, Rust, WASM, C or mobile.
---

# Tiny Model Scout

Goal: find **recent** models that genuinely fit in **< 1 GB** (weights + runtime), judge them honestly, propose uses, map their available formats, and offer to port them.

Reply in the user's language (e.g. Greek if they write in Greek). Keep model names, tags and commands in their original form.

## Workflow

Follow these steps in order. Do not skip step 6 — always ask before converting.

### 1. Clarify the scope (only if unclear)
Defaults if the user does not say: last **60 days**, budget **1024 MB**, any task. Ask only when it really changes the search, e.g. "text, vision, speech or embeddings?" or "phone, browser, microcontroller or Raspberry Pi?".

### 2. Search the three sources
Run the bundled zero-dependency scanner first (Node.js 18+). Paths are relative to this skill's folder:

```bash
node scripts/scout.mjs                                   # all sources, last 60 days
node scripts/scout.mjs --source hf --query embedding     # narrow by task/keyword
node scripts/scout.mjs --source ollama --query vision
node scripts/scout.mjs --days 30 --budget-mb 512 --json  # stricter, machine-readable
```

Then go deeper with whatever web tools you have (web search, web fetch, a browser). See [references/sources.md](references/sources.md) for exact URLs, API parameters and what to look for on each site. Minimum coverage:

- **Hugging Face** — trending + newest models, filtered by parameter count; check model cards of the top candidates.
- **Ollama** — `ollama.com/search?o=newest` and the model's tags page for sizes like `135m`, `270m`, `0.6b`, `1b`.
- **YouTube** — recent videos (weeks, not years) that review or benchmark tiny models; use them as signals of real-world quality and to discover models the other two lists miss. Never treat a video as proof on its own; confirm on HF/Ollama.

If the script fails (site markup changed, network error), fall back to the manual queries in `references/sources.md` and tell the user which source could not be checked.

### 3. Verify it really fits in < 1 GB
For each candidate compute the memory, do not trust names like "Mini" or "Tiny":

`weights_MB ≈ params × bytes_per_param / 1,048,576` and keep **~200 MB** for runtime, KV cache and activations.

| Format | bytes/param | max params for < 1 GB total |
|---|---|---|
| FP32 | 4.0 | ~210 M |
| FP16 / BF16 | 2.0 | ~430 M |
| Q8_0 / INT8 | ~1.07 | ~800 M |
| Q6_K | ~0.82 | ~1.05 B |
| Q5_K_M | ~0.71 | ~1.2 B |
| Q4_K_M | ~0.60 | ~1.4 B |
| Q3_K_M / Q2_K | ~0.49 / ~0.42 | ~1.75 B / ~2 B (quality drops a lot) |

Also check: context length (long contexts blow up KV cache), MoE "active vs total" parameters (memory needs the **total**), and whether the actual file sizes on the Files tab / Ollama tags page match the estimate. Mark anything above Q4 as "fits, but quality risk".

### 4. Check the reasons to use it
For each shortlisted model (aim for 5–10, newest and most relevant first), answer with evidence from the model card, benchmarks, or videos. Use the checklist in [references/evaluation.md](references/evaluation.md):
- What is it good at, with numbers if the card has them, vs. a well-known baseline of similar size.
- License (commercial use allowed?), languages supported (mention Greek support when the user writes Greek), modalities, context length.
- Red flags: no model card, 0 downloads, "uncensored"/merged/re-uploaded without source, unclear license, benchmark claims with no eval details.

### 5. Suggest how to use it
Give 2–4 concrete, realistic uses per model, matched to its size and task (e.g. offline autocomplete, intent classification, on-device OCR, RAG embeddings on a phone, voice commands on a Raspberry Pi, browser extension summariser). Include the one-line way to try it, e.g. `ollama run <name>:<tag>` or a `transformers.js` / `llama.cpp` snippet.

### 6. Report the formats and ASK about conversion
For each model list the formats that already exist (search HF for `<model> GGUF`, `<model> ONNX`, `<model> MLX`, `onnx-community/<model>`, `Xenova/<model>`, `litert-community`, `mlc-ai`). Present a compact table:

| Model | Params | Fits as | Task | License | Formats available | Try it |
|---|---|---|---|---|---|---|

Then **ask the user** (do not start converting on your own):

> Do you want me to convert / port one of these models? Options:
> 1. **Pure JavaScript** (no native deps; runs in browser / Node / Deno / Bun)
> 2. **Pure Rust** (no C/C++ deps; single static binary, WASM possible)
> 3. **Other**: WebGPU via transformers.js/ONNX, WASM, C / llama.cpp GGUF, ONNX, TFLite/LiteRT (Android), Core ML (iOS), MLX (Apple Silicon), ExecuTorch, microcontroller (TFLM)
> Which model and which target?

Ask with the platform's question tool if one exists (e.g. AskUserQuestion), otherwise as a plain message, and wait for the answer.

### 7. If the user says yes — convert or port
Follow [references/conversion.md](references/conversion.md). In short:
- Prefer an **existing** converted artifact over converting yourself.
- "Pure JS" / "pure Rust" means re-implementing the forward pass and tokenizer in that language and loading weights from safetensors/GGUF — no Python at runtime, no native bindings. Start from the model's `config.json` and architecture, write the smallest working version, verify outputs token-by-token against the reference implementation, then optimise (quantised matmul, SIMD/WASM, WebGPU).
- Always verify: same tokens for the same prompt (greedy decoding) as the reference, peak RAM under the budget, and report tokens/sec.

## Output rules
- Lead with the shortlist table, then short per-model notes, then the conversion question.
- Link every model to its source page. Give dates (created / updated) so the user sees how new it is.
- Say clearly what you could not verify (e.g. "YouTube blocked", "no benchmark on the card").
- Never invent model names, sizes or scores; if a number is an estimate, label it as such.
