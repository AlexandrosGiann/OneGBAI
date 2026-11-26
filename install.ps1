# Installs the tiny-model-scout skill for Claude Code and OpenAI Codex (user scope).
$ErrorActionPreference = "Stop"
$src = Join-Path $PSScriptRoot "tiny-model-scout"
$targets = @(
  (Join-Path $HOME ".claude\skills"),
  (Join-Path $HOME ".codex\skills"),
  (Join-Path $HOME ".agents\skills")
)
foreach ($t in $targets) {
  New-Item -ItemType Directory -Force -Path $t | Out-Null
  $dest = Join-Path $t "tiny-model-scout"
  if (Test-Path $dest) { Remove-Item -Recurse -Force $dest }
  Copy-Item -Recurse $src $dest
  Write-Host "Installed -> $dest"
}
Write-Host "Done. Restart Claude Code / Codex to load the skill."
