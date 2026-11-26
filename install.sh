#!/usr/bin/env sh
# Installs the tiny-model-scout skill for Claude Code and OpenAI Codex (user scope).
set -e
SRC="$(cd "$(dirname "$0")" && pwd)/tiny-model-scout"
for T in "$HOME/.claude/skills" "$HOME/.codex/skills" "$HOME/.agents/skills"; do
  mkdir -p "$T"
  rm -rf "$T/tiny-model-scout"
  cp -R "$SRC" "$T/tiny-model-scout"
  echo "Installed -> $T/tiny-model-scout"
done
echo "Done. Restart Claude Code / Codex to load the skill."
