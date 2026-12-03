const express = require('express');
const { query } = require('../db/query');
const { requireAuth, requirePermission } = require('../auth/middleware');
const { empresaMiddleware } = require('../middleware/empresa');

const router = express.Router();
router.use(express.json());
router.use(empresaMiddleware);

/**
 * GET /api/permisos - Listar permisos detallados por módulo y rol
 */
router.get('/', requireAuth, requirePermission('seguridad', 'ver'), async (req, res) => {
  try {
    const resul = await query(
      `SELECT id, rol, modulo, puede_ver, puede_crear, puede_editar, puede_eliminar, actualizado_en
       FROM seguridad_permisos
       ORDER BY rol, modulo`
    );
    return res.json({ ok: true, permisos: resul.rows });
  } catch (err) {
    console.error('Error listando permisos:', err.message);
    return res.status(500).json({ error: 'Error al listar permisos', codigo: 'PERMISOS_LIST_ERROR' });
  }
});

/**
 * GET /api/permisos/rol/:rol - Obtener permisos de un rol
 */
router.get('/rol/:rol', requireAuth, requirePermission('seguridad', 'ver'), async (req, res) => {
  try {
    const resul = await query(
      `SELECT id, rol, modulo, puede_ver, puede_crear, puede_editar, puede_eliminar, actualizado_en
       FROM seguridad_permisos
       WHERE rol = $1
       ORDER BY modulo`,
      [req.params.rol]
    );
    return res.json({ ok: true, rol: req.params.rol, permisos: resul.rows });
  } catch (err) {
    console.error('Error obteniendo permisos por rol:', err.message);
    return res.status(500).json({ error: 'Error al obtener permisos', codigo: 'PERMISOS_GET_ERROR' });
  }
});

/**
 * POST /api/permisos - Crear o actualizar permiso de un rol en un módulo
 * Body: { rol, modulo, puede_ver, puede_crear, puede_editar, puede_eliminar }
 */
router.post('/', requireAuth, requirePermission('seguridad', 'editar'), async (req, res) => {
  const { rol, modulo, puede_ver, puede_crear, puede_editar, puede_eliminar } = req.body;
  if (!rol || !modulo) {
    return res.status(400).json({ error: 'rol y modulo requeridos', codigo: 'CAMPOS_REQUERIDOS' });
  }
  try {
    const resul = await query(
      `INSERT INTO seguridad_permisos (rol, modulo, puede_ver, puede_crear, puede_editar, puede_eliminar)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (rol, modulo) DO UPDATE SET
         puede_ver = EXCLUDED.puede_ver,
         puede_crear = EXCLUDED.puede_crear,
         puede_editar = EXCLUDED.puede_editar,
         puede_eliminar = EXCLUDED.puede_eliminar,
         actualizado_en = CURRENT_TIMESTAMP
       RETURNING id, rol, modulo, puede_ver, puede_crear, puede_editar, puede_eliminar`,
      [rol, modulo, puede_ver === true, puede_crear === true, puede_editar === true, puede_eliminar === true]
    );
    return res.status(201).json({ ok: true, permiso: resul.rows[0] });
  } catch (err) {
    console.error('Error guardando permiso:', err.message);
    return res.status(500).json({ error: 'Error al guardar permiso', codigo: 'PERMISO_SAVE_ERROR' });
  }
});

/**
 * DELETE /api/permisos/rol/:rol/modulo/:modulo - Eliminar permiso
 */
router.delete('/rol/:rol/modulo/:modulo', requireAuth, requirePermission('seguridad', 'eliminar'), async (req, res) => {
  try {
    const resul = await query(
      `DELETE FROM seguridad_permisos WHERE rol = $1 AND modulo = $2 RETURNING id, rol, modulo`,
      [req.params.rol, req.params.modulo]
    );
    if (resul.rowCount === 0) {
      return res.status(404).json({ error: 'Permiso no encontrado', codigo: 'PERMISO_NO_ENCONTRADO' });
    }
    return res.json({ ok: true, permiso: resul.rows[0], mensaje: 'Permiso eliminado' });
  } catch (err) {
    console.error('Error eliminando permiso:', err.message);
    return res.status(500).json({ error: 'Error al eliminar permiso', codigo: 'PERMISO_DELETE_ERROR' });
  }
});

module.exports = router;
