const express = require('express');
const { query } = require('../db/query');
const { requireAuth, requirePermission } = require('../auth/middleware');
const { empresaMiddleware } = require('../middleware/empresa');

const router = express.Router();
router.use(express.json());
router.use(empresaMiddleware);

/**
 * GET /api/productos - Listar productos
 * Query: categoria_id, activa, buscar
 */
router.get('/', requireAuth, requirePermission('productos', 'ver'), async (req, res) => {
  const { categoria_id, activa, buscar } = req.query;

  try {
    let sql = `SELECT p.id, p.categoria_id, p.codigo, p.nombre, p.descripcion, p.precio_venta,
                      p.costo, p.itbis, p.propina, p.activa, p.orden, p.empresa_id, p.imagen_data,
                      p.creado_en, p.actualizado_en,
                      c.nombre AS categoria_nombre
               FROM productos p
               LEFT JOIN categorias c ON c.id = p.categoria_id AND c.empresa_id = 1
               WHERE p.empresa_id = 1`;
    const params = [];
    let idx = 1;

    if (categoria_id) { sql += ` AND p.categoria_id = $${idx++}`; params.push(categoria_id); }
    if (activa !== undefined) { sql += ` AND p.activa = $${idx++}`; params.push(activa === 'true'); }
    if (buscar) { sql += ` AND p.nombre ILIKE $${idx++}`; params.push(`%${buscar}%`); }

    sql += ` ORDER BY p.orden, p.nombre`;

    const resul = await query(sql, params);
    return res.json({ ok: true, productos: resul.rows });
  } catch (err) {
    console.error('Error listando productos:', err.message);
    return res.status(500).json({ error: 'Error al listar productos', codigo: 'PRODUCTOS_LIST_ERROR' });
  }
});

/**
 * GET /api/productos/:id - Obtener un producto
 */
router.get('/:id', requireAuth, requirePermission('productos', 'ver'), async (req, res) => {
  try {
    const resul = await query(
      `SELECT p.id, p.categoria_id, p.codigo, p.nombre, p.descripcion, p.precio_venta,
                      p.costo, p.itbis, p.propina, p.activa, p.orden, p.empresa_id, p.imagen_data,
                      p.creado_en, p.actualizado_en,
                      c.nombre AS categoria_nombre
               FROM productos p
               LEFT JOIN categorias c ON c.id = p.categoria_id AND c.empresa_id = 1
               WHERE p.id = $1 AND p.empresa_id = 1`,
      [req.params.id]
    );
    if (resul.rowCount === 0) {
      return res.status(404).json({ error: 'Producto no encontrado', codigo: 'PRODUCTO_NO_ENCONTRADO' });
    }
    return res.json({ ok: true, producto: resul.rows[0] });
  } catch (err) {
    console.error('Error obteniendo producto:', err.message);
    return res.status(500).json({ error: 'Error al obtener producto', codigo: 'PRODUCTO_GET_ERROR' });
  }
});

/**
 * POST /api/productos - Crear producto
 */
router.post('/', requireAuth, requirePermission('productos', 'crear'), async (req, res) => {
  const { categoria_id, codigo, nombre, descripcion, precio_venta, costo, itbis, propina, activa, orden, imagen_data } = req.body;

  if (!nombre) {
    return res.status(400).json({ error: 'nombre requerido', codigo: 'NOMBRE_REQUERIDO' });
  }
  if (precio_venta === undefined || precio_venta === null) {
    return res.status(400).json({ error: 'precio_venta requerido', codigo: 'PRECIO_REQUERIDO' });
  }
  if (imagen_data && !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(imagen_data)) {
    return res.status(400).json({ error: 'La imagen debe ser PNG, JPG o WEBP válida', codigo: 'IMAGEN_INVALIDA' });
  }
  if (imagen_data && imagen_data.length > 2100000) {
    return res.status(400).json({ error: 'La imagen no puede superar 1.5 MB', codigo: 'IMAGEN_MUY_GRANDE' });
  }

  try {
    const resul = await query(
      `INSERT INTO productos (categoria_id, codigo, nombre, descripcion, precio_venta, costo, itbis, propina, activa, orden, imagen_data, empresa_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 1)
       RETURNING id, categoria_id, codigo, nombre, descripcion, precio_venta, costo, itbis, propina, activa, orden, imagen_data, creado_en`,
      [categoria_id || null, codigo || null, nombre, descripcion || null,
       Number(precio_venta), Number(costo) || 0, itbis === true, propina === true,
       activa !== false, orden || 0, imagen_data || null]
    );
    return res.status(201).json({ ok: true, producto: resul.rows[0] });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'El producto ya existe', codigo: 'PRODUCTO_DUPLICADO' });
    }
    console.error('Error creando producto:', err.message);
    return res.status(500).json({ error: 'Error al crear producto', codigo: 'PRODUCTO_CREATE_ERROR' });
  }
});

