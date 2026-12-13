#Requires -Version 5.1
<#
  Lee inventario desde PDVDATA.FDB (Eleventa) via ODBC Firebird 2.5 embedded.
  Descubre columnas reales de PRODUCTOS (no asume EXISTENCIA).
#>

function Test-FirebirdOdbcDrivers {
  $list = @()
  $drivers = Get-OdbcDriver -ErrorAction SilentlyContinue
  if (-not $drivers) { return @() }
  foreach ($d in $drivers) {
    if ($d.Name -match 'Firebird|InterBase|Interbase') {
      $list += [pscustomobject]@{ Name = $d.Name; Platform = [string]$d.Platform }
    }
  }
  return $list
}

function Find-Firebird25ClientDll {
  param([string]$ConfiguredPath)

  if ($ConfiguredPath -and (Test-Path -LiteralPath $ConfiguredPath)) {
    return $ConfiguredPath
  }

  $candidates = @(
    "C:\Program Files (x86)\Firebird\Firebird_2_5\bin\fbclient.dll",
    "C:\Program Files\Firebird\Firebird_2_5\bin\fbclient.dll",
    "C:\Program Files (x86)\AbarrotesPDV\fbclient.dll",
    "C:\Program Files (x86)\AbarrotesPDV\bin\fbclient.dll"
  )
  foreach ($p in $candidates) {
    if (Test-Path -LiteralPath $p) { return $p }
  }
  return $null
}

function Copy-EleventaFdbForRead {
  param(
    [Parameter(Mandatory = $true)][string]$SourceFdb,
    [Parameter(Mandatory = $true)][string]$WorkDir
  )

  New-Item -ItemType Directory -Force -Path $WorkDir | Out-Null
  $dest = Join-Path $WorkDir "PDVDATA-sync.FDB"

  Get-ChildItem -Path $WorkDir -Filter "PDVDATA-sync*" -ErrorAction SilentlyContinue |
    Remove-Item -Force -ErrorAction SilentlyContinue

  try {
    $srcStream = [System.IO.File]::Open(
      $SourceFdb,
      [System.IO.FileMode]::Open,
      [System.IO.FileAccess]::Read,
      [System.IO.FileShare]::ReadWrite
    )
    try {
      $dstStream = [System.IO.File]::Create($dest)
      try { $srcStream.CopyTo($dstStream) }
      finally { $dstStream.Close() }
    }
    finally { $srcStream.Close() }
  }
  catch {
    Copy-Item -LiteralPath $SourceFdb -Destination $dest -Force
  }

  if (-not (Test-Path -LiteralPath $dest)) {
    throw "No pude copiar PDVDATA.FDB a $dest. Cerra Eleventa un momento e intenta de nuevo."
  }
  return $dest
}

function Get-OdbcDataTable {
  param(
    [Parameter(Mandatory = $true)][System.Data.Odbc.OdbcConnection]$Connection,
    [Parameter(Mandatory = $true)][string]$Sql
  )
  $cmd = $Connection.CreateCommand()
  $cmd.CommandText = $Sql
  $adapter = New-Object System.Data.Odbc.OdbcDataAdapter($cmd)
  $table = New-Object System.Data.DataTable
  [void]$adapter.Fill($table)
  # Unary comma: PowerShell must NOT unwrap DataTable into Object[].
  return ,$table
}

