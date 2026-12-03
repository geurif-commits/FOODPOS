const express = require('express');
const { query, transaction } = require('../db/query');
const { requireAuth, requirePermission } = require('../auth/middleware');
const { empresaMiddleware } = require('../middleware/empresa');

const router = express.Router();
router.use(express.json());
router.use(empresaMiddleware);

/**
 * GET /api/cuentas - Listar cuentas
 * Query: estado, mesa_id, usuario_id
 */
router.get('/', requireAuth, requirePermission('cuentas', 'ver'), async (req, res) => {
  const { estado, mesa_id, usuario_id } = req.query;

  try {
    let sql = `SELECT c.id, c.numero, c.mesa_id, c.usuario_id, c.estado, c.subtotal, c.itbis,
                      c.propina, c.total, c.fecha_apertura, c.fecha_cierre, c.notas, c.empresa_id,
                      m.codigo AS mesa_codigo, m.nombre AS mesa_nombre,
                      u.nombre AS usuario_nombre
               FROM cuentas c
               LEFT JOIN mesas m ON m.id = c.mesa_id AND m.empresa_id = 1
               LEFT JOIN usuarios u ON u.id = c.usuario_id AND u.empresa_id = 1
               WHERE c.empresa_id = 1`;
    const params = [];
    let idx = 1;

    if (estado) { sql += ` AND c.estado = $${idx++}`; params.push(estado); }
    if (mesa_id) { sql += ` AND c.mesa_id = $${idx++}`; params.push(mesa_id); }
    if (usuario_id) { sql += ` AND c.usuario_id = $${idx++}`; params.push(usuario_id); }

    sql += ` ORDER BY c.fecha_apertura DESC`;

    const resul = await query(sql, params);
    return res.json({ ok: true, cuentas: resul.rows });
  } catch (err) {
    console.error('Error listando cuentas:', err.message);
    return res.status(500).json({ error: 'Error al listar cuentas', codigo: 'CUENTAS_LIST_ERROR' });
  }
});

/**
 * GET /api/cuentas/:id - Obtener una cuenta con sus detalles
 */
router.get('/:id', requireAuth, requirePermission('cuentas', 'ver'), async (req, res) => {
  try {
    const cuentaRes = await query(
      `SELECT c.id, c.numero, c.mesa_id, c.usuario_id, c.estado, c.subtotal, c.itbis,
                      c.propina, c.total, c.fecha_apertura, c.fecha_cierre, c.notas, c.empresa_id,
                      m.codigo AS mesa_codigo, m.nombre AS mesa_nombre,
                      u.nombre AS usuario_nombre
               FROM cuentas c
               LEFT JOIN mesas m ON m.id = c.mesa_id AND m.empresa_id = 1
               LEFT JOIN usuarios u ON u.id = c.usuario_id AND u.empresa_id = 1
               WHERE c.id = $1 AND c.empresa_id = 1`,
      [req.params.id]
    );
    if (cuentaRes.rowCount === 0) {
      return res.status(404).json({ error: 'Cuenta no encontrada', codigo: 'CUENTA_NO_ENCONTRADA' });
    }

    const detallesRes = await query(
      `SELECT cd.id, cd.cuenta_id, cd.producto_id, cd.cantidad, cd.precio_unitario,
                      cd.subtotal, cd.notas, cd.creado_en, cd.empresa_id,
                      p.nombre AS producto_nombre, p.codigo AS producto_codigo
               FROM cuenta_detalles cd
               LEFT JOIN productos p ON p.id = cd.producto_id AND p.empresa_id = 1
               WHERE cd.cuenta_id = $1 AND cd.empresa_id = 1
               ORDER BY cd.creado_en`,
      [req.params.id]
    );

    return res.json({
      ok: true,
      cuenta: cuentaRes.rows[0],
      detalles: detallesRes.rows
    });
  } catch (err) {
    console.error('Error obteniendo cuenta:', err.message);
    return res.status(500).json({ error: 'Error al obtener cuenta', codigo: 'CUENTA_GET_ERROR' });
  }
});

/**
 * POST /api/cuentas - Crear cuenta (abrir pedido)
 * Body: { mesa_id?, numero?, notas? }
 */
