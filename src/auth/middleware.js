const { query, transaction } = require('../db/query');
const { obtenerSesion } = require('./sessions');

/**
 * Extrae el token Bearer de la cabecera Authorization.
 * @param {object} req
 * @returns {string|null}
 */
function extraerToken(req) {
  const auth = req.headers['authorization'] || '';
  const partes = auth.split(' ');
  if (partes.length === 2 && partes[0] === 'Bearer') return partes[1];
  return null;
}

/**
 * Middleware de autenticación: valida sesión y adjunta req.usuario.
 */
async function requireAuth(req, res, next) {
  const token = extraerToken(req);
  if (!token) {
    return res.status(401).json({ error: 'No autenticado', codigo: 'TOKEN_REQUERIDO' });
  }

  try {
    await transaction(async (client) => {
      await client.query("SET app.empresa_id = '1'");
      const sesion = await obtenerSesion(client, token);
      if (!sesion) {
        const err = new Error('Sesión inválida o expirada');
        err.codigo = 'SESION_INVALIDA';
        err.statusCode = 401;
        throw err;
      }
      req.usuario = {
        id: sesion.usuario_id,
        nombre: sesion.nombre,
        rol: sesion.rol,
        estado: sesion.estado,
        empresaId: sesion.empresa_id,
      };
      req.token = token;
      req.sesionId = sesion.id;
    });
    next();
  } catch (err) {
    if (err.statusCode === 401) {
      return res.status(401).json({ error: err.message, codigo: err.codigo });
    }
    console.error('Error en requireAuth:', err.message);
    return res.status(500).json({ error: 'Error de autenticación', codigo: 'AUTH_ERROR' });
  }
}

/**
 * Middleware de autorización por módulo y acción.
 * Acción: 'ver' | 'crear' | 'editar' | 'eliminar'.
 * Consulta la tabla seguridad_permisos.
 */
function requirePermission(modulo, accion) {
  return async function permissionMiddleware(req, res, next) {
    if (!req.usuario) {
      return res.status(401).json({ error: 'No autenticado', codigo: 'TOKEN_REQUERIDO' });
    }

    const columna = {
      ver: 'puede_ver',
      crear: 'puede_crear',
      editar: 'puede_editar',
      eliminar: 'puede_eliminar',
    }[accion];

    if (!columna) {
      return res.status(500).json({ error: 'Acción de permiso inválida', codigo: 'PERMISO_ACCION_INVALIDA' });
    }

    // El rol de administrador tiene acceso total
    if (['Administrador', 'Dueño'].includes(req.usuario.rol)) {
      return next();
    }

    try {
      const res = await query(
        `SELECT ${columna} FROM seguridad_permisos WHERE rol = $1 AND modulo = $2`,
        [req.usuario.rol, modulo]
      );
      if (res.rowCount === 0 || res.rows[0][columna] !== true) {
        return res.status(403).json({
          error: `Sin permiso para ${accion} en ${modulo}`,
          codigo: 'SIN_PERMISO',
        });
      }
      next();
    } catch (err) {
      console.error('Error en requirePermission:', err.message);
      return res.status(500).json({ error: 'Error al validar permisos', codigo: 'PERMISO_ERROR' });
    }
  };
}

/**
 * Middleware para registrar una operación de auditoría.
 * @param {string} accion
 * @param {string} entidad
 */
function audit(accion, entidad) {
  return async function auditMiddleware(req, res, next) {
    const enviar = res.json.bind(res);
    res.json = function (body) {
      try {
        const detalle = { respuesta: body };
        query(
          `INSERT INTO auditoria_operaciones (usuario_id, accion, entidad, entidad_id, detalle, ip, empresa_id)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [
            req.usuario ? req.usuario.id : null,
            accion,
            entidad,
            body && body.id ? String(body.id) : null,
            JSON.stringify(detalle),
            req.ip || null,
            req.usuario ? req.usuario.empresaId : 1,
          ]
        ).catch(() => {}); // no fallar la petición por auditoría
      } catch (e) {
        // ignorar
      }
      return enviar.call(this, body);
    };
    next();
  };
}

module.exports = { extraerToken, requireAuth, requirePermission, audit };
