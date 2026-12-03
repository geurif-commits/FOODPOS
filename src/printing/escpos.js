const ESC = 0x1b;
const GS = 0x1d;

function texto(valor = '') { return Buffer.from(String(valor).normalize('NFD').replace(/[\u0300-\u036f]/g, ''), 'ascii'); }
function linea(valor = '') { return Buffer.concat([texto(valor), Buffer.from('\n', 'ascii')]); }
function dinero(valor) { return `RD$ ${Number(valor || 0).toFixed(2)}`; }
function fila(cantidad, nombre, importe) {
  const izquierda = `${String(cantidad).slice(0, 5).padEnd(5)}${String(nombre).slice(0, 27).padEnd(27)}`;
  return `${izquierda}${dinero(importe).padStart(16)}`;
}

function ticketVenta({ negocio = {}, cuenta, detalles = [] }) {
  const partes = [Buffer.from([ESC, 0x40]), Buffer.from([ESC, 0x61, 0x01]), Buffer.from([ESC, 0x45, 0x01]), linea(negocio.nombre_comercial || 'FOODPOS'), Buffer.from([ESC, 0x45, 0x00]), linea('COMPROBANTE DE VENTA')];
  for (const dato of [negocio.rnc && `RNC: ${negocio.rnc}`, negocio.direccion, negocio.telefono, `Venta: ${cuenta.numero}`, `Fecha: ${new Date(cuenta.fecha_cierre || Date.now()).toLocaleString('es-DO')}`]) if (dato) partes.push(linea(dato));
  partes.push(Buffer.from([ESC, 0x61, 0x00]), linea('-----------------------------------------------'), linea('CANT PRODUCTO                    IMPORTE'));
  for (const detalle of detalles) partes.push(linea(fila(Number(detalle.cantidad).toFixed(2), detalle.producto_nombre, detalle.subtotal)));
  partes.push(linea('-----------------------------------------------'), linea(`Subtotal:       ${dinero(cuenta.subtotal)}`), linea(`Descuento:      ${dinero(cuenta.descuento)}`), linea(`ITBIS:          ${dinero(cuenta.itbis)}`), Buffer.from([ESC, 0x45, 0x01]), linea(`TOTAL:          ${dinero(cuenta.total)}`), Buffer.from([ESC, 0x45, 0x00]), linea(`Efectivo:       ${dinero(cuenta.efectivo)}`), linea(`Tarjeta:        ${dinero(cuenta.tarjeta)}`), linea(`Transferencia:  ${dinero(cuenta.transferencia)}`), linea(`Cambio:         ${dinero(cuenta.cambio)}`), Buffer.from([ESC, 0x61, 0x01]), linea('Gracias por su visita'), linea('Conserve este comprobante'), Buffer.from('\n\n\n', 'ascii'), Buffer.from([GS, 0x56, 0x00]));
  return Buffer.concat(partes);
}

function ticketCierre({ negocio = {}, cierre }) {
  const filas = [Buffer.from([ESC, 0x40, ESC, 0x61, 0x01]), linea(negocio.nombre_comercial || 'FOODPOS'), linea('CIERRE DE CAJA'), linea(`Cajero: ${cierre.usuario_nombre}`), linea(`Cierre: ${new Date(cierre.fecha_cierre).toLocaleString('es-DO')}`), Buffer.from([ESC, 0x61, 0x00]), linea('--------------------------------'), linea(`Fondo inicial: ${dinero(cierre.monto_inicial)}`), linea(`Ventas efectivo: ${dinero(cierre.efectivo)}`), linea(`Tarjeta: ${dinero(cierre.tarjeta)}`), linea(`Transferencia: ${dinero(cierre.transferencia)}`), linea(`Entradas: ${dinero(cierre.total_entradas)}`), linea(`Desembolsos: ${dinero(cierre.total_desembolsos)}`), linea(`Esperado: ${dinero(cierre.efectivo_esperado)}`), linea(`Contado: ${dinero(cierre.efectivo_contado)}`), linea(`Diferencia: ${dinero(cierre.diferencia_efectivo)}`), linea('--------------------------------'), linea(cierre.notas || ''), Buffer.from('\n\n\n', 'ascii'), Buffer.from([GS, 0x56, 0x00])];
  return Buffer.concat(filas);
}

module.exports = { ticketVenta, ticketCierre };
