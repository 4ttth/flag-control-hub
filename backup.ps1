# Copy all CTF Hub data (database, files, notes, tool output) out of the Docker volume.
#   powershell -ExecutionPolicy Bypass -File backup.ps1
# Creates .\backup-<timestamp>\data. Binary data is copied by Docker directly, never piped through PowerShell.

Set-Location -Path $PSScriptRoot

$running = (docker compose ps --status running --services 2>$null) -contains 'hub'
if (-not $running) {
  Write-Host 'The hub container is not running. Start it first (start.ps1).' -ForegroundColor Red
  exit 1
}

$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$dest = Join-Path $PSScriptRoot "backup-$stamp"
New-Item -ItemType Directory -Path $dest | Out-Null

Write-Host '==> Writing a consistent database snapshot' -ForegroundColor Cyan
docker compose exec -T hub node server/backup.js
if ($LASTEXITCODE -ne 0) { Write-Host '    Snapshot failed; copying the live database files anyway.' -ForegroundColor Yellow }

Write-Host "==> Copying /data to $dest" -ForegroundColor Cyan
docker compose cp hub:/data "$dest"
if ($LASTEXITCODE -ne 0) {
  Write-Host 'Copy failed.' -ForegroundColor Red
  exit 1
}

$size = (Get-ChildItem -Path $dest -Recurse -File | Measure-Object -Property Length -Sum).Sum
Write-Host ("Done: {0} ({1:N1} MB)" -f $dest, ($size / 1MB)) -ForegroundColor Green
Write-Host 'data\hub-snapshot.db is the consistent copy of the database. To restore, see README.md, section "Backups".'