router.post('/', requireAuth, requirePermission('cuentas', 'crear'), async (req, res) => {
  const { mesa_id, numero, notas } = req.body;

  if (!numero) {
    return res.status(400).json({ error: 'numero requerido', codigo: 'NUMERO_REQUERIDO' });
  }

  try {
    const result = await transaction(async (client) => {
      await client.query("SET app.empresa_id = '1'");

      // Si se especifica mesa, marcarla como ocupada
      if (mesa_id) {
        await client.query(
          `UPDATE mesas SET estado = 'ocupada', actualizado_en = CURRENT_TIMESTAMP
           WHERE id = $1 AND empresa_id = 1`,
          [mesa_id]
        );
      }

      const cuentaRes = await client.query(
        `INSERT INTO cuentas (numero, mesa_id, usuario_id, estado, subtotal, itbis, propina, total, notas, empresa_id)
         VALUES ($1, $2, $3, 'abierta', 0, 0, 0, 0, $4, 1)
         RETURNING id, numero, mesa_id, usuario_id, estado, subtotal, itbis, propina, total, fecha_apertura, notas`,
        [numero, mesa_id || null, req.usuario.id, notas || null]
      );
      return cuentaRes.rows[0];
    });

    return res.status(201).json({ ok: true, cuenta: result });
  } catch (err) {
    console.error('Error creando cuenta:', err.message);
    if (err.code === '23505') {
      return res.status(409).json({ error: 'El número de cuenta ya existe', codigo: 'CUENTA_DUPLICADA' });
    }
    return res.status(500).json({ error: 'Error al crear cuenta', codigo: 'CUENTA_CREATE_ERROR' });
  }
});

/**
 * POST /api/cuentas/:id/detalles - Agregar producto a la cuenta
 * Body: { producto_id, cantidad, notas? }
 */
