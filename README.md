# OneGBAI — Tiny Model Scout skill

An agent skill for **Claude Code** and **OpenAI Codex** that finds new AI models able to run on devices with **less than 1 GB** of memory.

**Ελληνικά:** Ένα skill για Claude Code και OpenAI Codex που ψάχνει στο Ollama, στο Hugging Face και στο YouTube για νέα μοντέλα AI που χωράνε σε συσκευές με λιγότερο από 1 GB μνήμη, ελέγχει γιατί αξίζει να χρησιμοποιηθούν, προτείνει χρήσεις, βρίσκει σε ποιες μορφές υπάρχουν (GGUF, ONNX, safetensors, MLX, TFLite…) και ρωτάει τον χρήστη αν θέλει μετατροπή σε Pure JavaScript, Pure Rust ή άλλη μορφή.

## What it does
1. Searches **Hugging Face** (API), **Ollama** (newest models) and **YouTube** (recent videos) for small models.
2. Checks they really fit in < 1 GB (params × bytes per weight + runtime overhead).
3. Evaluates why to use each one (benchmarks, license, languages, red flags).
4. Suggests concrete uses and a one-line way to try each model.
5. Lists the formats each model already exists in.
6. **Asks** whether you want it converted/ported to pure JavaScript, pure Rust or another target (WebGPU, WASM, GGUF, ONNX, LiteRT, Core ML, MLX…), and then guides the conversion and verifies it.

## Install

### Windows (PowerShell)
```powershell
git clone https://github.com/AlexandrosGiann/OneGBAI.git
cd OneGBAI
./install.ps1
```

### macOS / Linux
```bash
git clone https://github.com/AlexandrosGiann/OneGBAI.git
cd OneGBAI
./install.sh
```

The installer copies `tiny-model-scout/` to:
- Claude Code: `~/.claude/skills/tiny-model-scout`
- OpenAI Codex: `~/.codex/skills/tiny-model-scout` (and `~/.agents/skills/tiny-model-scout`)

Manual install: copy the `tiny-model-scout` folder into one of those directories, or into a project's `.claude/skills/` or `.agents/skills/` folder.

## Use
Ask the agent in plain language, e.g.
- "Find new models under 1 GB that I can run on a Raspberry Pi"
- "Βρες μου καινούργια μικρά μοντέλα κάτω από 1 GB για OCR"
- In Claude Code you can also type `/tiny-model-scout`; in Codex, `$tiny-model-scout`.

Run the scanner on its own (Node.js 18+, no dependencies):
```bash
node tiny-model-scout/scripts/scout.mjs --days 30 --query embedding
node tiny-model-scout/scripts/scout.mjs --source ollama --budget-mb 512
node tiny-model-scout/scripts/scout.mjs --json > results.json
```

## Layout
```
tiny-model-scout/
├── SKILL.md                 # the workflow the agent follows
├── scripts/scout.mjs        # zero-dependency scanner (HF API, Ollama, YouTube)
└── references/
    ├── sources.md           # URLs, API parameters, search tips
    ├── evaluation.md        # "why use it" checklist
    └── conversion.md        # pure JS / pure Rust / other ports + verification
```

## Notes
- Ollama and YouTube have no official search API; the scanner parses their HTML and may need updates when the sites change. The skill tells the agent to fall back to manual web search in that case.
- Size estimates are approximations; the skill asks the agent to confirm real file sizes.

## License
MIT
