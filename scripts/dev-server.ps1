# Keeps the Gym Goth dev server running on http://localhost:3000.
# Started at logon by the "Gym Goth Dev Server" scheduled task (see scripts/install-dev-server.ps1).
# Restarts `npm run dev` if it exits. Output goes to logs/dev-server.log.
$ErrorActionPreference = "Continue"
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
$env:Path = [System.Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path", "User")
New-Item -ItemType Directory -Force (Join-Path $root "logs") | Out-Null
$log = Join-Path $root "logs/dev-server.log"

# Watchdog: after Docker restarts, Docker Desktop sometimes stops forwarding port 54321 to the Supabase
# gateway (kong) even though the container is healthy, so every sign-in fails. Restarting kong fixes it.
Start-Job -Name "supabase-watchdog" -ArgumentList $log -ScriptBlock {
  param($log)
  $fails = 0
  while ($true) {
    Start-Sleep -Seconds 60
    try { Invoke-WebRequest -UseBasicParsing -TimeoutSec 5 "http://127.0.0.1:54321/auth/v1/health" | Out-Null; $fails = 0; continue } catch { $fails++ }
    $kong = docker ps --filter "name=supabase_kong" --filter "status=running" --format "{{.Names}}" 2>$null | Select-Object -First 1
    if ($fails -ge 2 -and $kong) {
      "[$(Get-Date -Format s)] watchdog: Supabase unreachable on :54321, restarting $kong" | Out-File -Append -Encoding utf8 $log
      docker restart $kong | Out-Null
      $fails = 0
    }
  }
} | Out-Null

while ($true) {
  # Don't start a second copy if something already serves port 3000
  if (Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue) {
    Start-Sleep -Seconds 30
    continue
  }
  # Wait for Docker/Supabase after a reboot (the app needs the database)
  for ($i = 0; $i -lt 60; $i++) {
    try { Invoke-WebRequest -UseBasicParsing -TimeoutSec 3 "http://127.0.0.1:54321/auth/v1/health" | Out-Null; break } catch { Start-Sleep -Seconds 5 }
  }
  "[$(Get-Date -Format s)] starting npm run dev" | Out-File -Append -Encoding utf8 $log
  if ((Test-Path $log) -and (Get-Item $log).Length -gt 5MB) { Move-Item -Force $log "$log.old" }
  cmd /c "npm run dev >> `"$log`" 2>&1"
  "[$(Get-Date -Format s)] dev server exited ($LASTEXITCODE); restarting in 5s" | Out-File -Append -Encoding utf8 $log
  Start-Sleep -Seconds 5
}
