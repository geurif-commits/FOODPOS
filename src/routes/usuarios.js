const express = require('express');
const { query } = require('../db/query');
const { hashPin } = require('../auth/hash');
const { requireAuth, requirePermission } = require('../auth/middleware');
const { empresaMiddleware } = require('../middleware/empresa');

const router = express.Router();
router.use(express.json());
router.use(empresaMiddleware);

/**
 * GET /api/usuarios - Listar usuarios (permiso: usuarios.ver)
 */
router.get('/', requireAuth, requirePermission('usuarios', 'ver'), async (req, res) => {
  try {
    const resul = await query(
      `SELECT id, nombre, rol, estado, requiere_cambio_pin, ultimo_acceso, avatar_url, empresa_id, creado_en
       FROM usuarios
       WHERE empresa_id = 1
       ORDER BY id`
    );
    return res.json({ ok: true, usuarios: resul.rows });
  } catch (err) {
    console.error('Error listando usuarios:', err.message);
    return res.status(500).json({ error: 'Error al listar usuarios', codigo: 'USUARIOS_LIST_ERROR' });
  }
});

/**
 * GET /api/usuarios/:id - Obtener un usuario
 */
router.get('/:id', requireAuth, requirePermission('usuarios', 'ver'), async (req, res) => {
  try {
    const resul = await query(
      `SELECT id, nombre, rol, estado, requiere_cambio_pin, ultimo_acceso, avatar_url, empresa_id, creado_en
       FROM usuarios
       WHERE id = $1 AND empresa_id = 1`,
      [req.params.id]
    );
    if (resul.rowCount === 0) {
      return res.status(404).json({ error: 'Usuario no encontrado', codigo: 'USUARIO_NO_ENCONTRADO' });
    }
    return res.json({ ok: true, usuario: resul.rows[0] });
  } catch (err) {
    console.error('Error obteniendo usuario:', err.message);
    return res.status(500).json({ error: 'Error al obtener usuario', codigo: 'USUARIO_GET_ERROR' });
  }
});

/**
 * POST /api/usuarios - Crear usuario (permiso: usuarios.crear)
 * Body: { nombre, pin, rol, estado?, requiere_cambio_pin? }
 */
router.post('/', requireAuth, requirePermission('usuarios', 'crear'), async (req, res) => {
  const { nombre, pin, rol, estado, requiere_cambio_pin } = req.body;

  if (!nombre || !pin || !rol) {
    return res.status(400).json({ error: 'nombre, pin y rol son requeridos', codigo: 'CAMPOS_REQUERIDOS' });
  }

  try {
    const { hash } = hashPin(pin);
    const resul = await query(
      `INSERT INTO usuarios (nombre, pin_hash, rol, estado, requiere_cambio_pin, empresa_id)
       VALUES ($1, $2, $3, $4, $5, 1)
       RETURNING id, nombre, rol, estado, requiere_cambio_pin, creado_en`,
      [nombre, hash, rol, estado || 'Activo', requiere_cambio_pin === true]
    );
    return res.status(201).json({ ok: true, usuario: resul.rows[0] });
  } catch (err) {
    console.error('Error creando usuario:', err.message);
    return res.status(500).json({ error: 'Error al crear usuario', codigo: 'USUARIO_CREATE_ERROR' });
  }
});

/**
 * PUT /api/usuarios/:id - Actualizar usuario (permiso: usuarios.editar)
 * Body: { nombre?, rol?, estado?, requiere_cambio_pin? }
 */
router.put('/:id', requireAuth, requirePermission('usuarios', 'editar'), async (req, res) => {
  const { nombre, rol, estado, requiere_cambio_pin } = req.body;

  try {
    const campos = [];
    const valores = [];
    let idx = 1;
    if (nombre !== undefined) { campos.push(`nombre = $${idx++}`); valores.push(nombre); }
    if (rol !== undefined) { campos.push(`rol = $${idx++}`); valores.push(rol); }
    if (estado !== undefined) { campos.push(`estado = $${idx++}`); valores.push(estado); }
    if (requiere_cambio_pin !== undefined) { campos.push(`requiere_cambio_pin = $${idx++}`); valores.push(requiere_cambio_pin); }
    if (campos.length === 0) {
      return res.status(400).json({ error: 'Ningún campo para actualizar', codigo: 'SIN_CAMPOS' });
    }
    valores.push(req.params.id, 1);
    const resul = await query(
      `UPDATE usuarios SET ${campos.join(', ')} WHERE id = $${idx++} AND empresa_id = $${idx}
       RETURNING id, nombre, rol, estado, requiere_cambio_pin, actualizado_en`,
      valores
    );
    if (resul.rowCount === 0) {
      return res.status(404).json({ error: 'Usuario no encontrado', codigo: 'USUARIO_NO_ENCONTRADO' });
    }
    return res.json({ ok: true, usuario: resul.rows[0] });
  } catch (err) {
    console.error('Error actualizando usuario:', err.message);
    return res.status(500).json({ error: 'Error al actualizar usuario', codigo: 'USUARIO_UPDATE_ERROR' });
  }
});

/**
 * DELETE /api/usuarios/:id - Desactivar usuario (permiso: usuarios.eliminar)
 */
router.delete('/:id', requireAuth, requirePermission('usuarios', 'eliminar'), async (req, res) => {
  try {
    const resul = await query(
      `UPDATE usuarios SET estado = 'Inactivo' WHERE id = $1 AND empresa_id = 1
       RETURNING id, nombre, estado`,
      [req.params.id]
    );
    if (resul.rowCount === 0) {
      return res.status(404).json({ error: 'Usuario no encontrado', codigo: 'USUARIO_NO_ENCONTRADO' });
    }
    return res.json({ ok: true, usuario: resul.rows[0], mensaje: 'Usuario desactivado' });
  } catch (err) {
    console.error('Error desactivando usuario:', err.message);
    return res.status(500).json({ error: 'Error al desactivar usuario', codigo: 'USUARIO_DELETE_ERROR' });
  }
});

module.exports = router;