router.post('/:id/detalles', requireAuth, requirePermission('cuentas', 'crear'), async (req, res) => {
  const { producto_id, cantidad, notas } = req.body;

  if (!producto_id) {
    return res.status(400).json({ error: 'producto_id requerido', codigo: 'PRODUCTO_ID_REQUERIDO' });
  }
  if (!cantidad || Number(cantidad) <= 0) {
    return res.status(400).json({ error: 'cantidad debe ser mayor a 0', codigo: 'CANTIDAD_INVALIDA' });
  }

  try {
    const result = await transaction(async (client) => {
      await client.query("SET app.empresa_id = '1'");

      // Verificar que la cuenta exista y esté abierta
      const cuentaRes = await client.query(
        `SELECT id, estado, subtotal, itbis, propina, total, descuento FROM cuentas WHERE id = $1 AND empresa_id = 1`,
        [req.params.id]
      );
      if (cuentaRes.rowCount === 0) {
        const err = new Error('Cuenta no encontrada');
        err.codigo = 'CUENTA_NO_ENCONTRADA';
        err.statusCode = 404;
        throw err;
      }
      const cuenta = cuentaRes.rows[0];
      if (cuenta.estado !== 'abierta') {
        const err = new Error('La cuenta no está abierta');
        err.codigo = 'CUENTA_NO_ABIERTA';
        err.statusCode = 400;
        throw err;
      }

      // Obtener precio del producto
      const productoRes = await client.query(
        `SELECT id, nombre, precio_venta, itbis, propina FROM productos WHERE id = $1 AND empresa_id = 1`,
        [producto_id]
      );
      if (productoRes.rowCount === 0) {
        const err = new Error('Producto no encontrado');
        err.codigo = 'PRODUCTO_NO_ENCONTRADO';
        err.statusCode = 404;
        throw err;
      }
      const producto = productoRes.rows[0];

      const qty = Number(cantidad);
      const precioUnitario = Number(producto.precio_venta);
      const subtotalLinea = qty * precioUnitario;

      // Consolidar el mismo producto en una sola línea del comandero.
      const existenteRes = await client.query(
        `SELECT id, cantidad, notas FROM cuenta_detalles
         WHERE cuenta_id = $1 AND producto_id = $2 AND empresa_id = 1
         ORDER BY id DESC LIMIT 1`,
        [req.params.id, producto_id]
      );
      let detalleRes;
      if (existenteRes.rowCount > 0) {
        const existente = existenteRes.rows[0];
        const nuevaCantidad = Number(existente.cantidad) + qty;
        detalleRes = await client.query(
          `UPDATE cuenta_detalles
           SET cantidad = $1, subtotal = $2, notas = COALESCE($3, notas)
           WHERE id = $4 AND empresa_id = 1
           RETURNING id, cuenta_id, producto_id, cantidad, precio_unitario, subtotal, notas, creado_en`,
          [nuevaCantidad, nuevaCantidad * precioUnitario, notas || null, existente.id]
        );
      } else {
        detalleRes = await client.query(
          `INSERT INTO cuenta_detalles (cuenta_id, producto_id, cantidad, precio_unitario, subtotal, notas, empresa_id)
           VALUES ($1, $2, $3, $4, $5, $6, 1)
           RETURNING id, cuenta_id, producto_id, cantidad, precio_unitario, subtotal, notas, creado_en`,
          [req.params.id, producto_id, qty, precioUnitario, subtotalLinea, notas || null]
        );
      }

      // Recalcular totales de la cuenta
      const totalesRes = await client.query(
        `SELECT COALESCE(SUM(subtotal), 0) AS subtotal_total FROM cuenta_detalles WHERE cuenta_id = $1 AND empresa_id = 1`,
        [req.params.id]
      );
      const nuevoSubtotal = Number(totalesRes.rows[0].subtotal_total);

      // Calcular ITBIS si el negocio lo cobra
      const configRes = await client.query(
        `SELECT cobrar_itbis, cobrar_propina, propina_porcentaje FROM negocio_config WHERE empresa_id = 1 LIMIT 1`
      );
      let itbis = 0;
      let propina = 0;
      if (configRes.rowCount > 0) {
        const cfg = configRes.rows[0];
        if (cfg.cobrar_itbis) {
          itbis = nuevoSubtotal * 0.18; // ITBIS 18% República Dominicana
        }
        if (cfg.cobrar_propina) {
          propina = nuevoSubtotal * (Number(cfg.propina_porcentaje) || 10) / 100;
        }
      }
      const descuento = Number(cuenta.descuento || 0);
      const nuevoTotal = Math.max(0, nuevoSubtotal + itbis + propina - descuento);

      await client.query(
        `UPDATE cuentas SET subtotal = $1, itbis = $2, propina = $3, total = $4
         WHERE id = $5 AND empresa_id = 1`,
        [nuevoSubtotal, itbis, propina, nuevoTotal, req.params.id]
      );

      return { detalle: detalleRes.rows[0], cuenta: { id: cuenta.id, subtotal: nuevoSubtotal, itbis, propina, total: nuevoTotal } };
    });

    return res.status(201).json({ ok: true, detalle: result.detalle, cuenta: result.cuenta });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message, codigo: err.codigo });
    }
    console.error('Error agregando detalle a cuenta:', err.message);
    return res.status(500).json({ error: 'Error al agregar producto a la cuenta', codigo: 'CUENTA_DETALLE_CREATE_ERROR' });
  }
});

/**
 * PUT /api/cuentas/:id/detalles/:detalleId - Actualizar detalle (cantidad)
 * Body: { cantidad, notas? }
 */