function Get-ProductosColumnNames {
  param([Parameter(Mandatory = $true)][System.Data.Odbc.OdbcConnection]$Connection)

  $sqls = @(
    'SELECT TRIM(RF.RDB$FIELD_NAME) AS COLNAME FROM RDB$RELATION_FIELDS RF WHERE TRIM(RF.RDB$RELATION_NAME) = ''PRODUCTOS'' ORDER BY RF.RDB$FIELD_POSITION',
    'SELECT TRIM(RF.RDB$FIELD_NAME) AS COLNAME FROM RDB$RELATION_FIELDS RF WHERE RF.RDB$RELATION_NAME STARTING WITH ''PRODUCTOS'' ORDER BY RF.RDB$FIELD_POSITION'
  )

  foreach ($sql in $sqls) {
    try {
      $t = Get-OdbcDataTable -Connection $Connection -Sql $sql
      if ($t -isnot [System.Data.DataTable]) { continue }
      $names = @()
      foreach ($row in $t.Rows) {
        $n = ([string]$row["COLNAME"]).Trim()
        if ($n) { $names += $n.ToUpperInvariant() }
      }
      if ($names.Count -gt 0) { return ,$names }
    }
    catch { }
  }

  # Last resort: open one row of SELECT * and read column names from schema.
  try {
    $t = Get-OdbcDataTable -Connection $Connection -Sql 'SELECT FIRST 1 * FROM PRODUCTOS'
    if ($t -is [System.Data.DataTable]) {
      $names = @($t.Columns | ForEach-Object { $_.ColumnName.Trim().ToUpperInvariant() })
      return ,$names
    }
  }
  catch { }

  return ,@()
}

function Pick-Column {
  param(
    [string[]]$Available,
    [string[]]$Candidates
  )
  foreach ($c in $Candidates) {
    if ($Available -contains $c.ToUpperInvariant()) { return $c.ToUpperInvariant() }
  }
  return $null
}

function Build-ProductosSelectSql {
  param([string[]]$Columns)

  if (-not $Columns -or $Columns.Count -eq 0) {
    # Fallback guesses if metadata query fails.
    return @(
      "SELECT CODIGO, DESCRIPCION, CANTIDAD, PFINAL FROM PRODUCTOS",
      "SELECT CODIGO, DESCRIPCION, CANTIDAD, PVENTA FROM PRODUCTOS",
      "SELECT CODIGO, DESCRIPCION, STOCK, PFINAL FROM PRODUCTOS",
      "SELECT CODIGO, NOMBRE, CANTIDAD, PVENTA FROM PRODUCTOS",
      "SELECT * FROM PRODUCTOS"
    )
  }

  $sku = Pick-Column -Available $Columns -Candidates @(
    "CODIGO", "CLAVE", "SKU", "CODIGO_PRODUCTO", "BARCODE", "COD_BARRAS"
  )
  $name = Pick-Column -Available $Columns -Candidates @(
    "DESCRIPCION", "NOMBRE", "PRODUCTO", "DESC", "DESCRIP"
  )
  $stock = Pick-Column -Available $Columns -Candidates @(
    "CANTIDAD", "EXISTENCIA", "EXISTENCIAS", "STOCK", "HAY", "INVENTARIO",
    "EXIS", "CANT", "CANT_EXISTENCIA", "EXISTENCIA_ACTUAL", "ONHAND"
  )
  $price = Pick-Column -Available $Columns -Candidates @(
    "PFINAL", "PVENTA", "PRECIO", "PRECIO_VENTA", "P_VENTA", "PRECIOVENTA",
    "IMPORTE", "PRICE"
  )

  if (-not $sku) { return @("SELECT * FROM PRODUCTOS") }

  $selectParts = @($sku)
  if ($name) { $selectParts += $name } else { $selectParts += $sku }
  if ($stock) { $selectParts += $stock } else { $selectParts += "0" }
  if ($price) { $selectParts += $price } else { $selectParts += "0" }

  $base = "SELECT " + ($selectParts -join ", ") + " FROM PRODUCTOS"
  $sqls = @($base)

  # Soft-delete filters if those columns exist.
  if ($Columns -contains "ELIMINADO_EN") {
    $sqls = @(
      "$base WHERE ELIMINADO_EN IS NULL",
      $base
    ) + $sqls
  }
  elseif ($Columns -contains "ELIMINADO") {
    $sqls = @(
      "$base WHERE ELIMINADO = 0",
      "$base WHERE ELIMINADO IS NULL",
      $base
    ) + $sqls
  }
  elseif ($Columns -contains "ACTIVO") {
    $sqls = @(
      "$base WHERE ACTIVO = 1",
      $base
    ) + $sqls
  }

  return ($sqls | Select-Object -Unique)
}

