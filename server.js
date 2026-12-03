const express = require('express');
const path = require('path');
const { runPendingMigrations } = require('./src/db/migrations');

const authRoutes = require('./src/routes/auth');
const usuariosRoutes = require('./src/routes/usuarios');
const rolesRoutes = require('./src/routes/roles');
const permisosRoutes = require('./src/routes/permisos');
const configRoutes = require('./src/routes/config');
const auditoriaRoutes = require('./src/routes/auditoria');
const categoriasRoutes = require('./src/routes/categorias');
const productosRoutes = require('./src/routes/productos');
const mesasRoutes = require('./src/routes/mesas');
const cuentasRoutes = require('./src/routes/cuentas');
const cajaRoutes = require('./src/routes/caja');
const reportesRoutes = require('./src/routes/reportes');
const impresionRoutes = require('./src/routes/impresion');
const setupRoutes = require('./src/routes/setup');

const app = express();
const PORT = Number(process.env.PORT || 3000);

// Salud
app.get('/health', (req, res) => {
  res.json({ status: 'ok', servicio: 'FOODPOS V1', base_de_datos: 'foodpos_v1' });
});

app.get('/health/ready', (_req, res) => {
  res.json({ status: 'ready', db: true });
});

// Body parser
app.use(express.json());

// Permite que una copia local del frontend (file://) se conecte al servidor LAN.
// El uso normal por localhost no cambia y las ventas siguen pasando por Express.
app.use((req, res, next) => {
  const origen = req.headers.origin;
  if (origen === 'null' || /^https?:\/\/localhost(?::\d+)?$/i.test(origen || '')) {
    res.setHeader('Access-Control-Allow-Origin', origen || '*');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  }
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  return next();
});

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/setup', setupRoutes);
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
app.use('/api/reportes', reportesRoutes);
app.use('/api/impresion', impresionRoutes);

// Frontend estático (SPA offline)
app.use(express.static(path.join(__dirname, 'public')));

// Cualquier ruta no de API devuelve el index.html (SPA)
app.use((req, res) => {
  if (req.path.startsWith('/api')) {
    return res.status(404).json({ error: 'Endpoint no encontrado', codigo: 'RUTA_NO_ENCONTRADA' });
  }
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Manejo global de errores
app.use((err, req, res, next) => {
  console.error('Error no controlado:', err.message);
  res.status(500).json({ error: 'Error interno del servidor', codigo: 'ERROR_INTERNO' });
});

/**
 * Inicializa la aplicación: ejecuta migraciones y arranca el servidor.
 * @returns {Promise<import('http').Server>}
 */
async function iniciar() {
  const aplicadas = await runPendingMigrations();
  if (aplicadas.length) {
    console.log('Migraciones aplicadas:', aplicadas.join(', '));
  } else {
    console.log('No hay migraciones pendientes.');
  }

  return new Promise((resolve, reject) => {
    const listener = app.listen(PORT, () => {
      console.log(`FOODPOS V1 escuchando en http://localhost:${PORT}`);
      console.log(`Base de datos: foodpos_v1`);
      resolve(listener);
    });
    listener.once('error', reject);
  });
}

module.exports = app;
module.exports.iniciar = iniciar;

// Solo iniciar si se ejecuta directamente (no al importar en tests)
if (require.main === module) {
  iniciar().catch((err) => {
    console.error('Error iniciando el servidor:', err.message);
    process.exit(1);
  });
}