router.put('/:id/detalles/:detalleId', requireAuth, requirePermission('cuentas', 'editar'), async (req, res) => {
  const { cantidad, notas } = req.body;

  if (!cantidad || Number(cantidad) <= 0) {
    return res.status(400).json({ error: 'cantidad debe ser mayor a 0', codigo: 'CANTIDAD_INVALIDA' });
  }

  try {
    const result = await transaction(async (client) => {
      await client.query("SET app.empresa_id = '1'");

      // Verificar detalle
      const detalleRes = await client.query(
        `SELECT cd.id, cd.cuenta_id, cd.producto_id, cd.precio_unitario, p.itbis, p.propina
         FROM cuenta_detalles cd
         JOIN productos p ON p.id = cd.producto_id AND p.empresa_id = 1
         WHERE cd.id = $1 AND cd.cuenta_id = $2 AND cd.empresa_id = 1`,
        [req.params.detalleId, req.params.id]
      );
      if (detalleRes.rowCount === 0) {
        const err = new Error('Detalle no encontrado');
        err.codigo = 'DETALLE_NO_ENCONTRADO';
        err.statusCode = 404;
        throw err;
      }
      const detalle = detalleRes.rows[0];

      const qty = Number(cantidad);
      const precioUnitario = Number(detalle.precio_unitario);
      const subtotalLinea = qty * precioUnitario;

      await client.query(
        `UPDATE cuenta_detalles SET cantidad = $1, subtotal = $2, notas = $3
         WHERE id = $4 AND empresa_id = 1`,
        [qty, subtotalLinea, notas || null, req.params.detalleId]
      );

      // Recalcular totales
      const totalesRes = await client.query(
        `SELECT COALESCE(SUM(subtotal), 0) AS subtotal_total FROM cuenta_detalles WHERE cuenta_id = $1 AND empresa_id = 1`,
        [req.params.id]
      );
      const nuevoSubtotal = Number(totalesRes.rows[0].subtotal_total);

      const configRes = await client.query(
        `SELECT cobrar_itbis, cobrar_propina, propina_porcentaje FROM negocio_config WHERE empresa_id = 1 LIMIT 1`
      );
      let itbis = 0;
      let propina = 0;
      if (configRes.rowCount > 0) {
        const cfg = configRes.rows[0];
        if (cfg.cobrar_itbis) itbis = nuevoSubtotal * 0.18;
        if (cfg.cobrar_propina) propina = nuevoSubtotal * (Number(cfg.propina_porcentaje) || 10) / 100;
      }
      const cuentaActualRes = await client.query(`SELECT COALESCE(descuento,0) AS descuento FROM cuentas WHERE id = $1 AND empresa_id = 1`, [req.params.id]);
      const descuento = Number(cuentaActualRes.rows[0]?.descuento || 0);
      const nuevoTotal = Math.max(0, nuevoSubtotal + itbis + propina - descuento);

      await client.query(
        `UPDATE cuentas SET subtotal = $1, itbis = $2, propina = $3, total = $4 WHERE id = $5 AND empresa_id = 1`,
        [nuevoSubtotal, itbis, propina, nuevoTotal, req.params.id]
      );

      return { subtotal: nuevoSubtotal, itbis, propina, total: nuevoTotal };
    });

    return res.json({ ok: true, cuenta: result });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message, codigo: err.codigo });
    }
    console.error('Error actualizando detalle:', err.message);
    return res.status(500).json({ error: 'Error al actualizar detalle', codigo: 'CUENTA_DETALLE_UPDATE_ERROR' });
  }
});

/**
 * DELETE /api/cuentas/:id/detalles/:detalleId - Remover producto de la cuenta
 */
router.delete('/:id/detalles/:detalleId', requireAuth, requirePermission('cuentas', 'eliminar'), async (req, res) => {
  try {
    const result = await transaction(async (client) => {
      await client.query("SET app.empresa_id = '1'");

      await client.query(
        `DELETE FROM cuenta_detalles WHERE id = $1 AND cuenta_id = $2 AND empresa_id = 1`,
        [req.params.detalleId, req.params.id]
      );

      const totalesRes = await client.query(
        `SELECT COALESCE(SUM(subtotal), 0) AS subtotal_total FROM cuenta_detalles WHERE cuenta_id = $1 AND empresa_id = 1`,
        [req.params.id]
      );
      const nuevoSubtotal = Number(totalesRes.rows[0].subtotal_total);

      const configRes = await client.query(
        `SELECT cobrar_itbis, cobrar_propina, propina_porcentaje FROM negocio_config WHERE empresa_id = 1 LIMIT 1`
      );
      let itbis = 0;
      let propina = 0;
      if (configRes.rowCount > 0) {
        const cfg = configRes.rows[0];
        if (cfg.cobrar_itbis) itbis = nuevoSubtotal * 0.18;
        if (cfg.cobrar_propina) propina = nuevoSubtotal * (Number(cfg.propina_porcentaje) || 10) / 100;
      }
      const cuentaActualRes = await client.query(`SELECT COALESCE(descuento,0) AS descuento FROM cuentas WHERE id = $1 AND empresa_id = 1`, [req.params.id]);
      const descuento = Number(cuentaActualRes.rows[0]?.descuento || 0);
      const nuevoTotal = Math.max(0, nuevoSubtotal + itbis + propina - descuento);

      await client.query(
        `UPDATE cuentas SET subtotal = $1, itbis = $2, propina = $3, total = $4 WHERE id = $5 AND empresa_id = 1`,
        [nuevoSubtotal, itbis, propina, nuevoTotal, req.params.id]
      );

      return { subtotal: nuevoSubtotal, itbis, propina, total: nuevoTotal };
    });

    return res.json({ ok: true, cuenta: result, mensaje: 'Producto removido de la cuenta' });
  } catch (err) {
    console.error('Error removiendo detalle:', err.message);
    return res.status(500).json({ error: 'Error al remover producto de la cuenta', codigo: 'CUENTA_DETALLE_DELETE_ERROR' });
  }
});

