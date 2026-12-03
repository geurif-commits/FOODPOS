const { Pool } = require('pg');

/**
 * Crea un pool de PostgreSQL para la base de datos foodpos_v1.
 *
 * @returns {import('pg').Pool}
 */
function createPool() {
  return new Pool({
    host: process.env.PGHOST || 'localhost',
    port: Number(process.env.PGPORT || 5432),
    database: process.env.PGDATABASE || 'foodpos_v1',
    user: process.env.PGUSER || 'postgres',
    password: process.env.PGPASSWORD || '',
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  });
}

const pool = createPool();

// Monkey-patch para rastrear pool.end() y Pool.connect() con ending=true
const _origPoolEnd = Pool.prototype.end.bind(pool);
pool.end = async function () {
  console.log('=== POOL.END LLAMADO ===');
  console.log(new Error().stack);
  return _origPoolEnd();
};

const _origPoolConnect = Pool.prototype.connect;
Pool.prototype.connect = function (...args) {
  if (this.ending) {
    console.log('=== POOL.CONNECT con ending=true ===');
    console.log(new Error().stack);
  }
  return _origPoolConnect.apply(this, args);
};

pool.on('error', (err) => {
  console.error('Error inesperado en el pool de PostgreSQL:', err);
});

module.exports = { Pool, createPool, pool };
