#Requires -Version 5.1
<#
.SYNOPSIS
  Puente Eleventa -> Gadget Technology (VPS).

.DESCRIPTION
  Lee PDVDATA.FDB (preferido) o un export en inbox, y lo envia por HTTPS a
  POST /api/cron/eleventa-sync del VPS.

.NOTES
  Guia: INSTALAR.txt (pegar esta carpeta en C:\GadgetSync\).
#>

$ErrorActionPreference = "Stop"
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $ScriptDir

$ConfigPath = Join-Path $ScriptDir "config.local.ps1"
if (-not (Test-Path $ConfigPath)) {
  Write-Error "Falta config.local.ps1. Copia config.example.ps1 y completa los valores."
}

. $ConfigPath

if (-not $GadgetSyncUrl -or $GadgetSyncUrl -match "TU-DOMINIO") {
  Write-Error "Edita GadgetSyncUrl en config.local.ps1"
}
if (-not $CronSecret -or $CronSecret -match "PEGAR_CRON") {
  Write-Error "Edita CronSecret en config.local.ps1 (mismo CRON_SECRET del VPS)"
}
if (-not $InboxDir) { $InboxDir = Join-Path $ScriptDir "inbox" }
if (-not $LogRetentionDays) { $LogRetentionDays = 14 }
if (-not $SyncIntervalMinutes) { $SyncIntervalMinutes = 30 }

$LogDir = Join-Path $ScriptDir "logs"
$ArchiveDir = Join-Path $ScriptDir "sent"
$WorkDir = Join-Path $ScriptDir "work"
New-Item -ItemType Directory -Force -Path $InboxDir, $LogDir, $ArchiveDir, $WorkDir | Out-Null

$FdbHelper = Join-Path $ScriptDir "read-eleventa-fdb.ps1"
if (Test-Path $FdbHelper) { . $FdbHelper }

function Write-SyncLog {
  param([string]$Message, [string]$Level = "INFO")
  $stamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
  $line = "[$stamp] [$Level] $Message"
  $logFile = Join-Path $LogDir ("sync-" + (Get-Date -Format "yyyyMMdd") + ".log")
  Add-Content -Path $logFile -Value $line -Encoding UTF8
  Write-Host $line
}

