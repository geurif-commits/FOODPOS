'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert');
const http = require('http');
const express = require('express');
const { query, transaction } = require('../src/db/query');
const { runPendingMigrations } = require('../src/db/migrations');
const { hashPin } = require('../src/auth/hash');

const authRoutes = require('../src/routes/auth');
const usuariosRoutes = require('../src/routes/usuarios');
const rolesRoutes = require('../src/routes/roles');
const permisosRoutes = require('../src/routes/permisos');
const configRoutes = require('../src/routes/config');
const auditoriaRoutes = require('../src/routes/auditoria');
const categoriasRoutes = require('../src/routes/categorias');
const productosRoutes = require('../src/routes/productos');
const mesasRoutes = require('../src/routes/mesas');
const cuentasRoutes = require('../src/routes/cuentas');
const cajaRoutes = require('../src/routes/caja');

const PORT = 3001;
let server;
let tokenAdmin = '';

async function req(method, path, body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const r = http.request({
      hostname: 'localhost',
      port: PORT,
      path,
      method,
      headers: { 'Content-Type': 'application/json', ...headers },
    }, (response) => {
      let data = '';
      response.on('data', (chunk) => { data += chunk; });
      response.on('end', () => {
        let parsed;
        try { parsed = JSON.parse(data); } catch { parsed = data; }
        resolve({ status: response.statusCode, data: parsed });
      });
      response.on('error', reject);
    });
    r.on('error', reject);
    if (body) r.write(JSON.stringify(body));
    r.end();
  });
}

before(async () => {
  // Ejecutar migraciones pendientes
  await runPendingMigrations();

  // Limpiar datos de pruebas anteriores para idempotencia
  await query(`DELETE FROM cuenta_detalles WHERE cuenta_id IN (SELECT id FROM cuentas WHERE numero = 'C001' AND empresa_id = 1)`);
  await query(`DELETE FROM cuentas WHERE numero = 'C001' AND empresa_id = 1`);
  await query(`DELETE FROM mesas WHERE codigo = 'M002' AND empresa_id = 1`);
  await query(`DELETE FROM productos WHERE codigo = 'PROD001' AND empresa_id = 1`);
  await query(`DELETE FROM categorias WHERE nombre = 'Bebidas' AND empresa_id = 1`);
  await query(`UPDATE aperturas_caja SET estado = 'Cerrada' WHERE estado = 'Abierta' AND empresa_id = 1`);

  const app = express();
  app.use(express.json());
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', servicio: 'FOODPOS V1', base_de_datos: 'foodpos_v1' });
  });
  app.get('/health/ready', (_req, res) => {
    res.json({ status: 'ready', db: true });
  });
  app.use('/api/auth', authRoutes);
  app.use('/api/usuarios', usuariosRoutes);
  app.use('/api/roles', rolesRoutes);
  app.use('/api/permisos', permisosRoutes);
  app.use('/api/config', configRoutes);
  app.use('/api/auditoria', auditoriaRoutes);
  app.use('/api/categorias', categoriasRoutes);
  app.use('/api/productos', productosRoutes);
  app.use('/api/mesas', mesasRoutes);
  app.use('/api/cuentas', cuentasRoutes);
  app.use('/api/caja', cajaRoutes);
  server = app.listen(PORT);
  await new Promise((r) => setTimeout(r, 300));

  // Crear usuario administrador para pruebas
  const { hash, salt } = hashPin('1234');
  await query(
    `INSERT INTO usuarios (nombre, pin_hash, rol, estado, empresa_id)
     VALUES ('Admin Test', $1, 'Administrador', 'Activo', 1)`,
    [`${hash}:${salt}`]
  );

  // Autenticar como administrador
  const loginRes = await req('POST', '/api/auth/login', { pin: '1234' });
  if (loginRes.status === 200 && loginRes.data.token) {
    tokenAdmin = loginRes.data.token;
  }
});

after(async () => {
  if (server) server.close();
});

function authHeaders() {
  return tokenAdmin ? { Authorization: `Bearer ${tokenAdmin}` } : {};
}

/* ============ FASE 1 ============ */

test('FASE 1: /health responde', async () => {
  const { status, data } = await req('GET', '/health');
  assert.strictEqual(status, 200);
  assert.strictEqual(data.servicio, 'FOODPOS V1');
  assert.strictEqual(data.base_de_datos, 'foodpos_v1');
});

test('FASE 1: /health/ready responde con DB lista', async () => {
  const { status, data } = await req('GET', '/health/ready');
  assert.strictEqual(status, 200);
  assert.strictEqual(data.status, 'ready');
  assert.strictEqual(data.db, true);
});

