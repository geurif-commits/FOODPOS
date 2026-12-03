const express = require('express');
const { query } = require('../db/query');
const { requireAuth, requirePermission } = require('../auth/middleware');
const { empresaMiddleware } = require('../middleware/empresa');

const router = express.Router();
router.use(express.json());
router.use(empresaMiddleware);

/**
 * GET /api/mesas - Listar mesas
 */
router.get('/', requireAuth, requirePermission('mesas', 'ver'), async (req, res) => {
  try {
    const resul = await query(
      `SELECT id, codigo, nombre, capacidad, estado, zona, empresa_id, creado_en, actualizado_en
       FROM mesas
       WHERE empresa_id = 1
       ORDER BY codigo`
    );
    return res.json({ ok: true, mesas: resul.rows });
  } catch (err) {
    console.error('Error listando mesas:', err.message);
    return res.status(500).json({ error: 'Error al listar mesas', codigo: 'MESAS_LIST_ERROR' });
  }
});

/**
 * GET /api/mesas/:id - Obtener una mesa
 */
router.get('/:id', requireAuth, requirePermission('mesas', 'ver'), async (req, res) => {
  try {
    const resul = await query(
      `SELECT id, codigo, nombre, capacidad, estado, zona, empresa_id, creado_en, actualizado_en
       FROM mesas
       WHERE id = $1 AND empresa_id = 1`,
      [req.params.id]
    );
    if (resul.rowCount === 0) {
      return res.status(404).json({ error: 'Mesa no encontrada', codigo: 'MESA_NO_ENCONTRADA' });
    }
    return res.json({ ok: true, mesa: resul.rows[0] });
  } catch (err) {
    console.error('Error obteniendo mesa:', err.message);
    return res.status(500).json({ error: 'Error al obtener mesa', codigo: 'MESA_GET_ERROR' });
  }
});

/**
 * POST /api/mesas - Crear mesa
 */
router.post('/', requireAuth, requirePermission('mesas', 'crear'), async (req, res) => {
  const { codigo, nombre, capacidad, estado, zona } = req.body;

  if (!codigo) {
    return res.status(400).json({ error: 'codigo requerido', codigo: 'CODIGO_REQUERIDO' });
  }

  try {
    const resul = await query(
      `INSERT INTO mesas (codigo, nombre, capacidad, estado, zona, empresa_id)
       VALUES ($1, $2, $3, $4, $5, 1)
       RETURNING id, codigo, nombre, capacidad, estado, zona, creado_en`,
      [codigo, nombre || null, capacidad || 4, estado || 'disponible', zona || null]
    );
    return res.status(201).json({ ok: true, mesa: resul.rows[0] });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'La mesa ya existe', codigo: 'MESA_DUPLICADA' });
    }
    console.error('Error creando mesa:', err.message);
    return res.status(500).json({ error: 'Error al crear mesa', codigo: 'MESA_CREATE_ERROR' });
  }
});

/**
 * PUT /api/mesas/:id - Actualizar mesa (incluye cambio de estado)
 */
router.put('/:id', requireAuth, requirePermission('mesas', 'editar'), async (req, res) => {
  const { codigo, nombre, capacidad, estado, zona } = req.body;

  try {
    const campos = [];
    const valores = [];
    let idx = 1;
    if (codigo !== undefined) { campos.push(`codigo = $${idx++}`); valores.push(codigo); }
    if (nombre !== undefined) { campos.push(`nombre = $${idx++}`); valores.push(nombre); }
    if (capacidad !== undefined) { campos.push(`capacidad = $${idx++}`); valores.push(capacidad); }
    if (estado !== undefined) { campos.push(`estado = $${idx++}`); valores.push(estado); }
    if (zona !== undefined) { campos.push(`zona = $${idx++}`); valores.push(zona); }
    if (campos.length === 0) {
      return res.status(400).json({ error: 'Ningún campo para actualizar', codigo: 'SIN_CAMPOS' });
    }
    campos.push(`actualizado_en = CURRENT_TIMESTAMP`);
    valores.push(req.params.id, 1);
    const resul = await query(
      `UPDATE mesas SET ${campos.join(', ')} WHERE id = $${idx++} AND empresa_id = $${idx}
       RETURNING id, codigo, nombre, capacidad, estado, zona, actualizado_en`,
      valores
    );
    if (resul.rowCount === 0) {
      return res.status(404).json({ error: 'Mesa no encontrada', codigo: 'MESA_NO_ENCONTRADA' });
    }
    return res.json({ ok: true, mesa: resul.rows[0] });
  } catch (err) {
    console.error('Error actualizando mesa:', err.message);
    return res.status(500).json({ error: 'Error al actualizar mesa', codigo: 'MESA_UPDATE_ERROR' });
  }
});

/**
 * DELETE /api/mesas/:id - Eliminar mesa
 */
router.delete('/:id', requireAuth, requirePermission('mesas', 'eliminar'), async (req, res) => {
  try {
    const resul = await query(
      `DELETE FROM mesas WHERE id = $1 AND empresa_id = 1 RETURNING id, codigo`,
      [req.params.id]
    );
    if (resul.rowCount === 0) {
      return res.status(404).json({ error: 'Mesa no encontrada', codigo: 'MESA_NO_ENCONTRADA' });
    }
    return res.json({ ok: true, mesa: resul.rows[0], mensaje: 'Mesa eliminada' });
  } catch (err) {
    console.error('Error eliminando mesa:', err.message);
    return res.status(500).json({ error: 'Error al eliminar mesa', codigo: 'MESA_DELETE_ERROR' });
  }
});

module.exports = router;
