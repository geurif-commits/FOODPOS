const express = require('express');
const { query, transaction } = require('../db/query');
const { requireAuth, requirePermission } = require('../auth/middleware');
const { empresaMiddleware } = require('../middleware/empresa');

const router = express.Router();
router.use(express.json());
router.use(empresaMiddleware);

function puedeVerTodasLasCajas(usuario) {
  return ['Administrador', 'Dueño', 'Supervisor'].includes(usuario.rol);
}

/* =====================================================================
   APERTURAS DE CAJA
   ===================================================================== */

/**
 * GET /api/caja/aperturas - Listar aperturas de caja
 * Query: estado, desde, hasta
 */
router.get('/aperturas', requireAuth, requirePermission('caja', 'ver'), async (req, res) => {
  const { estado, desde, hasta } = req.query;

  try {
    let sql = `SELECT a.id, a.usuario_id, a.monto_inicial, a.notas, a.fecha, a.estado,
                      a.empresa_id, a.sucursal_id,
                      u.nombre AS usuario_nombre
               FROM aperturas_caja a
               JOIN usuarios u ON u.id = a.usuario_id AND u.empresa_id = 1
               WHERE a.empresa_id = 1`;
    const params = [];
    let idx = 1;

    if (estado) { sql += ` AND a.estado = $${idx++}`; params.push(estado); }
    if (desde) { sql += ` AND a.fecha >= $${idx++}`; params.push(desde); }
    if (hasta) { sql += ` AND a.fecha <= $${idx++}`; params.push(hasta); }
    if (!puedeVerTodasLasCajas(req.usuario)) { sql += ` AND a.usuario_id = $${idx++}`; params.push(req.usuario.id); }

    sql += ` ORDER BY a.fecha DESC`;

    const resul = await query(sql, params);
    return res.json({ ok: true, aperturas: resul.rows });
  } catch (err) {
    console.error('Error listando aperturas de caja:', err.message);
    return res.status(500).json({ error: 'Error al listar aperturas de caja', codigo: 'APERTURAS_LIST_ERROR' });
  }
});

/**
 * GET /api/caja/aperturas/:id - Obtener una apertura
 */
router.get('/aperturas/:id', requireAuth, requirePermission('caja', 'ver'), async (req, res) => {
  try {
    const resul = await query(
      `SELECT a.id, a.usuario_id, a.monto_inicial, a.notas, a.fecha, a.estado,
              a.empresa_id, a.sucursal_id,
              u.nombre AS usuario_nombre
       FROM aperturas_caja a
       JOIN usuarios u ON u.id = a.usuario_id AND u.empresa_id = 1
       WHERE a.id = $1 AND a.empresa_id = 1${puedeVerTodasLasCajas(req.usuario) ? '' : ' AND a.usuario_id = $2'}`,
      puedeVerTodasLasCajas(req.usuario) ? [req.params.id] : [req.params.id, req.usuario.id]
    );
    if (resul.rowCount === 0) {
      return res.status(404).json({ error: 'Apertura de caja no encontrada', codigo: 'APERTURA_NO_ENCONTRADA' });
    }
    return res.json({ ok: true, apertura: resul.rows[0] });
  } catch (err) {
    console.error('Error obteniendo apertura de caja:', err.message);
    return res.status(500).json({ error: 'Error al obtener apertura de caja', codigo: 'APERTURA_GET_ERROR' });
  }
});

/**
 * POST /api/caja/aperturas - Abrir sesión de caja
 * Body: { monto_inicial, notas?, sucursal_id? }
 */