function Convert-RowsToCsv {
  param(
    [Parameter(Mandatory = $true)]$Table,
    [string[]]$KnownColumns
  )

  if ($Table -isnot [System.Data.DataTable]) {
    throw "Convert-RowsToCsv esperaba DataTable y recibio $($Table.GetType().FullName)"
  }

  $sb = New-Object System.Text.StringBuilder
  [void]$sb.AppendLine("codigo,nombre,existencia,precio")

  # If SELECT *, map by discovered column names.
  $colNames = @($Table.Columns | ForEach-Object { $_.ColumnName.ToUpperInvariant() })
  $skuCol = Pick-Column -Available $colNames -Candidates @("CODIGO", "CLAVE", "SKU", "CODIGO_PRODUCTO")
  $nameCol = Pick-Column -Available $colNames -Candidates @("DESCRIPCION", "NOMBRE", "PRODUCTO", "DESC")
  $stockCol = Pick-Column -Available $colNames -Candidates @(
    "CANTIDAD", "EXISTENCIA", "EXISTENCIAS", "STOCK", "HAY", "INVENTARIO", "EXIS", "CANT"
  )
  $priceCol = Pick-Column -Available $colNames -Candidates @(
    "PFINAL", "PVENTA", "PRECIO", "PRECIO_VENTA", "P_VENTA", "IMPORTE"
  )

  foreach ($row in $Table.Rows) {
    if ($skuCol) {
      $sku = [string]$row[$skuCol]
      $name = if ($nameCol) { [string]$row[$nameCol] } else { $sku }
      $stockRaw = if ($stockCol) { [string]$row[$stockCol] } else { "0" }
      $priceRaw = if ($priceCol) { [string]$row[$priceCol] } else { "0" }
    }
    else {
      # Positional: codigo, nombre, stock, precio
      if ($Table.Columns.Count -lt 2) { continue }
      $sku = [string]$row[0]
      $name = [string]$row[1]
      $stockRaw = if ($Table.Columns.Count -gt 2) { [string]$row[2] } else { "0" }
      $priceRaw = if ($Table.Columns.Count -gt 3) { [string]$row[3] } else { "0" }
    }

    if ([string]::IsNullOrWhiteSpace($sku)) { continue }
    if ([string]::IsNullOrWhiteSpace($name)) { $name = $sku }

    # Use Int64 intermediate: some Eleventa rows have huge/corrupt values.
    $stockN = 0.0
    [void][double]::TryParse(($stockRaw -replace '[^\d,.\-]', ''), [ref]$stockN)
    if ($stockN -lt 0) { $stockN = 0 }
    if ($stockN -gt [int]::MaxValue) { $stockN = [int]::MaxValue }
    $stock = [int][math]::Floor($stockN)

    $priceN = 0.0
    [void][double]::TryParse(($priceRaw -replace '[^\d,.\-]', ''), [ref]$priceN)
    if ($priceN -lt 0) { $priceN = 0 }
    # Postgres amount_cop is integer (max 2147483647). Clamp absurd values.
    if ($priceN -gt [int]::MaxValue) { $priceN = [int]::MaxValue }
    $price = [int][math]::Round($priceN)

    $skuEsc = if ($sku.Contains(",")) { '"' + ($sku -replace '"', '""') + '"' } else { $sku.Trim() }
    $nameEsc = if ($name.Contains(",")) { '"' + ($name -replace '"', '""') + '"' } else { $name.Trim() }
    [void]$sb.AppendLine("$skuEsc,$nameEsc,$stock,$price")
  }

  return $sb.ToString()
}