/**
 * POST /api/cuentas/:id/descuento - Aplicar un descuento autorizado.
 * Solo Administrador o Supervisor pueden autorizarlo.
 */
router.post('/:id/descuento', requireAuth, requirePermission('cuentas', 'editar'), async (req, res) => {
  if (!['Administrador', 'Dueño', 'Supervisor'].includes(req.usuario.rol)) {
    return res.status(403).json({ error: 'Se requiere autorización para aplicar descuentos', codigo: 'DESCUENTO_NO_AUTORIZADO' });
  }
  const descuento = Number(req.body.descuento);
  const motivo = String(req.body.motivo || '').trim();
  if (!Number.isFinite(descuento) || descuento < 0 || !motivo) {
    return res.status(400).json({ error: 'Descuento y motivo son requeridos', codigo: 'DESCUENTO_INVALIDO' });
  }
  try {
    const resultado = await transaction(async (client) => {
      const cuentaRes = await client.query(`SELECT id, estado, subtotal, itbis, propina FROM cuentas WHERE id = $1 AND empresa_id = 1 FOR UPDATE`, [req.params.id]);
      if (!cuentaRes.rowCount) { const e = new Error('Cuenta no encontrada'); e.statusCode = 404; e.codigo = 'CUENTA_NO_ENCONTRADA'; throw e; }
      const cuenta = cuentaRes.rows[0];
      if (cuenta.estado !== 'abierta') { const e = new Error('La cuenta no está abierta'); e.statusCode = 400; e.codigo = 'CUENTA_NO_ABIERTA'; throw e; }
      const maximo = Number(cuenta.subtotal) + Number(cuenta.itbis) + Number(cuenta.propina);
      if (descuento > maximo) { const e = new Error('El descuento no puede superar el total'); e.statusCode = 400; e.codigo = 'DESCUENTO_EXCESIVO'; throw e; }
      const total = maximo - descuento;
      const updated = await client.query(`UPDATE cuentas SET descuento = $1, descuento_autorizado_por = $2, descuento_motivo = $3, total = $4 WHERE id = $5 AND empresa_id = 1 RETURNING id, descuento, descuento_motivo, total`, [descuento, req.usuario.id, motivo, total, req.params.id]);
      await client.query(`INSERT INTO auditoria_operaciones (usuario_id, accion, entidad, entidad_id, detalle, ip, empresa_id) VALUES ($1, 'descuento_autorizado', 'cuentas', $2, $3, $4, 1)`, [req.usuario.id, req.params.id, JSON.stringify({ descuento, motivo, total }), req.ip || null]);
      return updated.rows[0];
    });
    return res.json({ ok: true, cuenta: resultado });
  } catch (err) {
    if (err.statusCode) return res.status(err.statusCode).json({ error: err.message, codigo: err.codigo });
    console.error('Error aplicando descuento:', err.message);
    return res.status(500).json({ error: 'Error al aplicar descuento', codigo: 'DESCUENTO_ERROR' });
  }
});

/**
 * POST /api/cuentas/:id/cerrar - Cerrar cuenta (registrar venta)
 * Body: { metodo_pago?, monto_efectivo?, monto_tarjeta?, monto_transferencia?, efectivo_recibido? }
 */