router.post('/aperturas', requireAuth, requirePermission('caja', 'crear'), async (req, res) => {
  const { monto_inicial, notas, sucursal_id } = req.body;

  if (monto_inicial === undefined || monto_inicial === null) {
    return res.status(400).json({ error: 'monto_inicial requerido', codigo: 'MONTO_INICIAL_REQUERIDO' });
  }

  try {
    const result = await transaction(async (client) => {
      await client.query("SET app.empresa_id = '1'");

      // Verificar que no haya una apertura abierta para este usuario
      const aperturaAbierta = await client.query(
        `SELECT id FROM aperturas_caja WHERE usuario_id = $1 AND estado = 'Abierta' AND empresa_id = 1`,
        [req.usuario.id]
      );
      if (aperturaAbierta.rowCount > 0) {
        const err = new Error('Ya tiene una caja abierta');
        err.codigo = 'CAZ_YA_ABIERTA';
        err.statusCode = 409;
        throw err;
      }

      const aperturaRes = await client.query(
        `INSERT INTO aperturas_caja (usuario_id, monto_inicial, notas, fecha, estado, empresa_id, sucursal_id)
         VALUES ($1, $2, $3, CURRENT_TIMESTAMP, 'Abierta', 1, $4)
         RETURNING id, usuario_id, monto_inicial, notas, fecha, estado, empresa_id, sucursal_id`,
        [req.usuario.id, Number(monto_inicial), notas || null, sucursal_id || null]
      );
      const apertura = aperturaRes.rows[0];
      if (!puedeVerTodasLasCajas(req.usuario) && apertura.usuario_id !== req.usuario.id) {
        const err = new Error('Solo puede cerrar su propia sesión de caja');
        err.codigo = 'CAJA_AJENA'; err.statusCode = 403; throw err;
      }
      apertura.monto_inicial = Number(apertura.monto_inicial);
      return apertura;
    });

    return res.status(201).json({ ok: true, apertura: result });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message, codigo: err.codigo });
    }
    console.error('Error abriendo caja:', err.message);
    return res.status(500).json({ error: 'Error al abrir caja', codigo: 'APERTURA_CREATE_ERROR' });
  }
});

/**
 * POST /api/caja/aperturas/:id/cerrar - Cerrar sesión de caja
 * Body: {}
 */
router.post('/aperturas/:id/cerrar', requireAuth, requirePermission('caja', 'editar'), async (req, res) => {
  try {
    const result = await transaction(async (client) => {
      await client.query("SET app.empresa_id = '1'");

      // Verificar apertura
      const aperturaRes = await client.query(
        `SELECT id, usuario_id, monto_inicial, estado, fecha FROM aperturas_caja WHERE id = $1 AND empresa_id = 1`,
        [req.params.id]
      );
      if (aperturaRes.rowCount === 0) {
        const err = new Error('Apertura de caja no encontrada');
        err.codigo = 'APERTURA_NO_ENCONTRADA';
        err.statusCode = 404;
        throw err;
      }
      const apertura = aperturaRes.rows[0];
      if (apertura.estado !== 'Abierta') {
        const err = new Error('La caja ya está cerrada');
        err.codigo = 'CAZA_YA_CERRADA';
        err.statusCode = 400;
        throw err;
      }

      // Calcular totales de movimientos
      const movimientosRes = await client.query(
        `SELECT tipo, SUM(monto) AS total FROM movimientos_caja
         WHERE apertura_id = $1 AND empresa_id = 1 AND anulado_en IS NULL
         GROUP BY tipo`,
        [req.params.id]
      );
      let entradas = 0;
      let retiros = 0;
      let gastos = 0;
      for (const m of movimientosRes.rows) {
        if (m.tipo === 'entrada') entradas = Number(m.total);
        if (m.tipo === 'retiro') retiros = Number(m.total);
        if (m.tipo === 'gasto') gastos = Number(m.total);
      }

      // Calcular ventas de cuentas cerradas en esta apertura
      // Las ventas se asocian a aperturas de caja via cuenta
      const ventasRes = await client.query(
        `SELECT c.total, c.efectivo, c.tarjeta, c.transferencia
         FROM cuentas c
         WHERE c.estado = 'cerrada' AND c.empresa_id = 1 AND c.apertura_id = $1`,
        [req.params.id]
      );
      let totalVentasEfectivo = 0;
      let totalVentasTarjeta = 0;
      let totalVentasTransferencia = 0;
      let totalVentas = 0;
      for (const v of ventasRes.rows) {
        totalVentas += Number(v.total);
        totalVentasEfectivo += Number(v.efectivo);
        totalVentasTarjeta += Number(v.tarjeta);
        totalVentasTransferencia += Number(v.transferencia);
      }

      // Efectivo esperado = fondo inicial + ventas efectivo + entradas - retiros - gastos
      const efectivoEsperado = Number(apertura.monto_inicial) + totalVentasEfectivo + entradas - retiros - gastos;

      const cierreRes = await client.query(
        `INSERT INTO historial_cierres (
          usuario_id, usuario_nombre, fecha_apertura, fecha_cierre,
          monto_inicial, total_ventas, efectivo, tarjeta, transferencia,
          total_itbis, total_propina, total_facturas,
          total_entradas, total_desembolsos, efectivo_esperado,
          empresa_id
        )
        VALUES ($1, $2, $3, CURRENT_TIMESTAMP, $4, $5, $6, $7, $8, 0, 0, 0, $9, $10, $11, 1)
        RETURNING id`,
        [
          apertura.usuario_id,
          req.usuario.nombre,
          apertura.fecha,
          Number(apertura.monto_inicial),
          totalVentas,
          totalVentasEfectivo,
          totalVentasTarjeta,
          totalVentasTransferencia,
          entradas,
          retiros + gastos,
          efectivoEsperado,
        ]
      );

      // Marcar apertura como cerrada
      await client.query(
        `UPDATE aperturas_caja SET estado = 'Cerrada' WHERE id = $1 AND empresa_id = 1`,
        [req.params.id]
      );
      await client.query(
        `INSERT INTO auditoria_operaciones (usuario_id, accion, entidad, entidad_id, detalle, ip, empresa_id)
         VALUES ($1, 'cierre_caja', 'historial_cierres', $2, $3, $4, 1)`,
        [req.usuario.id, cierreRes.rows[0].id, JSON.stringify({ apertura_id: req.params.id, efectivo_esperado: efectivoEsperado }), req.ip || null]
      );

      return { cierreId: cierreRes.rows[0].id, efectivoEsperado };
    });

    return res.json({ ok: true, cierre: result });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message, codigo: err.codigo });
    }
    console.error('Error cerrando caja:', err.message);
    return res.status(500).json({ error: 'Error al cerrar caja', codigo: 'APERTURA_CERRAR_ERROR' });
  }
});

