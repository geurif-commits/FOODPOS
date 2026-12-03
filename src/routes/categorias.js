const express = require('express');
const { query, transaction } = require('../db/query');
const { requireAuth, requirePermission } = require('../auth/middleware');
const { empresaMiddleware } = require('../middleware/empresa');

const router = express.Router();
router.use(express.json());
router.use(empresaMiddleware);

/**
 * GET /api/categorias - Listar categorías
 */
router.get('/', requireAuth, requirePermission('categorias', 'ver'), async (req, res) => {
  try {
    const resul = await query(
      `SELECT id, nombre, descripcion, orden, activa, empresa_id, creado_en, actualizado_en
       FROM categorias
       WHERE empresa_id = 1
       ORDER BY orden, nombre`
    );
    return res.json({ ok: true, categorias: resul.rows });
  } catch (err) {
    console.error('Error listando categorías:', err.message);
    return res.status(500).json({ error: 'Error al listar categorías', codigo: 'CATEGORIAS_LIST_ERROR' });
  }
});

/**
 * GET /api/categorias/:id - Obtener una categoría
 */
router.get('/:id', requireAuth, requirePermission('categorias', 'ver'), async (req, res) => {
  try {
    const resul = await query(
      `SELECT id, nombre, descripcion, orden, activa, empresa_id, creado_en, actualizado_en
       FROM categorias
       WHERE id = $1 AND empresa_id = 1`,
      [req.params.id]
    );
    if (resul.rowCount === 0) {
      return res.status(404).json({ error: 'Categoría no encontrada', codigo: 'CATEGORIA_NO_ENCONTRADA' });
    }
    return res.json({ ok: true, categoria: resul.rows[0] });
  } catch (err) {
    console.error('Error obteniendo categoría:', err.message);
    return res.status(500).json({ error: 'Error al obtener categoría', codigo: 'CATEGORIA_GET_ERROR' });
  }
});

/**
 * POST /api/categorias - Crear categoría
 */
router.post('/', requireAuth, requirePermission('categorias', 'crear'), async (req, res) => {
  const { nombre, descripcion, orden, activa } = req.body;

  if (!nombre) {
    return res.status(400).json({ error: 'nombre requerido', codigo: 'NOMBRE_REQUERIDO' });
  }

  try {
    const resul = await query(
      `INSERT INTO categorias (nombre, descripcion, orden, activa, empresa_id)
       VALUES ($1, $2, $3, $4, 1)
       RETURNING id, nombre, descripcion, orden, activa, creado_en`,
      [nombre, descripcion || null, orden || 0, activa !== false]
    );
    return res.status(201).json({ ok: true, categoria: resul.rows[0] });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'La categoría ya existe', codigo: 'CATEGORIA_DUPLICADA' });
    }
    console.error('Error creando categoría:', err.message);
    return res.status(500).json({ error: 'Error al crear categoría', codigo: 'CATEGORIA_CREATE_ERROR' });
  }
});

/**
 * PUT /api/categorias/:id - Actualizar categoría
 */
router.put('/:id', requireAuth, requirePermission('categorias', 'editar'), async (req, res) => {
  const { nombre, descripcion, orden, activa } = req.body;

  try {
    const campos = [];
    const valores = [];
    let idx = 1;
    if (nombre !== undefined) { campos.push(`nombre = $${idx++}`); valores.push(nombre); }
    if (descripcion !== undefined) { campos.push(`descripcion = $${idx++}`); valores.push(descripcion); }
    if (orden !== undefined) { campos.push(`orden = $${idx++}`); valores.push(orden); }
    if (activa !== undefined) { campos.push(`activa = $${idx++}`); valores.push(activa); }
    if (campos.length === 0) {
      return res.status(400).json({ error: 'Ningún campo para actualizar', codigo: 'SIN_CAMPOS' });
    }
    campos.push(`actualizado_en = CURRENT_TIMESTAMP`);
    valores.push(req.params.id, 1);
    const resul = await query(
      `UPDATE categorias SET ${campos.join(', ')} WHERE id = $${idx++} AND empresa_id = $${idx}
       RETURNING id, nombre, descripcion, orden, activa, actualizado_en`,
      valores
    );
    if (resul.rowCount === 0) {
      return res.status(404).json({ error: 'Categoría no encontrada', codigo: 'CATEGORIA_NO_ENCONTRADA' });
    }
    return res.json({ ok: true, categoria: resul.rows[0] });
  } catch (err) {
    console.error('Error actualizando categoría:', err.message);
    return res.status(500).json({ error: 'Error al actualizar categoría', codigo: 'CATEGORIA_UPDATE_ERROR' });
  }
});

/**
 * DELETE /api/categorias/:id - Eliminar categoría (desactivar)
 */
router.delete('/:id', requireAuth, requirePermission('categorias', 'eliminar'), async (req, res) => {
  try {
    const resul = await query(
      `UPDATE categorias SET activa = false, actualizado_en = CURRENT_TIMESTAMP
       WHERE id = $1 AND empresa_id = 1
       RETURNING id, nombre, activa`,
      [req.params.id]
    );
    if (resul.rowCount === 0) {
      return res.status(404).json({ error: 'Categoría no encontrada', codigo: 'CATEGORIA_NO_ENCONTRADA' });
    }
    return res.json({ ok: true, categoria: resul.rows[0], mensaje: 'Categoría desactivada' });
  } catch (err) {
    console.error('Error desactivando categoría:', err.message);
    return res.status(500).json({ error: 'Error al desactivar categoría', codigo: 'CATEGORIA_DELETE_ERROR' });
  }
});

module.exports = router;
