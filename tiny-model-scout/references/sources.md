# Sources: where and how to search

## Hugging Face (best structured data)

Public JSON API, no key needed for reads.

- Trending: `https://huggingface.co/api/models?sort=trendingScore&limit=200&expand[]=safetensors&expand[]=gguf&expand[]=createdAt&expand[]=pipeline_tag&expand[]=downloads&expand[]=likes&expand[]=tags`
- Newest: same with `sort=createdAt&direction=-1`
- By keyword: add `&search=<text>` (e.g. `embedding`, `ocr`, `tts`, `vl`, `135M`)
- By task: add `&pipeline_tag=<task>` (`text-generation`, `feature-extraction`, `image-text-to-text`, `automatic-speech-recognition`, `text-to-speech`, `text-classification`, ...)
- By library/format: add `&library=gguf`, `&library=onnx`, `&library=transformers.js`, `&library=mlx`
- One model in detail: `https://huggingface.co/api/models/<org>/<name>?expand[]=safetensors&expand[]=gguf&expand[]=siblings&expand[]=cardData`
- File sizes: `https://huggingface.co/api/models/<org>/<name>/tree/main` (each entry has `size`)
- Website filter for small models: `https://huggingface.co/models?num_parameters=min:0,max:1B&sort=trending`
- Find other formats of the same model: search `<name> GGUF`, `<name> ONNX`, `<name> MLX`, and look at the "Quantizations" / "Finetunes" links in the model tree on the card. Good orgs for converted weights: `onnx-community`, `Xenova`, `bartowski`, `unsloth`, `lmstudio-community`, `mlx-community`, `litert-community`, `mlc-ai`.

Signals: `safetensors.total` = parameter count; `gguf.total` for GGUF repos; `trendingScore`, `likes`, `downloads`; `createdAt`; `license:` tag; model card benchmarks.

## Ollama

No official public search API; parse the HTML.

- Newest: `https://ollama.com/search?o=newest` (add `&q=<text>`; `&c=vision|tools|thinking|embedding|audio` filters by capability)
- Popular: `https://ollama.com/search` (default sort)
- One model's tags and real file sizes: `https://ollama.com/library/<name>/tags`
- Community models live at `https://ollama.com/<user>/<name>`
- Size tags look like `135m`, `270m`, `360m`, `0.6b`, `1b`, `1.5b`; download counts appear with uppercase `M`/`K` (e.g. `29.9M`) — don't confuse them.
- Models tagged `cloud` only run on Ollama's servers: exclude them.
- Try locally: `ollama run <name>:<tag>`; inspect: `ollama show <name>:<tag>` (quantisation, context length, license).

## YouTube

Use for discovery and real-world impressions, not as the source of truth.

- Search URL: `https://www.youtube.com/results?search_query=<query>` (the scanner reads `ytInitialData` from the HTML)
- Upload-date filters: `&sp=EgIIBA%3D%3D` (this month), `&sp=EgIIAw%3D%3D` (this week)
- Good queries: `tiny LLM raspberry pi`, `<model name> review`, `small language model on phone`, `run AI in browser webgpu`, `500MB model`, `SLM benchmark`, `on-device AI 2026`
- When a video names a model, look it up on HF/Ollama and verify size, license and date there.
- If you have a transcript tool, read the transcript for the actual test results (tokens/sec, device, quantisation).

## Extra sources (optional, if time allows)
- r/LocalLLaMA new posts, GitHub trending (`llama.cpp`, `transformers.js`, `candle`, `burn`), the Open LLM leaderboard / MTEB leaderboard (for embeddings), Kaggle Models.