router.post('/:id/cerrar', requireAuth, requirePermission('cuentas', 'editar'), async (req, res) => {
  const { metodo_pago, monto_efectivo, monto_tarjeta, monto_transferencia, efectivo_recibido,
    referencia_tarjeta, referencia_transferencia, idempotencia } = req.body;

  try {
    const result = await transaction(async (client) => {
      await client.query("SET app.empresa_id = '1'");

      // Verificar cuenta abierta
      const cuentaRes = await client.query(
        `SELECT id, estado, subtotal, itbis, propina, total, mesa_id, descuento, idempotencia,
                efectivo, tarjeta, transferencia, efectivo_recibido, cambio
         FROM cuentas WHERE id = $1 AND empresa_id = 1`,
        [req.params.id]
      );
      if (cuentaRes.rowCount === 0) {
        const err = new Error('Cuenta no encontrada');
        err.codigo = 'CUENTA_NO_ENCONTRADA';
        err.statusCode = 404;
        throw err;
      }
      const cuenta = cuentaRes.rows[0];
      if (cuenta.estado !== 'abierta') {
        if (idempotencia && cuenta.idempotencia === idempotencia) {
          return { duplicada: true, cuenta, pagos: { efectivo: Number(cuenta.efectivo), tarjeta: Number(cuenta.tarjeta),
            transferencia: Number(cuenta.transferencia), efectivo_recibido: Number(cuenta.efectivo_recibido), cambio: Number(cuenta.cambio) } };
        }
        const err = new Error('La cuenta ya está cerrada');
        err.codigo = 'CUENTA_YA_CERRADA';
        err.statusCode = 400;
        throw err;
      }

      const montoEfectivo = Number(monto_efectivo) || 0;
      const montoTarjeta = Number(monto_tarjeta) || 0;
      const montoTransferencia = Number(monto_transferencia) || 0;
      if (![montoEfectivo, montoTarjeta, montoTransferencia].every(Number.isFinite) ||
          [montoEfectivo, montoTarjeta, montoTransferencia].some((m) => m < 0)) {
        const err = new Error('Los montos de pago deben ser válidos');
        err.codigo = 'PAGO_INVALIDO'; err.statusCode = 400; throw err;
      }
      const totalPagado = montoEfectivo + montoTarjeta + montoTransferencia;
      if (Math.abs(totalPagado - Number(cuenta.total)) > 0.01) {
        const err = new Error('La distribución de pagos debe coincidir con el total de la cuenta');
        err.codigo = 'PAGO_NO_COINCIDE_TOTAL'; err.statusCode = 400; throw err;
      }
      const recibido = efectivo_recibido === undefined ? montoEfectivo : Number(efectivo_recibido);
      if (!Number.isFinite(recibido) || recibido < montoEfectivo) {
        const err = new Error('El efectivo recibido no puede ser menor al efectivo aplicado');
        err.codigo = 'EFECTIVO_RECIBIDO_INVALIDO'; err.statusCode = 400; throw err;
      }
      const cambio = Math.max(0, recibido - montoEfectivo);

      const aperturaRes = await client.query(
        `SELECT id FROM aperturas_caja WHERE estado = 'Abierta' AND empresa_id = 1 AND usuario_id = $1 ORDER BY fecha DESC LIMIT 1`,
        [req.usuario.id]
      );
      if (aperturaRes.rowCount === 0) {
        const err = new Error('Debe abrir una caja antes de registrar la venta');
        err.codigo = 'CAJA_REQUERIDA'; err.statusCode = 400; throw err;
      }
      const aperturaId = aperturaRes.rows[0].id;

      // Marcar cuenta como cerrada
      await client.query(
        `UPDATE cuentas
         SET estado = 'cerrada', fecha_cierre = CURRENT_TIMESTAMP,
             efectivo = $2, tarjeta = $3, transferencia = $4, apertura_id = $5,
             efectivo_recibido = $6, cambio = $7, referencia_tarjeta = $8,
             referencia_transferencia = $9, idempotencia = $10
         WHERE id = $1 AND empresa_id = 1`,
        [req.params.id, montoEfectivo, montoTarjeta, montoTransferencia, aperturaId, recibido, cambio,
          referencia_tarjeta || null, referencia_transferencia || null, idempotencia || null]
      );
      await client.query(
        `INSERT INTO auditoria_operaciones (usuario_id, accion, entidad, entidad_id, detalle, ip, empresa_id)
         VALUES ($1, 'venta_cerrada', 'cuentas', $2, $3, $4, 1)`,
        [req.usuario.id, req.params.id, JSON.stringify({ total: Number(cuenta.total), apertura_id: aperturaId,
          pagos: { efectivo: montoEfectivo, tarjeta: montoTarjeta, transferencia: montoTransferencia } }), req.ip || null]
      );

      // Liberar mesa
      if (cuenta.mesa_id) {
        await client.query(
          `UPDATE mesas SET estado = 'disponible', actualizado_en = CURRENT_TIMESTAMP
           WHERE id = $1 AND empresa_id = 1`,
          [cuenta.mesa_id]
        );
      }

      return {
        cuenta: {
          id: cuenta.id,
          numero: cuenta.numero,
          estado: 'cerrada',
          subtotal: cuenta.subtotal,
          itbis: cuenta.itbis,
          propina: cuenta.propina,
          total: cuenta.total,
          fecha_cierre: new Date().toISOString()
        },
        pagos: { efectivo: montoEfectivo, tarjeta: montoTarjeta, transferencia: montoTransferencia,
          efectivo_recibido: recibido, cambio }
      };
    });

    return res.json({ ok: true, cuenta: result.cuenta, pagos: result.pagos, mensaje: 'Cuenta cerrada exitosamente' });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message, codigo: err.codigo });
    }
    console.error('Error cerrando cuenta:', err.message);
    return res.status(500).json({ error: 'Error al cerrar cuenta', codigo: 'CUENTA_CERRAR_ERROR' });
  }
});

