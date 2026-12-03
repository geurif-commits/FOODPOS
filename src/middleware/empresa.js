const { query } = require('../db/query');

/**
 * Middleware que fija app.empresa_id = '1' para cada request (single-tenant FOODPOS V1).
 * Esto respeta el aislamiento lógico por empresa y las políticas RLS si se activan.
 */
async function empresaMiddleware(req, res, next) {
  try {
    await query("SET app.empresa_id = '1'");
    req.empresaId = 1;
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = { empresaMiddleware };
