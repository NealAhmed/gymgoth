# Registers a per-user scheduled task that runs scripts/dev-server.ps1 hidden at logon, and starts it now.
# Remove with:  Unregister-ScheduledTask -TaskName "Gym Goth Dev Server" -Confirm:$false
$script = Join-Path $PSScriptRoot "dev-server.ps1"
$action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$script`""
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit ([TimeSpan]::Zero) `
  -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1) -MultipleInstances IgnoreNew
Register-ScheduledTask -TaskName "Gym Goth Dev Server" -Action $action -Trigger $trigger -Settings $settings `
  -Description "Keeps the Gym Goth Next.js dev server running on http://localhost:3000" -Force | Out-Null
Start-ScheduledTask -TaskName "Gym Goth Dev Server"
"Installed and started. Logs: $(Join-Path (Split-Path -Parent $PSScriptRoot) 'logs\dev-server.log')"
