const express = require('express');
const { query } = require('../db/query');
const { requireAuth, requirePermission } = require('../auth/middleware');
const { empresaMiddleware } = require('../middleware/empresa');

const router = express.Router();
router.use(express.json());
router.use(empresaMiddleware);

function rangoFecha(valor, fallback) {
  if (!valor) return fallback;
  const fecha = new Date(valor);
  return Number.isNaN(fecha.getTime()) ? fallback : fecha.toISOString();
}

function esCajero(usuario) {
  return !['Administrador', 'Dueño', 'Supervisor'].includes(usuario.rol);
}

// Resumen operativo para el inicio: todos los importes salen de PostgreSQL.
router.get('/dashboard', requireAuth, async (req, res) => {
  try {
    const [ventas, caja, cuentas, usuarios, movimientos, semana, platos, porHora, ultimas, efectivoCaja] = await Promise.all([
      query(`SELECT COUNT(*)::int AS cantidad, COALESCE(SUM(total),0) AS total,
                    COALESCE(SUM(efectivo),0) AS efectivo, COALESCE(SUM(tarjeta),0) AS tarjeta,
                    COALESCE(SUM(transferencia),0) AS transferencia
             FROM cuentas WHERE empresa_id = 1 AND estado = 'cerrada'
               AND fecha_cierre >= CURRENT_DATE ${esCajero(req.usuario) ? 'AND usuario_id = $1' : ''}`,
        esCajero(req.usuario) ? [req.usuario.id] : []),
      query(`SELECT id, monto_inicial, fecha, estado FROM aperturas_caja
             WHERE empresa_id = 1 AND estado = 'Abierta' ORDER BY fecha DESC LIMIT 1`),
      query(`SELECT COUNT(*)::int AS cantidad FROM cuentas WHERE empresa_id = 1 AND estado = 'abierta' ${esCajero(req.usuario) ? 'AND usuario_id = $1' : ''}`,
        esCajero(req.usuario) ? [req.usuario.id] : []),
      query(`SELECT COUNT(*)::int AS cantidad FROM usuarios WHERE empresa_id = 1 AND estado = 'Activo'`),
      query(`SELECT tipo, COALESCE(SUM(monto),0) AS total FROM movimientos_caja
             WHERE empresa_id = 1 AND anulado_en IS NULL AND fecha >= CURRENT_DATE GROUP BY tipo`),
      query(`SELECT TO_CHAR(dia, 'YYYY-MM-DD') AS dia, COALESCE(SUM(total),0) AS total
             FROM generate_series(CURRENT_DATE - INTERVAL '6 days', CURRENT_DATE, INTERVAL '1 day') AS calendario(dia)
             LEFT JOIN cuentas c ON c.fecha_cierre::date = calendario.dia AND c.estado = 'cerrada' AND c.empresa_id = 1
               ${esCajero(req.usuario) ? 'AND c.usuario_id = $1' : ''}
             GROUP BY dia ORDER BY dia`, esCajero(req.usuario) ? [req.usuario.id] : []),
      query(`SELECT p.nombre, COALESCE(SUM(cd.cantidad),0) AS cantidad, COALESCE(SUM(cd.subtotal),0) AS total
             FROM cuenta_detalles cd JOIN cuentas c ON c.id = cd.cuenta_id
             JOIN productos p ON p.id = cd.producto_id
             WHERE c.estado = 'cerrada' AND c.empresa_id = 1 AND c.fecha_cierre >= CURRENT_DATE - INTERVAL '6 days'
               ${esCajero(req.usuario) ? 'AND c.usuario_id = $1' : ''}
             GROUP BY p.id, p.nombre ORDER BY cantidad DESC, total DESC LIMIT 5`, esCajero(req.usuario) ? [req.usuario.id] : []),
      query(`SELECT horas.hora, COALESCE(SUM(c.total),0) AS total, COUNT(c.id)::int AS transacciones
             FROM generate_series(8, 22) AS horas(hora)
             LEFT JOIN cuentas c ON EXTRACT(HOUR FROM c.fecha_cierre) = horas.hora
               AND c.fecha_cierre::date = CURRENT_DATE AND c.estado = 'cerrada' AND c.empresa_id = 1
               ${esCajero(req.usuario) ? 'AND c.usuario_id = $1' : ''}
             GROUP BY horas.hora ORDER BY horas.hora`, esCajero(req.usuario) ? [req.usuario.id] : []),
      query(`SELECT c.numero, c.fecha_cierre, c.total, u.nombre AS usuario_nombre
             FROM cuentas c JOIN usuarios u ON u.id = c.usuario_id
             WHERE c.empresa_id = 1 AND c.estado = 'cerrada' ${esCajero(req.usuario) ? 'AND c.usuario_id = $1' : ''}
             ORDER BY c.fecha_cierre DESC LIMIT 5`, esCajero(req.usuario) ? [req.usuario.id] : []),
      query(`SELECT COALESCE(SUM(a.monto_inicial + COALESCE(v.efectivo,0) + COALESCE(e.entradas,0) - COALESCE(s.salidas,0)),0) AS efectivo
             FROM aperturas_caja a
             LEFT JOIN LATERAL (SELECT SUM(c.efectivo) AS efectivo FROM cuentas c WHERE c.apertura_id = a.id AND c.estado = 'cerrada') v ON true
             LEFT JOIN LATERAL (SELECT SUM(m.monto) AS entradas FROM movimientos_caja m WHERE m.apertura_id = a.id AND m.tipo = 'entrada' AND m.anulado_en IS NULL) e ON true
             LEFT JOIN LATERAL (SELECT SUM(m.monto) AS salidas FROM movimientos_caja m WHERE m.apertura_id = a.id AND m.tipo IN ('retiro','gasto') AND m.anulado_en IS NULL) s ON true
             WHERE a.empresa_id = 1 AND a.estado = 'Abierta' ${esCajero(req.usuario) ? 'AND a.usuario_id = $1' : ''}`,
        esCajero(req.usuario) ? [req.usuario.id] : []),
    ]);
    const mov = Object.fromEntries(movimientos.rows.map((r) => [r.tipo, r.total]));
    const venta = ventas.rows[0];
    const apertura = caja.rows[0] || null;
    return res.json({ ok: true, dashboard: {
      ventasHoy: venta,
      cuentasAbiertas: cuentas.rows[0].cantidad,
      usuariosActivos: usuarios.rows[0].cantidad,
      caja: apertura ? { ...apertura, movimientos: mov } : null,
      ventasSemana: semana.rows,
      platosMasVendidos: platos.rows,
      ventasPorHora: porHora.rows,
      ultimasVentas: ultimas.rows,
      efectivoCaja: efectivoCaja.rows[0]?.efectivo || 0,
    }});
  } catch (err) {
    console.error('Error obteniendo dashboard:', err.message);
    return res.status(500).json({ error: 'Error al obtener dashboard', codigo: 'DASHBOARD_ERROR' });
  }
});