/**
 * PUT /api/cuentas/:id - Actualizar cuenta (notas, etc.)
 */
router.put('/:id', requireAuth, requirePermission('cuentas', 'editar'), async (req, res) => {
  const { notas, estado } = req.body;

  try {
    const campos = [];
    const valores = [];
    let idx = 1;
    if (notas !== undefined) { campos.push(`notas = $${idx++}`); valores.push(notas); }
    if (estado !== undefined) { campos.push(`estado = $${idx++}`); valores.push(estado); }
    if (campos.length === 0) {
      return res.status(400).json({ error: 'Ningún campo para actualizar', codigo: 'SIN_CAMPOS' });
    }
    valores.push(req.params.id, 1);
    const resul = await query(
      `UPDATE cuentas SET ${campos.join(', ')} WHERE id = $${idx++} AND empresa_id = $${idx}
       RETURNING id, numero, estado, notas`,
      valores
    );
    if (resul.rowCount === 0) {
      return res.status(404).json({ error: 'Cuenta no encontrada', codigo: 'CUENTA_NO_ENCONTRADA' });
    }
    return res.json({ ok: true, cuenta: resul.rows[0] });
  } catch (err) {
    console.error('Error actualizando cuenta:', err.message);
    return res.status(500).json({ error: 'Error al actualizar cuenta', codigo: 'CUENTA_UPDATE_ERROR' });
  }
});

/**
 * DELETE /api/cuentas/:id - Anular cuenta
 */
router.delete('/:id', requireAuth, requirePermission('cuentas', 'eliminar'), async (req, res) => {
  try {
    const resul = await query(
      `UPDATE cuentas SET estado = 'anulada', fecha_cierre = CURRENT_TIMESTAMP
       WHERE id = $1 AND empresa_id = 1
       RETURNING id, numero, estado`,
      [req.params.id]
    );
    if (resul.rowCount === 0) {
      return res.status(404).json({ error: 'Cuenta no encontrada', codigo: 'CUENTA_NO_ENCONTRADA' });
    }
    return res.json({ ok: true, cuenta: resul.rows[0], mensaje: 'Cuenta anulada' });
  } catch (err) {
    console.error('Error anulando cuenta:', err.message);
    return res.status(500).json({ error: 'Error al anular cuenta', codigo: 'CUENTA_DELETE_ERROR' });
  }
});

module.exports = router;
