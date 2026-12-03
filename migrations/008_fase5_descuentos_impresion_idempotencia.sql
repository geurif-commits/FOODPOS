-- FASE 5: descuentos autorizados, pagos auditables e idempotencia
ALTER TABLE cuentas
  ADD COLUMN IF NOT EXISTS descuento NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  ADD COLUMN IF NOT EXISTS descuento_autorizado_por INTEGER REFERENCES usuarios(id),
  ADD COLUMN IF NOT EXISTS descuento_motivo VARCHAR(300),
  ADD COLUMN IF NOT EXISTS referencia_tarjeta VARCHAR(150),
  ADD COLUMN IF NOT EXISTS referencia_transferencia VARCHAR(150),
  ADD COLUMN IF NOT EXISTS efectivo_recibido NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  ADD COLUMN IF NOT EXISTS cambio NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  ADD COLUMN IF NOT EXISTS idempotencia VARCHAR(120);

CREATE UNIQUE INDEX IF NOT EXISTS uq_cuentas_empresa_idempotencia
  ON cuentas (empresa_id, idempotencia) WHERE idempotencia IS NOT NULL;

ALTER TABLE cuentas DROP CONSTRAINT IF EXISTS cuentas_descuento_valido;
ALTER TABLE cuentas ADD CONSTRAINT cuentas_descuento_valido CHECK (descuento >= 0);
