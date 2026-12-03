param([Parameter(Mandatory=$true)][string]$BackupFile, [switch]$Confirm)
$ErrorActionPreference = "Stop"
if (-not (Test-Path -LiteralPath $BackupFile)) { throw "No existe el archivo: $BackupFile" }
if (-not $Confirm) { throw "Restaurar sobrescribe datos. Reejecute con -Confirm." }
$hostName = if ($env:PGHOST) { $env:PGHOST } else { "localhost" }
$port = if ($env:PGPORT) { $env:PGPORT } else { "5432" }
$user = if ($env:PGUSER) { $env:PGUSER } else { "postgres" }
$database = if ($env:PGDATABASE) { $env:PGDATABASE } else { "foodpos_v1" }
& pg_restore --clean --if-exists --no-owner --host=$hostName --port=$port --username=$user --dbname=$database $BackupFile
if ($LASTEXITCODE -ne 0) { throw "pg_restore falló con código $LASTEXITCODE" }
Write-Output "Restauración completada desde: $BackupFile"
