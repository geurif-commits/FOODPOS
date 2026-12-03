const express = require('express');
const { transaction } = require('../db/query');
const { hashPin } = require('../auth/hash');
const { crearSesion } = require('../auth/sessions');

const router = express.Router();
router.use(express.json());

router.get('/status', async (_req, res) => {
  try {
    const result = await transaction(async (client) => {
      const users = await client.query(`SELECT COUNT(*)::int AS total FROM usuarios WHERE empresa_id = 1 AND estado = 'Activo'`);
      const config = await client.query(`SELECT cs.nombre_negocio, cs.setup_completado, cs.logo_url, cs.fondo_login_url, nc.nombre_comercial, e.nombre AS empresa_nombre
        FROM empresas e LEFT JOIN configuracion_sistema cs ON cs.empresa_id = e.id
        LEFT JOIN negocio_config nc ON nc.empresa_id = e.id
        WHERE e.id = 1 LIMIT 1`);
      return { configurado: users.rows[0].total > 0 || config.rows[0]?.setup_completado === true, nombreNegocio: config.rows[0]?.nombre_negocio || config.rows[0]?.nombre_comercial || config.rows[0]?.empresa_nombre || null, logo_url: config.rows[0]?.logo_url || null, fondo_login_url: config.rows[0]?.fondo_login_url || null };
    });
    return res.json({ ok: true, configurado: result.configurado, nombreNegocio: result.nombreNegocio, logo_url: result.logo_url, fondo_login_url: result.fondo_login_url });
  } catch (err) {
    console.error('Error consultando setup:', err.message);
    return res.status(500).json({ error: 'No se pudo consultar la configuración inicial', codigo: 'SETUP_STATUS_ERROR' });
  }
});

router.post('/initialize', async (req, res) => {
  const nombreNegocio = String(req.body.negocio || '').trim();
  const nombreAdmin = String(req.body.administrador || '').trim();
  const pinTexto = String(req.body.pin || '').trim();
  if (!nombreNegocio || !nombreAdmin || !/^\d{4,8}$/.test(pinTexto)) {
    return res.status(400).json({ error: 'Negocio, administrador y PIN numérico de 4 a 8 dígitos son requeridos', codigo: 'SETUP_DATOS_INVALIDOS' });
  }
  try {
    const resultado = await transaction(async (client) => {
      const existentes = await client.query(`SELECT id FROM usuarios WHERE empresa_id = 1 LIMIT 1`);
      if (existentes.rowCount > 0) {
        const err = new Error('La configuración inicial ya fue realizada'); err.statusCode = 409; err.codigo = 'SETUP_YA_REALIZADO'; throw err;
      }
      const { hash, salt } = hashPin(pinTexto);
      const admin = await client.query(`INSERT INTO usuarios (nombre, pin_hash, rol, estado, empresa_id, requiere_cambio_pin) VALUES ($1, $2, 'Administrador', 'Activo', 1, false) RETURNING id, nombre, rol`, [nombreAdmin, `${hash}:${salt}`]);
      await client.query(`UPDATE empresas SET nombre = $1, slug = $2 WHERE id = 1`, [nombreNegocio, nombreNegocio.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'comercio']);
      await client.query(`INSERT INTO configuracion_sistema (nombre_negocio, setup_completado, actualizado_en, empresa_id) VALUES ($1, true, CURRENT_TIMESTAMP, 1)`, [nombreNegocio]);
      await client.query(`INSERT INTO negocio_config (nombre_comercial, razon_social, rnc, telefono, direccion, empresa_id) VALUES ($1, $1, 'PENDIENTE', 'PENDIENTE', 'PENDIENTE', 1)`, [nombreNegocio]);
      const token = await crearSesion(client, admin.rows[0].id, { dispositivo: 'setup-inicial' });
      return { usuario: admin.rows[0], token };
    });
    return res.status(201).json({ ok: true, configurado: true, ...resultado });
  } catch (err) {
    if (err.statusCode) return res.status(err.statusCode).json({ error: err.message, codigo: err.codigo });
    console.error('Error inicializando FOODPOS:', err.message);
    return res.status(500).json({ error: 'No se pudo completar la configuración inicial', codigo: 'SETUP_INITIALIZE_ERROR' });
  }
});

module.exports = router;