function Convert-XlsxToCsvText {
  param([string]$Path)
  $excel = $null
  $wb = $null
  try {
    $excel = New-Object -ComObject Excel.Application
    $excel.Visible = $false
    $excel.DisplayAlerts = $false
    $wb = $excel.Workbooks.Open($Path)
    $tmp = Join-Path $env:TEMP ("eleventa-" + [guid]::NewGuid().ToString("N") + ".csv")
    # 6 = xlCSV
    $wb.SaveAs($tmp, 6)
    $wb.Close($false)
    $bytes = [System.IO.File]::ReadAllBytes($tmp)
    $text = [System.Text.Encoding]::Default.GetString($bytes)
    Remove-Item -Force $tmp -ErrorAction SilentlyContinue
    return $text
  }
  finally {
    if ($wb) { [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($wb) }
    if ($excel) {
      $excel.Quit()
      [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($excel)
    }
    [GC]::Collect()
  }
}

function Get-LatestExportFile {
  $files = Get-ChildItem -Path $InboxDir -File -ErrorAction SilentlyContinue |
    Where-Object { $_.Extension -match '\.(csv|tsv|txt|xlsx|xls)$' } |
    Sort-Object LastWriteTime -Descending
  return $files | Select-Object -First 1
}

function Get-ExportText {
  param([System.IO.FileInfo]$File)
  $ext = $File.Extension.ToLowerInvariant()
  if ($ext -eq ".xlsx" -or $ext -eq ".xls") {
    Write-SyncLog "Convirtiendo Excel a CSV: $($File.Name)"
    return (Convert-XlsxToCsvText -Path $File.FullName)
  }
  $bytes = [System.IO.File]::ReadAllBytes($File.FullName)
  if ($bytes.Length -ge 3 -and $bytes[0] -eq 0xEF -and $bytes[1] -eq 0xBB -and $bytes[2] -eq 0xBF) {
    return [System.Text.Encoding]::UTF8.GetString($bytes, 3, $bytes.Length - 3)
  }
  $asDefault = [System.Text.Encoding]::Default.GetString($bytes)
  if ($asDefault -match '(?i)codigo|existencia|p\.\s*venta') {
    return $asDefault
  }
  return [System.Text.Encoding]::UTF8.GetString($bytes)
}

function Convert-EleventaLocaleNumber {
  param([string]$Raw)
  if ([string]::IsNullOrWhiteSpace($Raw)) { return $null }
  # Keep digits, comma, dot, minus. Strips $, spaces, letters, etc.
  $s = ($Raw.Trim() -replace '[^\d,.\-]', '')
  if ($s -eq '-' -or $s -eq '') { return $null }
  if ($s.Contains(',') -and $s.Contains('.')) {
    $s = $s.Replace('.', '').Replace(',', '.')
  }
  elseif ($s.Contains(',')) {
    $s = $s.Replace(',', '.')
  }
  elseif ($s -match '^\d{1,3}(\.\d{3})+$') {
    $s = $s.Replace('.', '')
  }
  $n = 0.0
  if (-not [double]::TryParse($s, [ref]$n)) { return $null }
  return $n
}

function Normalize-HeaderName {
  param([string]$Header)
  $h = $Header.ToLowerInvariant()
  # Strip accents without non-ASCII literals in source (NFD + remove marks).
  $h = $h.Normalize([Text.NormalizationForm]::FormD)
  $sb = New-Object System.Text.StringBuilder
  foreach ($ch in $h.ToCharArray()) {
    $cat = [Globalization.CharUnicodeInfo]::GetUnicodeCategory($ch)
    if ($cat -ne [Globalization.UnicodeCategory]::NonSpacingMark) {
      [void]$sb.Append($ch)
    }
  }
  $h = $sb.ToString()
  $h = ($h -replace '[^a-z0-9]+', '_').Trim('_')
  if ($h -eq 'c_digo' -or $h -eq 'cdigo') { $h = 'codigo' }
  return $h
}

function Convert-ToPlainGadgetCsv {
  param([string]$Text)
  $first = ($Text -split "`r?`n" | Where-Object { $_.Trim().Length -gt 0 } | Select-Object -First 1)
  if ($first -match '(?i)^\s*codigo\s*,\s*nombre\s*,\s*existencia') {
    return $Text
  }

  $semiCount = (@($first.ToCharArray() | Where-Object { $_ -eq ';' })).Count
  $commaCount = (@($first.ToCharArray() | Where-Object { $_ -eq ',' })).Count
  $delimiter = if ($first -match "`t") { "`t" } elseif ($semiCount -gt $commaCount) { ';' } else { ',' }
  $lines = @($Text -split "`r?`n" | Where-Object { $_.Trim().Length -gt 0 })
  if ($lines.Count -lt 2) { return $Text }

  $headers = @($lines[0].Split($delimiter) | ForEach-Object { $_.Trim().Trim('"') })
  $skuIdx = -1; $nameIdx = -1; $priceIdx = -1; $stockIdx = -1
  for ($i = 0; $i -lt $headers.Count; $i++) {
    $h = Normalize-HeaderName -Header $headers[$i]
    if ($h -in @('codigo', 'sku', 'clave', 'c_digo', 'cdigo') -and $skuIdx -lt 0) { $skuIdx = $i }
    if ($h -in @('producto', 'nombre', 'descripcion', 'name') -and $nameIdx -lt 0) { $nameIdx = $i }
    if ($h -in @('p_venta', 'precio_venta', 'precio', 'price', 'venta') -and $priceIdx -lt 0) { $priceIdx = $i }
    if ($h -in @('existencia', 'existencias', 'stock', 'cantidad', 'qty') -and $stockIdx -lt 0) { $stockIdx = $i }
  }
  if ($skuIdx -lt 0 -or $nameIdx -lt 0 -or $stockIdx -lt 0) {
    Write-SyncLog "No pude mapear columnas Eleventa; envio el archivo tal cual." "WARN"
    return $Text
  }

  $out = New-Object System.Collections.Generic.List[string]
  $out.Add('codigo,nombre,existencia,precio')
  for ($r = 1; $r -lt $lines.Count; $r++) {
    $cells = $lines[$r].Split($delimiter)
    $sku = if ($skuIdx -lt $cells.Count) { $cells[$skuIdx].Trim().Trim('"') } else { '' }
    $name = if ($nameIdx -lt $cells.Count) { $cells[$nameIdx].Trim().Trim('"') } else { '' }
    if (-not $sku) { continue }
    if (-not $name -or $name -match '^\d{8,}$') {
      if ($sku -notmatch '^\d+$') { $name = $sku }
    }
    if (-not $name) { continue }
    $stockRaw = if ($stockIdx -lt $cells.Count) { $cells[$stockIdx] } else { '0' }
    $stockN = Convert-EleventaLocaleNumber $stockRaw
    if ($null -eq $stockN -or $stockN -lt 0) { continue }
    $stock = [int][math]::Floor($stockN)
    $price = 0
    if ($priceIdx -ge 0 -and $priceIdx -lt $cells.Count) {
      $p = Convert-EleventaLocaleNumber $cells[$priceIdx]
      if ($null -ne $p -and $p -ge 0) { $price = [int][math]::Round($p) }
    }
    $skuEsc = if ($sku.Contains(',')) { '"' + ($sku -replace '"', '""') + '"' } else { $sku }
    $nameEsc = if ($name.Contains(',')) { '"' + ($name -replace '"', '""') + '"' } else { $name }
    $out.Add("$skuEsc,$nameEsc,$stock,$price")
  }
  Write-SyncLog ("Normalizado a CSV plano: {0} productos" -f ($out.Count - 1))
  return ($out -join "`n") + "`n"
}

# --- main ---
Write-SyncLog "Inicio sync Eleventa -> Gadget"

$text = $null
$export = $null
$sourceLabel = $null

if ($EleventaFdbPath -and (Test-Path -LiteralPath $EleventaFdbPath) -and (Get-Command Get-EleventaCatalogFromFdb -ErrorAction SilentlyContinue)) {
  try {
    Write-SyncLog "Leyendo BD Eleventa: $EleventaFdbPath"
    $fbUser = if ($EleventaFbUser) { $EleventaFbUser } else { "SYSDBA" }
    $fbPass = if ($EleventaFbPassword) { $EleventaFbPassword } else { "masterkey" }
    $fbClient = if ($EleventaFbClientDll) { $EleventaFbClientDll } else { "" }
    $text = Get-EleventaCatalogFromFdb -FdbPath $EleventaFdbPath -User $fbUser -Password $fbPass -ClientDll $fbClient -WorkDir $WorkDir
    $sourceLabel = "fdb"
  }
  catch {
    Write-SyncLog "No se pudo leer FDB ($($_.Exception.Message)). Pruebo inbox..." "WARN"
  }
}

if (-not $text) {
  $export = Get-LatestExportFile
  if (-not $export) {
    Write-SyncLog "Sin FDB usable y sin archivos en $InboxDir. Instala ODBC Firebird o deja un export en inbox." "ERROR"
    exit 2
  }
  Write-SyncLog "Usando export: $($export.FullName) ($([math]::Round($export.Length/1KB,1)) KB)"
  $text = Get-ExportText -File $export
  $text = Convert-ToPlainGadgetCsv -Text $text
  $sourceLabel = "inbox"
}

if (-not $text -or -not $text.Trim()) {
  Write-SyncLog "El inventario esta vacio." "ERROR"
  exit 3
}

if (-not $GadgetSyncIpv4) { $GadgetSyncIpv4 = "2.25.93.174" }
if (-not $GadgetSyncSshUser) { $GadgetSyncSshUser = "gadget-sync" }
$SshKeyPath = Join-Path $ScriptDir "keys\gadget-sync_id_ed25519"
$OutboxDir = Join-Path $ScriptDir "outbox"
New-Item -ItemType Directory -Force -Path $OutboxDir | Out-Null
$OutboxCsv = Join-Path $OutboxDir "latest.csv"
[System.IO.File]::WriteAllText($OutboxCsv, $text, [System.Text.UTF8Encoding]::new($false))
Write-SyncLog "Outbox guardado: $OutboxCsv"

function Send-InventoryHttps {
  param(
    [Parameter(Mandatory = $true)][string]$Url,
    [Parameter(Mandatory = $true)][string]$Secret,
    [Parameter(Mandatory = $true)][string]$CsvPath,
    [string]$Ipv4 = "2.25.93.174"
  )

  $tmpOut = Join-Path $env:TEMP ("gadget-eleventa-out-" + [guid]::NewGuid().ToString("N") + ".txt")
  try {
    $uri = [Uri]$Url
    $hostName = $uri.Host
    if (-not (Get-Command curl.exe -ErrorAction SilentlyContinue)) {
      throw "No esta curl.exe"
    }

    $curlArgs = @(
      "-4", "-sS",
      "--connect-timeout", "15",
      "--max-time", "120",
      "-X", "POST",
      "-H", "Authorization: Bearer $Secret",
      "-H", "Content-Type: text/csv; charset=utf-8",
      "--data-binary", "@$CsvPath",
      "--resolve", "${hostName}:443:$Ipv4",
      "-o", $tmpOut,
      "-w", "%{http_code}",
      $Url
    )

    Write-SyncLog "Intento HTTPS curl -4 --resolve ${hostName}:443:$Ipv4"
    $httpCode = & curl.exe @curlArgs
    $exit = $LASTEXITCODE
    $body = ""
    if (Test-Path $tmpOut) { $body = [System.IO.File]::ReadAllText($tmpOut) }
    if ($exit -ne 0) { throw "curl exit=$exit http=$httpCode body=$body" }
    if ($httpCode -ne "200") { throw "HTTP $httpCode body=$body" }
    return $body
  }
  finally {
    Remove-Item -Force $tmpOut -ErrorAction SilentlyContinue
  }
}

function Send-InventorySsh {
  param(
    [Parameter(Mandatory = $true)][string]$Ipv4,
    [Parameter(Mandatory = $true)][string]$User,
    [Parameter(Mandatory = $true)][string]$KeyPath,
    [Parameter(Mandatory = $true)][string]$CsvPath
  )

  if (-not (Test-Path -LiteralPath $KeyPath)) {
    throw "Falta llave SSH: $KeyPath"
  }
  if (-not (Get-Command ssh.exe -ErrorAction SilentlyContinue)) {
    throw "No esta ssh.exe (instala Cliente OpenSSH en Windows)."
  }

  Write-SyncLog "Intento SSH $User@${Ipv4}:22 (canal de respaldo)"
  $result = Get-Content -LiteralPath $CsvPath -Raw -Encoding UTF8 | & ssh.exe `
    -i $KeyPath `
    -o IdentitiesOnly=yes `
    -o StrictHostKeyChecking=accept-new `
    -o ConnectTimeout=20 `
    -o BatchMode=yes `
    "$User@$Ipv4" `
    "ingest"
  if ($LASTEXITCODE -ne 0) {
    throw "ssh exit=$LASTEXITCODE out=$result"
  }
  return [string]$result
}

$sent = $false
$body = $null

try {
  Write-SyncLog "Enviando a $GadgetSyncUrl ..."
  $body = Send-InventoryHttps -Url $GadgetSyncUrl -Secret $CronSecret -CsvPath $OutboxCsv -Ipv4 $GadgetSyncIpv4
  $sent = $true
  Write-SyncLog "OK HTTPS 200: $body"
}
catch {
  Write-SyncLog "HTTPS bloqueado/timeout: $($_.Exception.Message)" "WARN"
  try {
    $body = Send-InventorySsh -Ipv4 $GadgetSyncIpv4 -User $GadgetSyncSshUser -KeyPath $SshKeyPath -CsvPath $OutboxCsv
    $sent = $true
    Write-SyncLog "OK SSH sync: $body"
  }
  catch {
    Write-SyncLog "FALLO SSH tambien: $($_.Exception.Message)" "ERROR"
    Write-SyncLog "CSV listo en $OutboxCsv — usa hotspot del celular y reintenta." "ERROR"
    exit 1
  }
}

if ($sent -and $export) {
  $dest = Join-Path $ArchiveDir ((Get-Date -Format "yyyyMMdd-HHmmss") + "-" + $export.Name)
  Move-Item -Force -Path $export.FullName -Destination $dest
  Write-SyncLog "Archivo archivado en $dest"
}

Get-ChildItem $LogDir -Filter "sync-*.log" -ErrorAction SilentlyContinue |
  Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-[int]$LogRetentionDays) } |
  Remove-Item -Force -ErrorAction SilentlyContinue

Write-SyncLog "Listo"
exit 0