test('FASE 1: las tablas de fase 1 existen', async () => {
  const tablasEsperadas = [
    'usuarios', 'roles', 'permisos_rol', 'seguridad_permisos', 'seguridad_politicas',
    'politicas_contrasena', 'seguridad_intentos_login', 'sesiones_usuario',
    'auditoria_operaciones', 'bitacora_acciones', 'configuracion_sistema',
    'negocio_config', 'metodos_pago', 'empresas', 'sucursales', 'app_migrations',
  ];
  for (const tabla of tablasEsperadas) {
    const { rows } = await query(
      "SELECT to_regclass($1::text) AS existe",
      [`public.${tabla}`]
    );
    assert.ok(rows[0].existe, `La tabla ${tabla} no existe`);
  }
});

test('FASE 1: app_migrations registra las migraciones 001, 002 y 003', async () => {
  const { rows } = await query("SELECT id FROM app_migrations WHERE id IN ($1, $2, $3) ORDER BY id", [
    '001_fase1_fundacion', '002_fase2_productos_punto_venta', '003_fase2_permisos_y_datos_iniciales'
  ]);
  const ids = rows.map(r => r.id);
  assert.ok(ids.includes('001_fase1_fundacion'), 'Migración 001 no registrada');
  assert.ok(ids.includes('002_fase2_productos_punto_venta'), 'Migración 002 no registrada');
  assert.ok(ids.includes('003_fase2_permisos_y_datos_iniciales'), 'Migración 003 no registrada');
});

test('FASE 1: login con PIN correcto devuelve 200', async () => {
  const { status, data } = await req('POST', '/api/auth/login', { pin: '1234' });
  assert.strictEqual(status, 200);
  assert.ok(data.ok);
  assert.ok(data.token);
  assert.strictEqual(data.usuario.rol, 'Administrador');
});

test('FASE 1: login sin usuario devuelve 401', async () => {
  const { status, data } = await req('POST', '/api/auth/login', { pin: '9999' });
  assert.strictEqual(status, 401);
  assert.ok(data.codigo === 'PIN_INCORRECTO');
});

test('FASE 1: login sin PIN devuelve 400', async () => {
  const { status, data } = await req('POST', '/api/auth/login', {});
  assert.strictEqual(status, 400);
  assert.ok(data.codigo === 'PIN_REQUERIDO');
});

test('FASE 1: ruta protegida sin token devuelve 401', async () => {
  const { status } = await req('GET', '/api/usuarios');
  assert.strictEqual(status, 401);
});

test('FASE 1: NUMERIC se usa para valores monetarios (no FLOAT)', async () => {
  const { rows } = await query(`
    SELECT column_name, data_type FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'negocio_config'
      AND column_name IN ('tasa_usd','tasa_eur','propina_porcentaje')
  `);
  const tipos = new Set(rows.map((r) => r.data_type));
  for (const t of tipos) {
    assert.ok(!['real', 'double precision'].includes(t), `Se encontró FLOAT en negocio_config: ${t}`);
  }
});

/* ============ FASE 2 ============ */

test('FASE 2: las tablas de fase 2 existen', async () => {
  const tablasEsperadas = [
    'categorias', 'productos', 'mesas', 'cuentas', 'cuenta_detalles'
  ];
  for (const tabla of tablasEsperadas) {
    const { rows } = await query(
      "SELECT to_regclass($1::text) AS existe",
      [`public.${tabla}`]
    );
    assert.ok(rows[0].existe, `La tabla ${tabla} no existe`);
  }
});

test('FASE 2: NUMERIC para precios en productos', async () => {
  const { rows } = await query(`
    SELECT column_name, data_type FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'productos'
      AND column_name IN ('precio_venta','costo')
  `);
  for (const r of rows) {
    assert.strictEqual(r.data_type, 'numeric', `Se esperaba NUMERIC en productos.${r.column_name}, se encontró ${r.data_type}`);
  }
});

test('FASE 2: crear categoría (Administrador)', async () => {
  const { status, data } = await req('POST', '/api/categorias', {
    nombre: 'Bebidas',
    descripcion: 'Refrescos y jugos',
    orden: 2,
    activa: true
  }, authHeaders());
  assert.strictEqual(status, 201);
  assert.ok(data.ok);
  assert.strictEqual(data.categoria.nombre, 'Bebidas');
});

