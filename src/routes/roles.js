const express = require('express');
const { query } = require('../db/query');
const { requireAuth, requirePermission } = require('../auth/middleware');
const { empresaMiddleware } = require('../middleware/empresa');

const router = express.Router();
router.use(express.json());
router.use(empresaMiddleware);

/**
 * GET /api/roles - Listar roles
 */
router.get('/', requireAuth, requirePermission('roles', 'ver'), async (req, res) => {
  try {
    const resul = await query(`SELECT id, nombre, descripcion FROM roles ORDER BY id`);
    return res.json({ ok: true, roles: resul.rows });
  } catch (err) {
    console.error('Error listando roles:', err.message);
    return res.status(500).json({ error: 'Error al listar roles', codigo: 'ROLES_LIST_ERROR' });
  }
});

/**
 * GET /api/roles/:id - Obtener un rol
 */
router.get('/:id', requireAuth, requirePermission('roles', 'ver'), async (req, res) => {
  try {
    const resul = await query(`SELECT id, nombre, descripcion FROM roles WHERE id = $1`, [req.params.id]);
    if (resul.rowCount === 0) {
      return res.status(404).json({ error: 'Rol no encontrado', codigo: 'ROL_NO_ENCONTRADO' });
    }
    return res.json({ ok: true, rol: resul.rows[0] });
  } catch (err) {
    console.error('Error obteniendo rol:', err.message);
    return res.status(500).json({ error: 'Error al obtener rol', codigo: 'ROL_GET_ERROR' });
  }
});

/**
 * POST /api/roles - Crear rol
 */
router.post('/', requireAuth, requirePermission('roles', 'crear'), async (req, res) => {
  const { nombre, descripcion } = req.body;
  if (!nombre) {
    return res.status(400).json({ error: 'nombre requerido', codigo: 'NOMBRE_REQUERIDO' });
  }
  try {
    const resul = await query(
      `INSERT INTO roles (nombre, descripcion) VALUES ($1, $2) RETURNING id, nombre, descripcion`,
      [nombre, descripcion || null]
    );
    return res.status(201).json({ ok: true, rol: resul.rows[0] });
  } catch (err) {
    if (err.code === '23505') { // unique_violation
      return res.status(409).json({ error: 'El rol ya existe', codigo: 'ROL_DUPLICADO' });
    }
    console.error('Error creando rol:', err.message);
    return res.status(500).json({ error: 'Error al crear rol', codigo: 'ROL_CREATE_ERROR' });
  }
});

/**
 * PUT /api/roles/:id - Actualizar rol
 */
router.put('/:id', requireAuth, requirePermission('roles', 'editar'), async (req, res) => {
  const { nombre, descripcion } = req.body;
  try {
    const resul = await query(
      `UPDATE roles SET nombre = COALESCE($1, nombre), descripcion = COALESCE($2, descripcion)
       WHERE id = $3 RETURNING id, nombre, descripcion`,
      [nombre, descripcion, req.params.id]
    );
    if (resul.rowCount === 0) {
      return res.status(404).json({ error: 'Rol no encontrado', codigo: 'ROL_NO_ENCONTRADO' });
    }
    return res.json({ ok: true, rol: resul.rows[0] });
  } catch (err) {
    console.error('Error actualizando rol:', err.message);
    return res.status(500).json({ error: 'Error al actualizar rol', codigo: 'ROL_UPDATE_ERROR' });
  }
});

/**
 * DELETE /api/roles/:id - Eliminar rol
 */
router.delete('/:id', requireAuth, requirePermission('roles', 'eliminar'), async (req, res) => {
  try {
    const resul = await query(`DELETE FROM roles WHERE id = $1 RETURNING id, nombre`, [req.params.id]);
    if (resul.rowCount === 0) {
      return res.status(404).json({ error: 'Rol no encontrado', codigo: 'ROL_NO_ENCONTRADO' });
    }
    return res.json({ ok: true, rol: resul.rows[0], mensaje: 'Rol eliminado' });
  } catch (err) {
    console.error('Error eliminando rol:', err.message);
    return res.status(500).json({ error: 'Error al eliminar rol', codigo: 'ROL_DELETE_ERROR' });
  }
});

module.exports = router;