// Reporte de ventas por rango, con desglose de medios de pago.
router.get('/ventas', requireAuth, requirePermission('reportes', 'ver'), async (req, res) => {
  const desde = rangoFecha(req.query.desde, new Date(new Date().setHours(0, 0, 0, 0)).toISOString());
  const hasta = rangoFecha(req.query.hasta, new Date().toISOString());
  try {
    const resultado = await query(
      `SELECT c.id, c.numero, c.fecha_cierre, c.total, c.efectivo, c.tarjeta,
              c.transferencia, c.itbis, c.propina, u.nombre AS usuario_nombre,
              a.id AS apertura_id
       FROM cuentas c JOIN usuarios u ON u.id = c.usuario_id
       LEFT JOIN aperturas_caja a ON a.id = c.apertura_id
       WHERE c.empresa_id = 1 AND c.estado = 'cerrada'
         AND c.fecha_cierre >= $1 AND c.fecha_cierre <= $2
         ${esCajero(req.usuario) ? 'AND c.usuario_id = $3' : ''}
       ORDER BY c.fecha_cierre DESC`, esCajero(req.usuario) ? [desde, hasta, req.usuario.id] : [desde, hasta]
    );
    const resumen = resultado.rows.reduce((acc, venta) => {
      for (const campo of ['total', 'efectivo', 'tarjeta', 'transferencia', 'itbis', 'propina']) {
        acc[campo] = Number(acc[campo] || 0) + Number(venta[campo] || 0);
      }
      acc.cantidad++;
      return acc;
    }, { cantidad: 0, total: 0, efectivo: 0, tarjeta: 0, transferencia: 0, itbis: 0, propina: 0 });
    return res.json({ ok: true, desde, hasta, resumen, ventas: resultado.rows });
  } catch (err) {
    console.error('Error obteniendo ventas:', err.message);
    return res.status(500).json({ error: 'Error al obtener reporte de ventas', codigo: 'VENTAS_REPORTE_ERROR' });
  }
});

router.get('/productos', requireAuth, requirePermission('reportes', 'ver'), async (req, res) => {
  const desde = rangoFecha(req.query.desde, new Date(new Date().setHours(0, 0, 0, 0)).toISOString());
  const hasta = rangoFecha(req.query.hasta, new Date().toISOString());
  try {
    const filtroCajero = esCajero(req.usuario) ? 'AND c.usuario_id = $3' : '';
    const params = esCajero(req.usuario) ? [desde, hasta, req.usuario.id] : [desde, hasta];
    const r = await query(`SELECT p.id, p.codigo, p.nombre, COUNT(*)::int AS lineas,
      COALESCE(SUM(cd.cantidad),0) AS cantidad, COALESCE(SUM(cd.subtotal),0) AS vendido
      FROM cuenta_detalles cd JOIN cuentas c ON c.id = cd.cuenta_id
      JOIN productos p ON p.id = cd.producto_id
      WHERE c.empresa_id = 1 AND c.estado = 'cerrada' AND c.fecha_cierre >= $1 AND c.fecha_cierre <= $2 ${filtroCajero}
      GROUP BY p.id, p.codigo, p.nombre ORDER BY vendido DESC`, params);
    return res.json({ ok: true, desde, hasta, productos: r.rows });
  } catch (err) { console.error('Error obteniendo productos vendidos:', err.message); return res.status(500).json({ error: 'Error al obtener productos vendidos', codigo: 'PRODUCTOS_REPORTE_ERROR' }); }
});

module.exports = router;