test('FASE 2: listar categorías', async () => {
  const { status, data } = await req('GET', '/api/categorias', null, authHeaders());
  assert.strictEqual(status, 200);
  assert.ok(Array.isArray(data.categorias));
  assert.ok(data.categorias.length >= 1);
});

test('FASE 2: crear producto', async () => {
  const catRes = await req('GET', '/api/categorias', null, authHeaders());
  const categoria = catRes.data.categorias.find(c => c.nombre === 'General') || catRes.data.categorias[0];

  const { status, data } = await req('POST', '/api/productos', {
    categoria_id: categoria.id,
    codigo: 'PROD001',
    nombre: 'Hamburguesa Clásica',
    descripcion: 'Hamburguesa con queso y papas',
    precio_venta: 250.00,
    costo: 120.00,
    itbis: true,
    propina: true,
    activa: true,
    orden: 1
  }, authHeaders());
  assert.strictEqual(status, 201);
  assert.ok(data.ok);
  assert.strictEqual(data.producto.nombre, 'Hamburguesa Clásica');
  assert.strictEqual(String(data.producto.precio_venta), '250.00');
});

test('FASE 2: listar productos', async () => {
  const { status, data } = await req('GET', '/api/productos', null, authHeaders());
  assert.strictEqual(status, 200);
  assert.ok(Array.isArray(data.productos));
  assert.ok(data.productos.length >= 1);
});

test('FASE 2: crear mesa', async () => {
  const { status, data } = await req('POST', '/api/mesas', {
    codigo: 'M002',
    nombre: 'Mesa 2',
    capacidad: 6,
    estado: 'disponible',
    zona: 'Salón Principal'
  }, authHeaders());
  assert.strictEqual(status, 201);
  assert.ok(data.ok);
  assert.strictEqual(data.mesa.codigo, 'M002');
});

test('FASE 2: listar mesas', async () => {
  const { status, data } = await req('GET', '/api/mesas', null, authHeaders());
  assert.strictEqual(status, 200);
  assert.ok(Array.isArray(data.mesas));
  assert.ok(data.mesas.length >= 1);
});

test('FASE 2: crear cuenta', async () => {
  const mesasRes = await req('GET', '/api/mesas', null, authHeaders());
  const mesaDisponible = mesasRes.data.mesas.find(m => m.estado === 'disponible');

  const { status, data } = await req('POST', '/api/cuentas', {
    numero: 'C001',
    mesa_id: mesaDisponible ? mesaDisponible.id : null,
    notas: 'Prueba de cuenta'
  }, authHeaders());
  assert.strictEqual(status, 201);
  assert.ok(data.ok);
  assert.strictEqual(data.cuenta.numero, 'C001');
  assert.strictEqual(data.cuenta.estado, 'abierta');
});

test('FASE 2: agregar producto a cuenta', async () => {
  const cuentasRes = await req('GET', '/api/cuentas?estado=abierta', null, authHeaders());
  const cuentaAbierta = cuentasRes.data.cuentas[0];

  const productosRes = await req('GET', '/api/productos?activa=true', null, authHeaders());
  const producto = productosRes.data.productos[0];

  const { status, data } = await req('POST', `/api/cuentas/${cuentaAbierta.id}/detalles`, {
    producto_id: producto.id,
    cantidad: 2,
    notas: 'Sin cebolla'
  }, authHeaders());
  assert.strictEqual(status, 201);
  assert.ok(data.ok);
  assert.strictEqual(String(data.detalle.cantidad), '2.000');
});

test('FASE 2: obtener cuenta con detalles', async () => {
  const cuentasRes = await req('GET', '/api/cuentas?estado=abierta', null, authHeaders());
  const cuenta = cuentasRes.data.cuentas[0];

  const { status, data } = await req('GET', `/api/cuentas/${cuenta.id}`, null, authHeaders());
  assert.strictEqual(status, 200);
  assert.ok(data.ok);
  assert.ok(Array.isArray(data.detalles));
  assert.ok(data.detalles.length >= 1);
});

test('FASE 2: cerrar cuenta', async () => {
  const apertura = await req('POST', '/api/caja/aperturas', { monto_inicial: 0 }, authHeaders());
  assert.strictEqual(apertura.status, 201);
  const cuentasRes = await req('GET', '/api/cuentas?estado=abierta', null, authHeaders());
  const cuenta = cuentasRes.data.cuentas[0];

  const { status, data } = await req('POST', `/api/cuentas/${cuenta.id}/cerrar`, {
    metodo_pago: 'efectivo',
    monto_efectivo: Number(cuenta.total),
    monto_tarjeta: 0,
    monto_transferencia: 0
  }, authHeaders());
  assert.strictEqual(status, 200);
  assert.ok(data.ok);
  assert.strictEqual(data.cuenta.estado, 'cerrada');
  const cierre = await req('POST', `/api/caja/aperturas/${apertura.data.apertura.id}/cerrar`, {}, authHeaders());
  assert.strictEqual(cierre.status, 200);
});

