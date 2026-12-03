const express = require('express');
const { query } = require('../db/query');
const { requireAuth, requirePermission } = require('../auth/middleware');
const { empresaMiddleware } = require('../middleware/empresa');

const router = express.Router();
router.use(express.json());
router.use(empresaMiddleware);

/**
 * GET /api/config/negocio - Configuración del negocio
 */
router.get('/negocio', requireAuth, requirePermission('configuracion', 'ver'), async (req, res) => {
  try {
    const resul = await query(`SELECT * FROM negocio_config WHERE empresa_id = 1 LIMIT 1`);
    if (resul.rowCount === 0) {
      return res.status(404).json({ error: 'Configuración de negocio no encontrada', codigo: 'CONFIG_NEGOCIO_NO_ENCONTRADA' });
    }
    if (nombre_comercial) {
      await query(`UPDATE empresas SET nombre = $1, slug = $2 WHERE id = 1`, [nombre_comercial, String(nombre_comercial).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'comercio']);
    }
    return res.json({ ok: true, config: resul.rows[0] });
  } catch (err) {
    console.error('Error obteniendo config negocio:', err.message);
    return res.status(500).json({ error: 'Error al obtener configuración de negocio', codigo: 'CONFIG_NEGOCIO_GET_ERROR' });
  }
});

/**
 * PUT /api/config/negocio - Actualizar configuración del negocio
 */
router.put('/negocio', requireAuth, requirePermission('configuracion', 'editar'), async (req, res) => {
  const {
    nombre_comercial, razon_social, rnc, telefono, direccion, provincia,
    regimen_fiscal, cobrar_itbis, cobrar_propina, tasa_usd, tasa_eur,
    propietario, email, propina_porcentaje,
  } = req.body;
  try {
    const resul = await query(
      `UPDATE negocio_config SET
        nombre_comercial = COALESCE($1, nombre_comercial),
        razon_social = COALESCE($2, razon_social),
        rnc = COALESCE($3, rnc),
        telefono = COALESCE($4, telefono),
        direccion = COALESCE($5, direccion),
        provincia = COALESCE($6, provincia),
        regimen_fiscal = COALESCE($7, regimen_fiscal),
        cobrar_itbis = COALESCE($8, cobrar_itbis),
        cobrar_propina = COALESCE($9, cobrar_propina),
        tasa_usd = COALESCE($10, tasa_usd),
        tasa_eur = COALESCE($11, tasa_eur),
        propietario = COALESCE($12, propietario),
        email = COALESCE($13, email),
        propina_porcentaje = COALESCE($14, propina_porcentaje)
       WHERE empresa_id = 1
       RETURNING *`,
      [nombre_comercial, razon_social, rnc, telefono, direccion, provincia, regimen_fiscal,
       cobrar_itbis, cobrar_propina, tasa_usd, tasa_eur, propietario, email, propina_porcentaje]
    );
    if (resul.rowCount === 0) {
      return res.status(404).json({ error: 'Configuración de negocio no encontrada', codigo: 'CONFIG_NEGOCIO_NO_ENCONTRADA' });
    }
    return res.json({ ok: true, config: resul.rows[0] });
  } catch (err) {
    console.error('Error actualizando config negocio:', err.message);
    return res.status(500).json({ error: 'Error al actualizar configuración de negocio', codigo: 'CONFIG_NEGOCIO_UPDATE_ERROR' });
  }
});

/**
 * GET /api/config/sistema - Configuración del sistema
 */
router.get('/sistema', requireAuth, requirePermission('configuracion', 'ver'), async (req, res) => {
  try {
    const resul = await query(`SELECT * FROM configuracion_sistema WHERE empresa_id = 1 LIMIT 1`);
    if (resul.rowCount === 0) {
      return res.status(404).json({ error: 'Configuración de sistema no encontrada', codigo: 'CONFIG_SISTEMA_NO_ENCONTRADA' });
    }
    return res.json({ ok: true, config: resul.rows[0] });
  } catch (err) {
    console.error('Error obteniendo config sistema:', err.message);
    return res.status(500).json({ error: 'Error al obtener configuración de sistema', codigo: 'CONFIG_SISTEMA_GET_ERROR' });
  }
});

router.put('/sistema', requireAuth, requirePermission('configuracion', 'editar'), async (req, res) => {
  const { color_primario, color_acento, tema_activo, logo_url, fondo_login_url } = req.body;
  const hex = /^#[0-9a-fA-F]{6}$/;
  if ((color_primario && !hex.test(color_primario)) || (color_acento && !hex.test(color_acento))) {
    return res.status(400).json({ error: 'Los colores deben estar en formato hexadecimal', codigo: 'COLORES_INVALIDOS' });
  }
  for (const [campo, valor] of [['logo_url', logo_url], ['fondo_login_url', fondo_login_url]]) {
    if (valor && (typeof valor !== 'string' || valor.length > 2800000 || !/^(data:image\/(png|jpeg|jpg|webp);base64,|https:\/\/)/i.test(valor))) {
      return res.status(400).json({ error: `${campo} debe ser una imagen válida`, codigo: 'IMAGEN_INVALIDA' });
    }
  }
  try {
    const r = await query(`UPDATE configuracion_sistema SET color_primario = COALESCE($1, color_primario), color_acento = COALESCE($2, color_acento), tema_activo = COALESCE($3, tema_activo), logo_url = COALESCE($4, logo_url), fondo_login_url = COALESCE($5, fondo_login_url), actualizado_en = CURRENT_TIMESTAMP WHERE empresa_id = 1 RETURNING color_primario, color_acento, tema_activo, logo_url, fondo_login_url`, [color_primario || null, color_acento || null, tema_activo || null, logo_url || null, fondo_login_url || null]);
    if (!r.rowCount) return res.status(404).json({ error: 'Configuración de sistema no encontrada', codigo: 'CONFIG_SISTEMA_NO_ENCONTRADA' });
    return res.json({ ok: true, config: r.rows[0] });
  } catch (err) {
    console.error('Error actualizando tema:', err.message);
    return res.status(500).json({ error: 'Error al guardar personalización', codigo: 'CONFIG_TEMA_UPDATE_ERROR' });
  }
});

/**
 * GET /api/config/metodos-pago - Métodos de pago
 */
router.get('/metodos-pago', requireAuth, requirePermission('configuracion', 'ver'), async (req, res) => {
  try {
    const resul = await query(
      `SELECT * FROM metodos_pago WHERE empresa_id = 1 ORDER BY orden, id`
    );
    return res.json({ ok: true, metodosPago: resul.rows });
  } catch (err) {
    console.error('Error listando métodos de pago:', err.message);
    return res.status(500).json({ error: 'Error al listar métodos de pago', codigo: 'METODOS_PAGO_LIST_ERROR' });
  }
});

module.exports = router;
