const express = require('express');
const { query, transaction } = require('../db/query');
const { hashPin, verifyPin, verifyPinAsync } = require('../auth/hash');
const {
  crearSesion,
  destruirSesion,
  destruirSesionesUsuario,
  limpiarSesionesExpiradas,
} = require('../auth/sessions');
const { requireAuth } = require('../auth/middleware');
const { empresaMiddleware } = require('../middleware/empresa');

const router = express.Router();
router.use(express.json());
router.use(empresaMiddleware);

/**
 * POST /api/auth/login
 * Body: { pin, dispositivo?, ip? }
 * Autentica a un usuario por PIN y devuelve token de sesión.
 */
router.post('/login', async (req, res) => {
  const { pin, dispositivo, ip } = req.body;

  if (!pin || typeof pin !== 'string') {
    return res.status(400).json({ error: 'PIN requerido', codigo: 'PIN_REQUERIDO' });
  }

  try {
    const result = await transaction(async (client) => {
      await client.query("SET app.empresa_id = '1'");
      // Buscar usuarios activos por pin (texto plano) o pin_hash
      const resUsuarios = await client.query(
        `SELECT id, nombre, rol, estado, pin, pin_hash, requiere_cambio_pin
         FROM usuarios
         WHERE estado = 'Activo' AND empresa_id = 1`
      );
      const coincidencias = await Promise.all(resUsuarios.rows.map(async (u) => ({
        usuario: u,
        coincide: u.pin_hash ? await verifyPinAsync(pin, u.pin_hash) : Boolean(u.pin && u.pin === pin),
      })));
      const usuario = coincidencias.find((resultado) => resultado.coincide)?.usuario;

      if (!usuario) {
        await client.query(
          `INSERT INTO seguridad_intentos_login (usuario_id, ip, exitoso, motivo)
           VALUES (NULL, $1, false, $2)`,
          [ip || null, 'PIN incorrecto o usuario inactivo']
        );
        const err = new Error('PIN incorrecto');
        err.codigo = 'PIN_INCORRECTO';
        err.statusCode = 401;
        throw err;
      }

      if (usuario.estado !== 'Activo') {
        const err = new Error('Usuario inactivo');
        err.codigo = 'USUARIO_INACTIVO';
        err.statusCode = 403;
        throw err;
      }

      // Registrar intento exitoso
      await client.query(
        `INSERT INTO seguridad_intentos_login (usuario_id, ip, exitoso, motivo)
         VALUES ($1, $2, true, $3)`,
        [usuario.id, ip || null, 'Login exitoso']
      );

      // Actualizar último acceso
      await client.query(
        `UPDATE usuarios SET ultimo_acceso = NOW() WHERE id = $1`,
        [usuario.id]
      );

      // Crear sesión
      const token = await crearSesion(client, usuario.id, {
        dispositivo,
        ipAddress: ip,
      });

      return {
        token,
        usuario: {
          id: usuario.id,
          nombre: usuario.nombre,
          rol: usuario.rol,
          estado: usuario.estado,
          requiereCambioPin: usuario.requiere_cambio_pin,
        },
      };
    });

    return res.json({
      ok: true,
      token: result.token,
      usuario: result.usuario,
    });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message, codigo: err.codigo });
    }
    console.error('Error en login:', err.message);
    return res.status(500).json({ error: 'Error al autenticar', codigo: 'LOGIN_ERROR' });
  }
});

/**
 * POST /api/auth/logout
 * Body: {} (usa token Bearer)
 */
router.post('/logout', requireAuth, async (req, res) => {
  try {
    await transaction(async (client) => {
      await client.query("SET app.empresa_id = '1'");
      await destruirSesion(client, req.token);
    });
    return res.json({ ok: true, mensaje: 'Sesión cerrada' });
  } catch (err) {
    console.error('Error en logout:', err.message);
    return res.status(500).json({ error: 'Error al cerrar sesión', codigo: 'LOGOUT_ERROR' });
  }
});

/**
 * GET /api/auth/me
 * Devuelve el usuario autenticado.
 */
router.get('/me', requireAuth, async (req, res) => {
  try {
    const [permisos, negocio, tema] = await Promise.all([query(
      `SELECT modulo, puede_ver, puede_crear, puede_editar, puede_eliminar
       FROM seguridad_permisos WHERE rol = $1 ORDER BY modulo`,
      [req.usuario.rol]
    ), query(
      `SELECT nombre_comercial, razon_social, rnc, telefono, direccion, logo_url
       FROM negocio_config WHERE empresa_id = 1 LIMIT 1`
    ), query(
      `SELECT color_primario, color_acento, tema_activo, logo_url, fondo_login_url FROM configuracion_sistema WHERE empresa_id = 1 LIMIT 1`
    )]);
    return res.json({ ok: true, usuario: req.usuario, permisos: permisos.rows, negocio: negocio.rows[0] || null, tema: tema.rows[0] || null });
  } catch (err) {
    console.error('Error obteniendo permisos de sesión:', err.message);
    return res.status(500).json({ error: 'Error al obtener perfil', codigo: 'ME_ERROR' });
  }
});

/**
 * POST /api/auth/cambiar-pin
 * Body: { pinActual, pinNuevo }
 * Requiere autenticación.
 */
router.post('/cambiar-pin', requireAuth, async (req, res) => {
  const { pinActual, pinNuevo } = req.body;

  if (!pinActual || !pinNuevo) {
    return res.status(400).json({ error: 'PIN actual y nuevo requeridos', codigo: 'PINES_REQUERIDOS' });
  }

  try {
    const result = await transaction(async (client) => {
      await client.query("SET app.empresa_id = '1'");
      const resUsuario = await client.query(
        `SELECT id, pin_hash FROM usuarios WHERE id = $1 AND empresa_id = 1`,
        [req.usuario.id]
      );
      if (resUsuario.rowCount === 0) {
        const err = new Error('Usuario no encontrado');
        err.codigo = 'USUARIO_NO_ENCONTRADO';
        err.statusCode = 404;
        throw err;
      }
      const usuario = resUsuario.rows[0];

      if (!(await verifyPinAsync(pinActual, usuario.pin_hash))) {
        const err = new Error('PIN actual incorrecto');
        err.codigo = 'PIN_ACTUAL_INCORRECTO';
        err.statusCode = 401;
        throw err;
      }

      const { hash } = hashPin(pinNuevo);
      await client.query(
        `UPDATE usuarios SET pin_hash = $1, requiere_cambio_pin = false WHERE id = $2`,
        [hash, req.usuario.id]
      );

      // Invalidar otras sesiones, mantener la actual
      await client.query(
        `UPDATE sesiones_usuario SET activa = false WHERE usuario_id = $1 AND token <> $2`,
        [req.usuario.id, req.token]
      );

      return { ok: true, mensaje: 'PIN actualizado' };
    });

    return res.json(result);
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message, codigo: err.codigo });
    }
    console.error('Error en cambiar-pin:', err.message);
    return res.status(500).json({ error: 'Error al cambiar PIN', codigo: 'CAMBIO_PIN_ERROR' });
  }
});

module.exports = router;