/**
 * PUT /api/productos/:id - Actualizar producto
 */
router.put('/:id', requireAuth, requirePermission('productos', 'editar'), async (req, res) => {
  const { categoria_id, codigo, nombre, descripcion, precio_venta, costo, itbis, propina, activa, orden, imagen_data } = req.body;

  try {
    const campos = [];
    const valores = [];
    let idx = 1;
    if (categoria_id !== undefined) { campos.push(`categoria_id = $${idx++}`); valores.push(categoria_id); }
    if (codigo !== undefined) { campos.push(`codigo = $${idx++}`); valores.push(codigo); }
    if (nombre !== undefined) { campos.push(`nombre = $${idx++}`); valores.push(nombre); }
    if (descripcion !== undefined) { campos.push(`descripcion = $${idx++}`); valores.push(descripcion); }
    if (precio_venta !== undefined) { campos.push(`precio_venta = $${idx++}`); valores.push(Number(precio_venta)); }
    if (costo !== undefined) { campos.push(`costo = $${idx++}`); valores.push(Number(costo)); }
    if (itbis !== undefined) { campos.push(`itbis = $${idx++}`); valores.push(itbis === true); }
    if (propina !== undefined) { campos.push(`propina = $${idx++}`); valores.push(propina === true); }
    if (activa !== undefined) { campos.push(`activa = $${idx++}`); valores.push(activa === true); }
    if (orden !== undefined) { campos.push(`orden = $${idx++}`); valores.push(orden); }
    if (imagen_data !== undefined) {
      if (imagen_data && !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(imagen_data)) {
        return res.status(400).json({ error: 'La imagen debe ser PNG, JPG o WEBP válida', codigo: 'IMAGEN_INVALIDA' });
      }
      if (imagen_data && imagen_data.length > 2100000) {
        return res.status(400).json({ error: 'La imagen no puede superar 1.5 MB', codigo: 'IMAGEN_MUY_GRANDE' });
      }
      campos.push(`imagen_data = $${idx++}`); valores.push(imagen_data || null);
    }
    if (campos.length === 0) {
      return res.status(400).json({ error: 'Ningún campo para actualizar', codigo: 'SIN_CAMPOS' });
    }
    campos.push(`actualizado_en = CURRENT_TIMESTAMP`);
    valores.push(req.params.id, 1);
    const resul = await query(
      `UPDATE productos SET ${campos.join(', ')} WHERE id = $${idx++} AND empresa_id = $${idx}
       RETURNING id, categoria_id, codigo, nombre, descripcion, precio_venta, costo, itbis, propina, activa, orden, imagen_data, actualizado_en`,
      valores
    );
    if (resul.rowCount === 0) {
      return res.status(404).json({ error: 'Producto no encontrado', codigo: 'PRODUCTO_NO_ENCONTRADO' });
    }
    return res.json({ ok: true, producto: resul.rows[0] });
  } catch (err) {
    console.error('Error actualizando producto:', err.message);
    return res.status(500).json({ error: 'Error al actualizar producto', codigo: 'PRODUCTO_UPDATE_ERROR' });
  }
});

/**
 * DELETE /api/productos/:id - Desactivar producto
 */
router.delete('/:id', requireAuth, requirePermission('productos', 'eliminar'), async (req, res) => {
  try {
    const resul = await query(
      `UPDATE productos SET activa = false, actualizado_en = CURRENT_TIMESTAMP
       WHERE id = $1 AND empresa_id = 1
       RETURNING id, nombre, activa`,
      [req.params.id]
    );
    if (resul.rowCount === 0) {
      return res.status(404).json({ error: 'Producto no encontrado', codigo: 'PRODUCTO_NO_ENCONTRADO' });
    }
    return res.json({ ok: true, producto: resul.rows[0], mensaje: 'Producto desactivado' });
  } catch (err) {
    console.error('Error desactivando producto:', err.message);
    return res.status(500).json({ error: 'Error al desactivar producto', codigo: 'PRODUCTO_DELETE_ERROR' });
  }
});

module.exports = router;