function Get-EleventaCatalogFromFdb {
  param(
    [Parameter(Mandatory = $true)][string]$FdbPath,
    [string]$User = "SYSDBA",
    [string]$Password = "masterkey",
    [string]$ClientDll = "",
    [string]$WorkDir = "C:\GadgetSync\work"
  )

  if (-not (Test-Path -LiteralPath $FdbPath)) {
    throw "No existe la base Eleventa: $FdbPath"
  }
  if ([string]::IsNullOrWhiteSpace($Password)) { $Password = "masterkey" }

  $odbcDrivers = @(Test-FirebirdOdbcDrivers)
  if ($odbcDrivers.Count -eq 0) {
    throw "No hay driver ODBC Firebird instalado. Instala Firebird_ODBC_2.0.5 Win32."
  }

  $is64 = [Environment]::Is64BitProcess
  $preferred = $odbcDrivers | Where-Object {
    if ($is64) { $_.Platform -match '64' } else { $_.Platform -match '32' }
  } | Select-Object -First 1
  if (-not $preferred) { $preferred = $odbcDrivers[0] }
  $driverName = $preferred.Name

  $clientDllResolved = Find-Firebird25ClientDll -ConfiguredPath $ClientDll
  if (-not $clientDllResolved) {
    throw "No encuentro fbclient.dll de Firebird 2.5."
  }

  $clientDir = Split-Path -Parent $clientDllResolved
  $env:PATH = $clientDir + ";" + $env:PATH
  $env:FIREBIRD = Split-Path -Parent $clientDir

  $workFdb = Copy-EleventaFdbForRead -SourceFdb $FdbPath -WorkDir $WorkDir
  $passwords = @($Password, "masterkey", "masterke") | Select-Object -Unique
  $errors = New-Object System.Collections.Generic.List[string]
  $columnDump = ""

  foreach ($pwd in $passwords) {
    $csList = @(
      "Driver={$driverName};Dbname=$workFdb;Uid=$User;Pwd=$pwd;Client=$clientDllResolved;ServerType=1;Charset=NONE;",
      "Driver={$driverName};Dbname=$workFdb;Uid=$User;Pwd=$pwd;Client=$clientDllResolved;ServerType=1;Charset=UTF8;"
    )

    foreach ($cs in $csList) {
      $conn = $null
      try {
        $conn = New-Object System.Data.Odbc.OdbcConnection($cs)
        $conn.Open()

        $columnsRaw = Get-ProductosColumnNames -Connection $conn
        $columns = @()
        if ($columnsRaw -is [System.Array]) {
          foreach ($item in $columnsRaw) {
            if ($item -is [string]) { $columns += $item }
            elseif ($item -is [System.Array]) {
              foreach ($inner in $item) {
                if ($inner -is [string]) { $columns += $inner }
              }
            }
          }
        }
        elseif ($columnsRaw -is [string]) {
          $columns = @($columnsRaw)
        }
        $columns = @($columns | Where-Object { $_ } | Select-Object -Unique)
        $columnDump = if ($columns.Count -gt 0) { [string]::Join(", ", $columns) } else { "(ninguna)" }

        $sqlList = @(Build-ProductosSelectSql -Columns $columns)
        $table = $null
        $lastError = $null
        foreach ($sql in $sqlList) {
          try {
            $raw = Get-OdbcDataTable -Connection $conn -Sql $sql
            if ($raw -is [System.Data.DataTable]) {
              $table = $raw
            }
            elseif ($raw -is [System.Array] -and $raw.Count -eq 1 -and $raw[0] -is [System.Data.DataTable]) {
              $table = $raw[0]
            }
            else {
              throw "Get-OdbcDataTable devolvio $($raw.GetType().FullName) en vez de DataTable (sql=$sql)"
            }
            break
          }
          catch {
            $lastError = $_.Exception.Message
            $table = $null
          }
        }

        if (-not $table) {
          throw "Conecte OK pero no pude leer PRODUCTOS. Columnas=[$columnDump]. Detalle: $lastError"
        }

        # Save column map for support/debug
        try {
          $mapPath = Join-Path $WorkDir "productos-columns.txt"
          Set-Content -Path $mapPath -Value ("columns=" + $columnDump + "`r`nsql_ok=yes") -Encoding UTF8
        }
        catch { }

        return (Convert-RowsToCsv -Table $table -KnownColumns $columns)
      }
      catch {
        $errors.Add($_.Exception.Message) | Out-Null
      }
      finally {
        if ($conn -and $conn.State -ne "Closed") { $conn.Close() }
        if ($conn) { $conn.Dispose() }
      }
    }
  }

  $first = $errors[0]
  throw @"
No pude leer inventario desde PDVDATA.FDB.
Client: $clientDllResolved
Copia: $workFdb
Columnas detectadas: $columnDump
Detalle: $first
"@
}
