# Conversion & porting guide

Only start after the user chose a model **and** a target.

## 0. Check for an existing artifact first
| Target | Look for |
|---|---|
| Browser / Node (WebGPU, WASM) | `onnx-community/<model>` or `Xenova/<model>` (works with `@huggingface/transformers`), WebLLM/MLC builds (`mlc-ai/<model>-MLC`) |
| llama.cpp / Ollama | `<org>/<model>-GGUF` (bartowski, unsloth, lmstudio-community) |
| Apple | `mlx-community/<model>`, Core ML repos |
| Android | `litert-community/<model>` (`.tflite` / `.task`), ExecuTorch `.pte` |
| Rust | Does `candle-transformers` or `burn` already implement the architecture? |

If one exists, show how to run it and ask whether a full port is still wanted.

## 1. Standard conversions (tools)
- HF → GGUF: `python convert_hf_to_gguf.py <model_dir> --outtype f16` then `llama-quantize model-f16.gguf model-Q4_K_M.gguf Q4_K_M` (llama.cpp repo).
- HF → ONNX: `optimum-cli export onnx --model <id> out/` ; quantise with `onnxruntime.quantization.quantize_dynamic` (int8) or the transformers.js `scripts/convert.py --quantize`.
- HF → MLX: `mlx_lm.convert --hf-path <id> -q`.
- HF → LiteRT: `ai-edge-torch` generative examples; → Core ML: `coremltools`; → ExecuTorch: `optimum-executorch`.
- GGUF → Ollama: `Modelfile` with `FROM ./model.gguf`, then `ollama create <name> -f Modelfile`.

## 2. Pure JavaScript port (no native deps)
Target: one ES module that runs in browser, Node, Deno and Bun.
1. Read `config.json`, identify the architecture (e.g. Llama/Qwen/Gemma-style decoder, BERT encoder, Whisper enc-dec).
2. Tokenizer: implement from `tokenizer.json` (BPE / SentencePiece-unigram / WordPiece) including pre-tokenizer regex, normaliser, special tokens and chat template.
3. Weights: parse safetensors (8-byte header length + JSON header + raw tensors) or GGUF (header, KV metadata, tensor infos, aligned data) with `DataView`/typed arrays. Load via `fetch` + `ArrayBuffer` streaming, or `fs` in Node.
4. Kernels: matmul, RMSNorm/LayerNorm, RoPE, softmax, SiLU/GELU, attention with KV cache. Start in `Float32Array`; then add dequant-on-the-fly for Q8_0/Q4_0/Q4_K blocks to stay under 1 GB.
5. Speed-ups (optional, still "pure" web platform): Web Workers, WASM SIMD (hand-written `.wat` or compiled from the Rust port), WebGPU compute shaders (WGSL).
6. Package: `npm` package + a minimal HTML demo + a CLI.

## 3. Pure Rust port (no C/C++ deps)
1. Crates allowed: `safetensors`, `half`, `memmap2`, `rayon`, `serde_json`, optional `tokenizers` (pure Rust); or build on `candle-core` / `burn` if the user accepts those.
2. Same order as JS: config → tokenizer → weight loader (mmap) → kernels → generation loop with KV cache → sampling (greedy, temperature, top-k/top-p).
3. Quantised kernels for Q8_0/Q4 blocks with SIMD (`std::simd` or `wide`), parallel matmul with `rayon`.
4. Targets: native static binary (`--release`, `lto = true`), `wasm32-unknown-unknown` + `wasm-bindgen` for browser, `aarch64` for Raspberry Pi / Android.

## 4. Verification (mandatory for any port)
- Same prompt, greedy decoding, compare first 32 tokens to the reference (transformers or llama.cpp). Must match; for quantised weights allow small logit drift but tokens should mostly match.
- Compare logits of the first step: max abs diff < 1e-3 (fp32) or report the drift for quantised.
- Measure peak RAM (must be under the budget), load time and tokens/sec on the target device.
- Respect the model license: keep the LICENSE / attribution and the model card's use restrictions in the ported package.