/* =====================================================================
   MOVIMIENTOS DE CAJA
   ===================================================================== */

/**
 * GET /api/caja/movimientos - Listar movimientos de caja
 * Query: apertura_id, tipo, desde, hasta
 */
router.get('/movimientos', requireAuth, requirePermission('caja', 'ver'), async (req, res) => {
  const { apertura_id, tipo, desde, hasta } = req.query;

  try {
    let sql = `SELECT m.id, m.apertura_id, m.tipo, m.monto, m.concepto, m.categoria,
                      m.beneficiario, m.notas, m.usuario_id, m.fecha,
                      m.anulado_en, m.anulado_por, m.motivo_anulacion,
                      u.nombre AS usuario_nombre,
                      a.fecha AS apertura_fecha
               FROM movimientos_caja m
               JOIN usuarios u ON u.id = m.usuario_id AND u.empresa_id = 1
               LEFT JOIN aperturas_caja a ON a.id = m.apertura_id AND a.empresa_id = 1
               WHERE m.empresa_id = 1 AND m.anulado_en IS NULL`;
    const params = [];
    let idx = 1;

    if (apertura_id) { sql += ` AND m.apertura_id = $${idx++}`; params.push(apertura_id); }
    if (tipo) { sql += ` AND m.tipo = $${idx++}`; params.push(tipo); }
    if (desde) { sql += ` AND m.fecha >= $${idx++}`; params.push(desde); }
    if (hasta) { sql += ` AND m.fecha <= $${idx++}`; params.push(hasta); }
    if (!puedeVerTodasLasCajas(req.usuario)) { sql += ` AND a.usuario_id = $${idx++}`; params.push(req.usuario.id); }

    sql += ` ORDER BY m.fecha DESC`;

    const resul = await query(sql, params);
    return res.json({ ok: true, movimientos: resul.rows });
  } catch (err) {
    console.error('Error listando movimientos de caja:', err.message);
    return res.status(500).json({ error: 'Error al listar movimientos de caja', codigo: 'MOVIMIENTOS_LIST_ERROR' });
  }
});

/**
 * POST /api/caja/movimientos - Crear movimiento de caja
 * Body: { apertura_id, tipo, monto, concepto, categoria?, beneficiario?, notas? }
 */