/* ============ FASE 3 ============ */

test('FASE 3: las tablas de caja existen', async () => {
  const tablasEsperadas = [
    'aperturas_caja', 'movimientos_caja', 'arqueos_caja', 'historial_cierres'
  ];
  for (const tabla of tablasEsperadas) {
    const { rows } = await query(
      "SELECT to_regclass($1::text) AS existe",
      [`public.${tabla}`]
    );
    assert.ok(rows[0].existe, `La tabla ${tabla} no existe`);
  }
});

test('FASE 3: NUMERIC para valores monetarios en aperturas_caja', async () => {
  const { rows } = await query(`
    SELECT column_name, data_type FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'aperturas_caja'
      AND column_name = 'monto_inicial'
  `);
  assert.strictEqual(rows[0].data_type, 'numeric', 'monto_inicial debe ser NUMERIC');
});

test('FASE 3: NUMERIC para valores monetarios en movimientos_caja', async () => {
  const { rows } = await query(`
    SELECT column_name, data_type FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'movimientos_caja'
      AND column_name = 'monto'
  `);
  assert.strictEqual(rows[0].data_type, 'numeric', 'monto debe ser NUMERIC');
});

test('FASE 3: abrir caja con fondo inicial', async () => {
  const { status, data } = await req('POST', '/api/caja/aperturas', {
    monto_inicial: 500.00,
    notas: 'Fondo inicial de prueba'
  }, authHeaders());
  assert.strictEqual(status, 201);
  assert.ok(data.ok);
  assert.strictEqual(data.apertura.monto_inicial, 500.00);
  assert.strictEqual(data.apertura.estado, 'Abierta');
});

test('FASE 3: no se puede abrir caja dos veces', async () => {
  const { status } = await req('POST', '/api/caja/aperturas', {
    monto_inicial: 100.00,
    notas: 'Intento duplicado'
  }, authHeaders());
  assert.strictEqual(status, 409);
});

test('FASE 3: crear movimiento de entrada', async () => {
  const aperturas = await req('GET', '/api/caja/aperturas?estado=Abierta', null, authHeaders());
  const aperturaId = aperturas.data.aperturas.find(a => a.estado === 'Abierta').id;
  const { status, data } = await req('POST', '/api/caja/movimientos', {
    apertura_id: aperturaId,
    tipo: 'entrada',
    monto: 200.00,
    concepto: 'Entrada de efectivo',
    categoria: 'otro',
    notas: 'Prueba de entrada'
  }, authHeaders());
  assert.strictEqual(status, 201);
  assert.ok(data.ok);
  assert.strictEqual(data.movimiento.tipo, 'entrada');
});

test('FASE 3: listar movimientos de caja', async () => {
  const { status, data } = await req('GET', '/api/caja/movimientos', null, authHeaders());
  assert.strictEqual(status, 200);
  assert.ok(Array.isArray(data.movimientos));
});

test('FASE 3: crear arqueo de caja', async () => {
  const { status, data } = await req('POST', '/api/caja/arqueos', {
    efectivo_contado: 700.00,
    notas: 'Arqueo de prueba'
  }, authHeaders());
  assert.strictEqual(status, 201);
  assert.ok(data.ok);
});

test('FASE 3: listar arqueos de caja', async () => {
  const { status, data } = await req('GET', '/api/caja/arqueos', null, authHeaders());
  assert.strictEqual(status, 200);
  assert.ok(Array.isArray(data.arqueos));
});

test('FASE 3: listar cierres de caja', async () => {
  const { status, data } = await req('GET', '/api/caja/cierres', null, authHeaders());
  assert.strictEqual(status, 200);
  assert.ok(Array.isArray(data.cierres));
});

test('FASE 3: cerrar caja', async () => {
  const aperturas = await req('GET', '/api/caja/aperturas?estado=Abierta', null, authHeaders());
  const aperturaId = aperturas.data.aperturas.find(a => a.estado === 'Abierta').id;
  const { status, data } = await req('POST', `/api/caja/aperturas/${aperturaId}/cerrar`, {}, authHeaders());
  assert.strictEqual(status, 200);
  assert.ok(data.ok);
});
