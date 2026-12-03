const { Client } = require('pg');

const POOL_CONFIG = {
  host: process.env.PGHOST || 'localhost',
  port: Number(process.env.PGPORT || 5432),
  database: process.env.PGDATABASE || 'foodpos_v1',
  user: process.env.PGUSER || 'postgres',
  password: process.env.PGPASSWORD || '',
};

/**
 * Crea un cliente de PostgreSQL nuevo y configura app.empresa_id = '1'.
 * Cada consulta usa su propio cliente para evitar problemas de pool compartido.
 *
 * @returns {Promise<import('pg').Client>}
 */
async function crearCliente() {
  const client = new Client(POOL_CONFIG);
  await client.connect();
  await client.query("SET app.empresa_id = '1'");
  return client;
}

/**
 * Ejecuta una consulta SQL parametrizada contra la base de datos foodpos_v1.
 * Cada consulta usa su propio cliente de PostgreSQL.
 *
 * @param {string} text - Consulta SQL con placeholders $1, $2, ...
 * @param {Array} params - Valores de los parámetros
 * @returns {Promise<import('pg').QueryResult>}
 */
async function query(text, params = []) {
  const client = await crearCliente();
  try {
    const res = await client.query(text, params);
    return res;
  } catch (err) {
    console.error('Error en consulta SQL:', err.message);
    console.error('Consulta:', text);
    console.error('Parámetros:', params);
    throw err;
  } finally {
    try { await client.end(); } catch (e) { /* ignore */ }
  }
}

/**
 * Ejecuta una consulta dentro de una transacción.
 * Usa un único cliente para toda la transacción.
 *
 * @param {Function} callback - Recibe un cliente de pg para ejecutar consultas
 * @returns {Promise<any>}
 */
async function transaction(callback) {
  const client = await crearCliente();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try { await client.query('ROLLBACK'); } catch (e) { /* ignore */ }
    throw err;
  } finally {
    try { await client.end(); } catch (e) { /* ignore */ }
  }
}

module.exports = { query, transaction, crearCliente };