router.post('/movimientos', requireAuth, requirePermission('caja', 'crear'), async (req, res) => {
  const { apertura_id, tipo, monto, concepto, categoria, beneficiario, notas } = req.body;

  if (!apertura_id) {
    return res.status(400).json({ error: 'apertura_id requerido', codigo: 'APERTURA_ID_REQUERIDO' });
  }
  if (!tipo) {
    return res.status(400).json({ error: 'tipo requerido', codigo: 'TIPO_REQUERIDO' });
  }
  if (!['entrada', 'retiro', 'gasto'].includes(tipo)) {
    return res.status(400).json({ error: 'tipo inválido', codigo: 'TIPO_INVALIDO' });
  }
  if (monto === undefined || monto === null || !Number.isFinite(Number(monto)) || Number(monto) <= 0) {
    return res.status(400).json({ error: 'monto debe ser mayor a 0', codigo: 'MONTO_INVALIDO' });
  }
  if (!concepto) {
    return res.status(400).json({ error: 'concepto requerido', codigo: 'CONCEPTO_REQUERIDO' });
  }

  try {
    const result = await transaction(async (client) => {
      await client.query("SET app.empresa_id = '1'");

      // Verificar apertura abierta
      const aperturaRes = await client.query(
        `SELECT id, usuario_id, estado FROM aperturas_caja WHERE id = $1 AND empresa_id = 1`,
        [apertura_id]
      );
      if (aperturaRes.rowCount === 0) {
        const err = new Error('Apertura de caja no encontrada');
        err.codigo = 'APERTURA_NO_ENCONTRADA';
        err.statusCode = 404;
        throw err;
      }
      if (!puedeVerTodasLasCajas(req.usuario) && aperturaRes.rows[0].usuario_id !== req.usuario.id) {
        const err = new Error('No puede operar la caja de otro cajero'); err.codigo = 'CAJA_AJENA'; err.statusCode = 403; throw err;
      }
      if (aperturaRes.rows[0].estado !== 'Abierta') {
        const err = new Error('La caja no está abierta');
        err.codigo = 'CAZA_CERRADA';
        err.statusCode = 400;
        throw err;
      }

      const movimientoRes = await client.query(
        `INSERT INTO movimientos_caja (empresa_id, apertura_id, tipo, monto, concepto, categoria, beneficiario, notas, usuario_id, fecha)
         VALUES (1, $1, $2, $3, $4, $5, $6, $7, $8, CURRENT_TIMESTAMP)
         RETURNING id, apertura_id, tipo, monto, concepto, categoria, beneficiario, notas, usuario_id, fecha`,
        [apertura_id, tipo, Number(monto), concepto, categoria || null, beneficiario || null, notas || null, req.usuario.id]
      );
      const movimiento = movimientoRes.rows[0];
      movimiento.monto = Number(movimiento.monto);
      await client.query(
        `INSERT INTO auditoria_operaciones (usuario_id, accion, entidad, entidad_id, detalle, ip, empresa_id)
         VALUES ($1, 'movimiento_caja', 'movimientos_caja', $2, $3, $4, 1)`,
        [req.usuario.id, movimiento.id, JSON.stringify({ apertura_id, tipo, monto: Number(monto), concepto }), req.ip || null]
      );
      return movimiento;
    });

    return res.status(201).json({ ok: true, movimiento: result });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message, codigo: err.codigo });
    }
    console.error('Error creando movimiento de caja:', err.message);
    return res.status(500).json({ error: 'Error al crear movimiento de caja', codigo: 'MOVIMIENTO_CREATE_ERROR' });
  }
});

/**
 * PUT /api/caja/movimientos/:id - Anular movimiento de caja
 */
router.put('/movimientos/:id/anular', requireAuth, requirePermission('caja', 'editar'), async (req, res) => {
  const { motivo_anulacion } = req.body;

  if (!motivo_anulacion) {
    return res.status(400).json({ error: 'motivo_anulacion requerido', codigo: 'MOTIVO_ANULACION_REQUERIDO' });
  }

  try {
    const result = await transaction(async (client) => {
      await client.query("SET app.empresa_id = '1'");

      const movimientoRes = await client.query(
        `SELECT id, estado, anulado_en FROM movimientos_caja WHERE id = $1 AND empresa_id = 1`,
        [req.params.id]
      );
      if (movimientoRes.rowCount === 0) {
        const err = new Error('Movimiento no encontrado');
        err.codigo = 'MOVIMIENTO_NO_ENCONTRADO';
        err.statusCode = 404;
        throw err;
      }
      if (movimientoRes.rows[0].anulado_en) {
        const err = new Error('El movimiento ya está anulado');
        err.codigo = 'MOVIMIENTO_YA_ANULADO';
        err.statusCode = 400;
        throw err;
      }

      await client.query(
        `UPDATE movimientos_caja SET anulado_en = CURRENT_TIMESTAMP, anulado_por = $1, motivo_anulacion = $2
         WHERE id = $3 AND empresa_id = 1
         RETURNING id, anulado_en, anulado_por, motivo_anulacion`,
        [req.usuario.id, motivo_anulacion, req.params.id]
      );
      return { id: req.params.id };
    });

    return res.json({ ok: true, movimiento: result, mensaje: 'Movimiento anulado' });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message, codigo: err.codigo });
    }
    console.error('Error anulando movimiento:', err.message);
    return res.status(500).json({ error: 'Error al anular movimiento', codigo: 'MOVIMIENTO_ANULAR_ERROR' });
  }
});

