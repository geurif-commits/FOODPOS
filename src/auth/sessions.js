const crypto = require('crypto');
const { query } = require('../db/query');

const TOKEN_BYTES = 32;

/**
 * Genera un token de sesión aleatorio.
 * @returns {string}
 */
function generarToken() {
  return crypto.randomBytes(TOKEN_BYTES).toString('hex');
}

/**
 * Crea una sesión de usuario en la BD.
 * @param {object} client - cliente de pg (dentro de transacción)
 * @param {number} usuarioId
 * @param {object} opts - { dispositivo, ipAddress, ttlMs }
 * @returns {Promise<string>} token de sesión
 */
async function crearSesion(client, usuarioId, opts = {}) {
  const token = generarToken();
  const ttlMs = opts.ttlMs || 8 * 60 * 60 * 1000; // 8 horas por defecto
  const expiraEn = new Date(Date.now() + ttlMs);
  await client.query(
    `INSERT INTO sesiones_usuario (usuario_id, token, dispositivo, ip_address, activa, expira_en)
     VALUES ($1, $2, $3, $4, true, $5)`,
    [usuarioId, token, opts.dispositivo || null, opts.ipAddress || null, expiraEn]
  );
  return token;
}

/**
 * Obtiene una sesión válida por token.
 * @param {object} client - cliente de pg
 * @param {string} token
 * @returns {Promise<object|null>}
 */
async function obtenerSesion(client, token) {
  const res = await client.query(
    `SELECT s.id, s.usuario_id, s.token, s.dispositivo, s.ip_address, s.activa, s.expira_en,
            u.nombre, u.rol, u.estado, u.empresa_id
     FROM sesiones_usuario s
     JOIN usuarios u ON u.id = s.usuario_id
     WHERE s.token = $1 AND s.activa = true AND s.expira_en > NOW()`,
    [token]
  );
  return res.rows[0] || null;
}

/**
 * Destruye una sesión por token.
 * @param {object} client - cliente de pg
 * @param {string} token
 */
async function destruirSesion(client, token) {
  await client.query('UPDATE sesiones_usuario SET activa = false WHERE token = $1', [token]);
}

/**
 * Destruye todas las sesiones de un usuario.
 * @param {object} client - cliente de pg
 * @param {number} usuarioId
 */
async function destruirSesionesUsuario(client, usuarioId) {
  await client.query('UPDATE sesiones_usuario SET activa = false WHERE usuario_id = $1', [usuarioId]);
}

/**
 * Limpia sesiones expiradas.
 */
async function limpiarSesionesExpiradas() {
  await query("UPDATE sesiones_usuario SET activa = false WHERE expira_en <= NOW()");
  await query("DELETE FROM sesiones_usuario WHERE expira_en <= NOW() - INTERVAL '7 days'");
}

module.exports = {
  generarToken,
  crearSesion,
  obtenerSesion,
  destruirSesion,
  destruirSesionesUsuario,
  limpiarSesionesExpiradas,
};
