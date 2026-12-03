param([string]$OutputDir = ".\backups")
$ErrorActionPreference = "Stop"
New-Item -ItemType Directory -Force -Path $OutputDir | Out-Null
$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$file = Join-Path $OutputDir "foodpos-$stamp.dump"
$hostName = if ($env:PGHOST) { $env:PGHOST } else { "localhost" }
$port = if ($env:PGPORT) { $env:PGPORT } else { "5432" }
$user = if ($env:PGUSER) { $env:PGUSER } else { "postgres" }
$database = if ($env:PGDATABASE) { $env:PGDATABASE } else { "foodpos_v1" }
& pg_dump --format=custom --file=$file --host=$hostName --port=$port --username=$user --dbname=$database
if ($LASTEXITCODE -ne 0) { throw "pg_dump falló con código $LASTEXITCODE" }
Write-Output "Respaldo creado: $file"