/* =====================================================================
   ARQUEOS DE CAJA
   ===================================================================== */

/**
 * GET /api/caja/arqueos - Listar arqueos de caja
 */
router.get('/arqueos', requireAuth, requirePermission('caja', 'ver'), async (req, res) => {
  try {
    const resul = await query(
      `SELECT a.id, a.usuario_id, a.efectivo_sistema, a.efectivo_contado, a.diferencia_efectivo,
              a.tarjeta_sistema, a.tarjeta_reportado, a.transferencia_sistema, a.transferencia_reportado,
              a.notas, a.fecha, a.usd_contado, a.tasa_usd, a.eur_contado, a.tasa_eur,
              a.monto_inicial, a.entradas_caja, a.desembolsos_caja, a.efectivo_esperado,
              u.nombre AS usuario_nombre
       FROM arqueos_caja a
       JOIN usuarios u ON u.id = a.usuario_id AND u.empresa_id = 1
       WHERE a.empresa_id = 1
       ORDER BY a.fecha DESC`);
    return res.json({ ok: true, arqueos: resul.rows });
  } catch (err) {
    console.error('Error listando arqueos de caja:', err.message);
    return res.status(500).json({ error: 'Error al listar arqueos de caja', codigo: 'ARQUEOS_LIST_ERROR' });
  }
});

/**
 * POST /api/caja/arqueos - Registrar arqueo de caja
 * Body: { efectivo_contado, tarjeta_reportado?, transferencia_reportado?, notas?, usd_contado?, eur_contado? }
 */
router.post('/arqueos', requireAuth, requirePermission('caja', 'crear'), async (req, res) => {
  const { efectivo_contado, tarjeta_reportado, transferencia_reportado, notas, usd_contado, eur_contado } = req.body;

  if (efectivo_contado === undefined || efectivo_contado === null) {
    return res.status(400).json({ error: 'efectivo_contado requerido', codigo: 'EFECTIVO_CONTADO_REQUERIDO' });
  }

  try {
    const result = await transaction(async (client) => {
      await client.query("SET app.empresa_id = '1'");

      // Obtener la última apertura abierta para calcular efectivo del sistema
      const aperturaRes = await client.query(
        `SELECT id, monto_inicial, usuario_id FROM aperturas_caja WHERE estado = 'Abierta' AND empresa_id = 1 AND usuario_id = $1 ORDER BY fecha DESC LIMIT 1`,
        [req.usuario.id]
      );
      if (aperturaRes.rowCount === 0) {
        const err = new Error('No hay caja abierta');
        err.codigo = 'CAZA_NO_ABIERTA';
        err.statusCode = 400;
        throw err;
      }
      const apertura = aperturaRes.rows[0];

      // Calcular efectivo del sistema
      const movimientosRes = await client.query(
        `SELECT tipo, SUM(monto) AS total FROM movimientos_caja
         WHERE apertura_id = $1 AND empresa_id = 1 AND anulado_en IS NULL
         GROUP BY tipo`,
        [apertura.id]
      );
      let entradas = 0, retiros = 0, gastos = 0;
      for (const m of movimientosRes.rows) {
        if (m.tipo === 'entrada') entradas = Number(m.total);
        if (m.tipo === 'retiro') retiros = Number(m.total);
        if (m.tipo === 'gasto') gastos = Number(m.total);
      }
      const efectivoSistema = Number(apertura.monto_inicial) + entradas - retiros - gastos;

      // Calcular totales de tarjeta y transferencia del sistema
      const pagosRes = await client.query(
        `SELECT SUM(COALESCE(tarjeta,0)) AS total_tarjeta, SUM(COALESCE(transferencia,0)) AS total_transferencia
         FROM cuentas WHERE estado = 'cerrada' AND empresa_id = 1 AND apertura_id = $1`,
        [apertura.id]
      );
      const tarjetaSistema = Number(pagosRes.rows[0].total_tarjeta) || 0;
      const transferenciaSistema = Number(pagosRes.rows[0].total_transferencia) || 0;

      const diferenciaEfectivo = Number(efectivo_contado) - efectivoSistema;

      const arqueoRes = await client.query(
        `INSERT INTO arqueos_caja (
          usuario_id, efectivo_sistema, efectivo_contado, diferencia_efectivo,
          tarjeta_sistema, tarjeta_reportado, transferencia_sistema, transferencia_reportado,
          notas, fecha, usd_contado, tasa_usd, eur_contado, tasa_eur,
          monto_inicial, entradas_caja, desembolsos_caja, efectivo_esperado,
          empresa_id
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, CURRENT_TIMESTAMP, $10, $11, $12, $13, $14, $15, $16, $17, 1)
        RETURNING id`,
        [
          req.usuario.id,
          efectivoSistema,
          Number(efectivo_contado),
          diferenciaEfectivo,
          tarjetaSistema,
          Number(tarjeta_reportado) || 0,
          transferenciaSistema,
          Number(transferencia_reportado) || 0,
          notas || null,
          usd_contado || null,
          usd_contado ? 60 : null,
          eur_contado || null,
          eur_contado ? 65 : null,
          Number(apertura.monto_inicial),
          entradas,
          retiros + gastos,
          Number(apertura.monto_inicial) + entradas - retiros - gastos,
        ]
      );
      return arqueoRes.rows[0];
    });

    return res.status(201).json({ ok: true, arqueo: result });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message, codigo: err.codigo });
    }
    console.error('Error creando arqueo:', err.message);
    return res.status(500).json({ error: 'Error al crear arqueo', codigo: 'ARQUEO_CREATE_ERROR' });
  }
});

