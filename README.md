# FOODPOS V1

Sistema local de punto de venta para comedores y pequeños negocios gastronómicos. El servidor es el único componente que accede a PostgreSQL; los clientes trabajan desde navegador en la LAN.

## Puesta en marcha

Requisitos: Node.js 18+ y PostgreSQL con una base `foodpos_v1`.

```powershell
$env:PGHOST = "localhost"
$env:PGPORT = "5432"
$env:PGDATABASE = "foodpos_v1"
$env:PGUSER = "postgres"
$env:PGPASSWORD = "<secreto-local>"
npm install
npm start
```

Las migraciones versionadas se ejecutan al iniciar el servidor. Nunca se expone PostgreSQL directamente a los equipos cliente.

## Primer acceso

En una base de datos nueva no existe un PIN universal. Al abrir la web aparece el asistente de configuración inicial. Debes introducir:

1. Nombre del negocio.
2. Nombre del administrador.
3. PIN numérico de 4 a 8 dígitos y su confirmación.

El PIN se almacena con hash y el asistente inicia la sesión del administrador automáticamente. Después se completa la información fiscal y de contacto en Configuración, se crean los cajeros/supervisores y cada cajero abre su propia caja antes de vender.

El PIN `1234` solo es creado por la suite automatizada para pruebas (`Admin Test`); no es una credencial inicial de producción.

## Funcionalidad implementada

- Autenticación por PIN, sesiones, roles y permisos en servidor.
- Categorías, productos, mesas, cuentas y punto de venta.
- Apertura, movimientos, arqueo y cierre de caja con importes `NUMERIC`.
- Cada venta cerrada exige una caja abierta, coincide exactamente con sus pagos y queda ligada a `apertura_id`.
- Descuentos limitados a Administrador/Supervisor, con motivo y auditoría.
- Cierres históricos y ventas cerradas protegidos por triggers PostgreSQL.
- Auditoría de ventas, movimientos y cierres.
- Dashboard operativo y reporte de ventas por rango.
- Impresión de ticket de 80 mm desde el navegador, apta para impresoras ESC/POS instaladas en el equipo local.
- Impresión ESC/POS directa opcional por red mediante `FOODPOS_PRINTER_HOST` y `FOODPOS_PRINTER_PORT`.
- Reporte de productos vendidos e idempotencia para evitar ventas duplicadas por reintentos.

## Verificación

```powershell
npm test
```

La suite cubre salud, migraciones, autenticación, persistencia de productos/cuentas y el flujo de caja. Antes de producción se debe configurar una contraseña PostgreSQL fuera del código y crear usuarios operativos con PIN seguro.

## Respaldos

Desde PowerShell con las herramientas de PostgreSQL instaladas:

```powershell
.\scripts\backup.ps1
.\scripts\restore.ps1 -BackupFile .\backups\foodpos-YYYYMMDD-HHMMSS.dump -Confirm
```

La restauración reemplaza los datos de la base seleccionada y debe ejecutarse con el servidor detenido.
