const express = require('express');
const { query } = require('../db/query');
const { requireAuth, requirePermission } = require('../auth/middleware');
const { empresaMiddleware } = require('../middleware/empresa');

const router = express.Router();
router.use(express.json());
router.use(empresaMiddleware);

/**
 * GET /api/auditoria - Log de auditoría de operaciones
 * Query: limit, offset, accion, entidad, desde, hasta
 */
router.get('/', requireAuth, requirePermission('seguridad', 'ver'), async (req, res) => {
  const { limit = 50, offset = 0, accion, entidad, desde, hasta } = req.query;

  try {
    let sql = `SELECT id, usuario_id, accion, entidad, entidad_id, detalle, ip, creado_en, empresa_id
               FROM auditoria_operaciones
               WHERE empresa_id = 1`;
    const params = [];
    let idx = 1;

    if (accion) { sql += ` AND accion = $${idx++}`; params.push(accion); }
    if (entidad) { sql += ` AND entidad = $${idx++}`; params.push(entidad); }
    if (desde) { sql += ` AND creado_en >= $${idx++}`; params.push(desde); }
    if (hasta) { sql += ` AND creado_en <= $${idx++}`; params.push(hasta); }

    sql += ` ORDER BY creado_en DESC LIMIT $${idx++} OFFSET $${idx++}`;
    params.push(parseInt(limit, 10), parseInt(offset, 10));

    const resul = await query(sql, params);
    return res.json({ ok: true, auditoria: resul.rows });
  } catch (err) {
    console.error('Error obteniendo auditoría:', err.message);
    return res.status(500).json({ error: 'Error al obtener auditoría', codigo: 'AUDITORIA_GET_ERROR' });
  }
});

/**
 * GET /api/auditoria/bitacora - Bitácora de acciones
 */
router.get('/bitacora', requireAuth, requirePermission('seguridad', 'ver'), async (req, res) => {
  const { limit = 50, offset = 0 } = req.query;
  try {
    const resul = await query(
      `SELECT id, usuario_id, accion, entidad, entidad_id, detalle, ip_address, created_at
       FROM bitacora_acciones
       ORDER BY created_at DESC
       LIMIT $1 OFFSET $2`,
      [parseInt(limit, 10), parseInt(offset, 10)]
    );
    return res.json({ ok: true, bitacora: resul.rows });
  } catch (err) {
    console.error('Error obteniendo bitácora:', err.message);
    return res.status(500).json({ error: 'Error al obtener bitácora', codigo: 'BITACORA_GET_ERROR' });
  }
});

module.exports = router;