/* =====================================================================
   CIERRES DE CAJA (HISTORIAL)
   ===================================================================== */

/**
 * GET /api/caja/cierres - Listar cierres de caja (historial)
 * Query: desde, hasta
 */
router.get('/cierres', requireAuth, requirePermission('caja', 'ver'), async (req, res) => {
  const { desde, hasta } = req.query;

  try {
    let sql = `SELECT id, usuario_id, usuario_nombre, fecha_apertura, fecha_cierre,
                      monto_inicial, total_ventas, efectivo, tarjeta, transferencia,
                      total_itbis, total_propina, total_facturas,
                      efectivo_contado, diferencia_efectivo, notas,
                      total_entradas, total_desembolsos, efectivo_esperado,
                      sucursal_id, creado_en
               FROM historial_cierres
               WHERE empresa_id = 1`;
    const params = [];
    let idx = 1;

    if (desde) { sql += ` AND fecha_cierre >= $${idx++}`; params.push(desde); }
    if (hasta) { sql += ` AND fecha_cierre <= $${idx++}`; params.push(hasta); }
    if (!puedeVerTodasLasCajas(req.usuario)) { sql += ` AND usuario_id = $${idx++}`; params.push(req.usuario.id); }

    sql += ` ORDER BY fecha_cierre DESC`;

    const resul = await query(sql, params);
    return res.json({ ok: true, cierres: resul.rows });
  } catch (err) {
    console.error('Error listando cierres de caja:', err.message);
    return res.status(500).json({ error: 'Error al listar cierres de caja', codigo: 'CIERRES_LIST_ERROR' });
  }
});

/**
 * GET /api/caja/cierres/:id - Obtener un cierre
 */
router.get('/cierres/:id', requireAuth, requirePermission('caja', 'ver'), async (req, res) => {
  try {
    const resul = await query(
      `SELECT id, usuario_id, usuario_nombre, fecha_apertura, fecha_cierre,
              monto_inicial, total_ventas, efectivo, tarjeta, transferencia,
              total_itbis, total_propina, total_facturas,
              efectivo_contado, diferencia_efectivo, notas,
              total_entradas, total_desembolsos, efectivo_esperado,
              sucursal_id, creado_en
       FROM historial_cierres
       WHERE id = $1 AND empresa_id = 1${puedeVerTodasLasCajas(req.usuario) ? '' : ' AND usuario_id = $2'}`,
      puedeVerTodasLasCajas(req.usuario) ? [req.params.id] : [req.params.id, req.usuario.id]
    );
    if (resul.rowCount === 0) {
      return res.status(404).json({ error: 'Cierre de caja no encontrado', codigo: 'CIERRE_NO_ENCONTRADO' });
    }
    return res.json({ ok: true, cierre: resul.rows[0] });
  } catch (err) {
    console.error('Error obteniendo cierre de caja:', err.message);
    return res.status(500).json({ error: 'Error al obtener cierre de caja', codigo: 'CIERRE_GET_ERROR' });
  }
});

module.exports = router;
