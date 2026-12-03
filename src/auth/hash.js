const crypto = require('crypto');

const ITERACIONES = 100000;
const LONGITUD_CLAVE = 64;
const SAL_BYTES = 16;

/**
 * Genera un hash PBKDF2-SHA256 de un PIN.
 * Devuelve { hash, salt } en formato hex.
 * @param {string} pin
 * @returns {{ hash: string, salt: string }}
 */
function hashPin(pin) {
  const salt = crypto.randomBytes(SAL_BYTES).toString('hex');
  const hash = crypto
    .pbkdf2Sync(pin, salt, ITERACIONES, LONGITUD_CLAVE, 'sha256')
    .toString('hex');
  return { hash, salt };
}

/**
 * Verifica un PIN contra un hash guardado.
 * El hash guardado puede venir en dos formatos:
 *  - solo el hash hex (sin sal): se usa una sal vacía (legacy)
 *  - "hash:salt" (formato actual)
 * @param {string} pin
 * @param {string} guardado - hash guardado en BD (hex o "hash:salt")
 * @returns {boolean}
 */
function verifyPin(pin, guardado) {
  if (!guardado) return false;
  let hash;
  let salt = '';
  if (guardado.includes(':')) {
    const partes = guardado.split(':');
    hash = partes[0];
    salt = partes[1] || '';
  } else {
    hash = guardado;
  }
  const candidato = crypto
    .pbkdf2Sync(pin, salt, ITERACIONES, LONGITUD_CLAVE, 'sha256')
    .toString('hex');
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(candidato, 'hex'));
}

/** Verificación no bloqueante para autenticación web. */
function verifyPinAsync(pin, guardado) {
  return new Promise((resolve, reject) => {
    if (!guardado) return resolve(false);
    let hash;
    let salt = '';
    if (guardado.includes(':')) {
      const partes = guardado.split(':');
      hash = partes[0];
      salt = partes[1] || '';
    } else {
      hash = guardado;
    }
    crypto.pbkdf2(pin, salt, ITERACIONES, LONGITUD_CLAVE, 'sha256', (err, derivada) => {
      if (err) return reject(err);
      try {
        const esperado = Buffer.from(hash, 'hex');
        resolve(esperado.length === derivada.length && crypto.timingSafeEqual(esperado, derivada));
      } catch (_e) {
        resolve(false);
      }
    });
  });
}

module.exports = { hashPin, verifyPin, verifyPinAsync, ITERACIONES, LONGITUD_CLAVE, SAL_BYTES };
