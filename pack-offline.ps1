# Save the built CTF Hub images to a .tar so another machine can run them with no internet.
#   powershell -ExecutionPolicy Bypass -File pack-offline.ps1
# On the other machine (Docker Desktop installed, this folder copied over):
#   docker load -i ctf-hub-images.tar
#   powershell -ExecutionPolicy Bypass -File start.ps1 -NoBuild

param([string]$Output = 'ctf-hub-images.tar')

Set-Location -Path $PSScriptRoot
$images = @('ctf-hub-hub:latest', 'ctf-hub-toolbox:latest')

$old = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
$missing = @($images | Where-Object { docker image inspect $_ *> $null; $LASTEXITCODE -ne 0 })
$ErrorActionPreference = $old

if ($missing) {
  Write-Host "==> Building missing images: $($missing -join ', ')" -ForegroundColor Cyan
  docker compose build
  if ($LASTEXITCODE -ne 0) { Write-Host 'Build failed.' -ForegroundColor Red; exit 1 }
}

Write-Host "==> Saving $($images -join ', ') to $Output (several GB, takes a few minutes)" -ForegroundColor Cyan
docker save -o $Output @images
if ($LASTEXITCODE -ne 0) { Write-Host 'docker save failed.' -ForegroundColor Red; exit 1 }

$size = (Get-Item $Output).Length
Write-Host ("Done: {0} ({1:N1} GB)" -f (Resolve-Path $Output), ($size / 1GB)) -ForegroundColor Green
Write-Host 'Copy this folder (with the .tar) to the other machine, then run there:'
Write-Host "  docker load -i $Output"
Write-Host '  powershell -ExecutionPolicy Bypass -File start.ps1 -NoBuild'
