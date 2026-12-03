const express = require('express');
const net = require('net');
const { query } = require('../db/query');
const { requireAuth, requirePermission } = require('../auth/middleware');
const { empresaMiddleware } = require('../middleware/empresa');
const { ticketVenta, ticketCierre } = require('../printing/escpos');

const router = express.Router();
router.use(express.json());
router.use(empresaMiddleware);

async function negocio() {
  const r = await query(`SELECT nombre_comercial, rnc, direccion, telefono FROM negocio_config WHERE empresa_id = 1 LIMIT 1`);
  return r.rows[0] || {};
}
async function venta(id) {
  const cuenta = await query(`SELECT * FROM cuentas WHERE id = $1 AND empresa_id = 1`, [id]);
  if (!cuenta.rowCount) return null;
  const detalles = await query(`SELECT cd.*, p.nombre AS producto_nombre FROM cuenta_detalles cd JOIN productos p ON p.id = cd.producto_id WHERE cd.cuenta_id = $1 AND cd.empresa_id = 1 ORDER BY cd.id`, [id]);
  return { cuenta: cuenta.rows[0], detalles: detalles.rows };
}
function enviarAImpresora(buffer) {
  const host = process.env.FOODPOS_PRINTER_HOST;
  const port = Number(process.env.FOODPOS_PRINTER_PORT || 9100);
  if (!host) return Promise.reject(Object.assign(new Error('Impresora no configurada'), { statusCode: 503, codigo: 'IMPRESORA_NO_CONFIGURADA' }));
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host, port });
    socket.setTimeout(5000);
    socket.on('connect', () => socket.end(buffer, resolve));
    socket.on('timeout', () => socket.destroy(Object.assign(new Error('Tiempo agotado al imprimir'), { statusCode: 504 })));
    socket.on('error', reject);
  });
}

router.get('/venta/:id/escpos', requireAuth, requirePermission('cuentas', 'ver'), async (req, res) => {
  try { const datos = await venta(req.params.id); if (!datos) return res.status(404).json({ error: 'Venta no encontrada' }); res.type('application/octet-stream').send(ticketVenta({ negocio: await negocio(), ...datos })); }
  catch (err) { console.error('Error generando ticket:', err.message); res.status(500).json({ error: 'Error generando ticket', codigo: 'TICKET_ERROR' }); }
});
router.post('/venta/:id/imprimir', requireAuth, requirePermission('cuentas', 'ver'), async (req, res) => {
  try { const datos = await venta(req.params.id); if (!datos) return res.status(404).json({ error: 'Venta no encontrada' }); await enviarAImpresora(ticketVenta({ negocio: await negocio(), ...datos })); res.json({ ok: true, mensaje: 'Ticket enviado a la impresora' }); }
  catch (err) { res.status(err.statusCode || 500).json({ error: err.message || 'Error de impresión', codigo: err.codigo || 'IMPRESION_ERROR' }); }
});
router.get('/cierre/:id/escpos', requireAuth, requirePermission('caja', 'ver'), async (req, res) => {
  try { const r = await query(`SELECT * FROM historial_cierres WHERE id = $1 AND empresa_id = 1`, [req.params.id]); if (!r.rowCount) return res.status(404).json({ error: 'Cierre no encontrado' }); res.type('application/octet-stream').send(ticketCierre({ negocio: await negocio(), cierre: r.rows[0] })); }
  catch (err) { res.status(500).json({ error: 'Error generando cierre', codigo: 'CIERRE_TICKET_ERROR' }); }
});

module.exports = router;
