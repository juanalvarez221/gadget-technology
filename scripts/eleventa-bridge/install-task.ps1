#Requires -Version 5.1
<#
  Instala tarea cada N minutos (default 30) usando PowerShell 32-bit
  (Eleventa / Firebird 2.5 Win32).
#>

$ErrorActionPreference = "Stop"
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$SyncScript = Join-Path $ScriptDir "sync-eleventa.ps1"
$ConfigPath = Join-Path $ScriptDir "config.local.ps1"
$TaskName = "GadgetTechnology-EleventaSync"

if (-not (Test-Path $SyncScript)) {
  Write-Error "No encuentro sync-eleventa.ps1 en $ScriptDir"
}

$minutes = 30
if (Test-Path $ConfigPath) {
  . $ConfigPath
  if ($SyncIntervalMinutes -and [int]$SyncIntervalMinutes -ge 5) {
    $minutes = [int]$SyncIntervalMinutes
  }
}

# Prefer 32-bit PowerShell for Eleventa / FB 2.5 Win32 client.
$ps32 = "$env:SystemRoot\SysWOW64\WindowsPowerShell\v1.0\powershell.exe"
$ps64 = "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe"
$psExe = if (Test-Path $ps32) { $ps32 } else { $ps64 }

$action = New-ScheduledTaskAction `
  -Execute $psExe `
  -Argument "-NoProfile -ExecutionPolicy Bypass -File `"$SyncScript`""

$trigger = New-ScheduledTaskTrigger -Once -At (Get-Date).Date.AddMinutes(1) `
  -RepetitionInterval (New-TimeSpan -Minutes $minutes) `
  -RepetitionDuration (New-TimeSpan -Days 9999)

$settings = New-ScheduledTaskSettingsSet `
  -AllowStartIfOnBatteries `
  -DontStopIfGoingOnBatteries `
  -StartWhenAvailable `
  -MultipleInstances IgnoreNew

$principal = New-ScheduledTaskPrincipal `
  -UserId $env:USERNAME `
  -LogonType Interactive `
  -RunLevel Highest

Register-ScheduledTask `
  -TaskName $TaskName `
  -Action $action `
  -Trigger $trigger `
  -Settings $settings `
  -Principal $principal `
  -Force | Out-Null

Write-Host "Tarea instalada: $TaskName (cada $minutes min)"
Write-Host "PowerShell: $psExe"
Write-Host "Probar ahora:  Start-ScheduledTask -TaskName '$TaskName'"
Write-Host "Ver estado:    Get-ScheduledTask -TaskName '$TaskName' | Get-ScheduledTaskInfo"
Write-Host "Quitar:        Unregister-ScheduledTask -TaskName '$TaskName' -Confirm:`$false"
