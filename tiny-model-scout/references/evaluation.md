# Evaluation checklist (why use this model?)

Answer each point briefly per model. Write "unknown" instead of guessing.

## Fit
- Parameter count (total, not "active" for MoE) and the best format that fits under the budget.
- Real file size of that format (from HF tree or Ollama tags page).
- Default / max context length and the KV-cache cost at the context you suggest.
- Runs on CPU only? Needs GPU/NPU/WebGPU for usable speed?

## Quality
- Benchmarks on the card (MMLU, GSM8K, IFEval, HumanEval, MTEB, WER, CER, MOS, ...) and the comparison baseline of similar size.
- Independent evidence: leaderboards, YouTube tests, community posts. Note the device and quantisation used.
- Languages: list them; mention explicitly whether Greek (or the user's language) is supported.
- Specialisation: general chat vs. a narrow task (OCR, intent classification, TTS, embeddings). Narrow tiny models are often far better than tiny general chat models.

## Trust & legal
- License and whether commercial use is allowed (Apache-2.0, MIT, Llama/Gemma-style custom, CC-BY-NC, "other").
- Original author vs. re-upload / merge / "uncensored" variant. Prefer the original org.
- Model card completeness, training data notes, known limitations.
- Downloads/likes and age: a day-old repo with 0 downloads is a lead, not a recommendation.

## Practical
- Supported runtimes today: Ollama, llama.cpp, transformers.js, ONNX Runtime (web/mobile), MLX, LiteRT, Core ML, ExecuTorch, candle/burn (Rust).
- Tool calling / JSON mode / structured output support.
- Speed reported (tokens/sec on which device).

## Verdict line (one sentence per model)
"Use it for X on Y device because Z; avoid it for W."
