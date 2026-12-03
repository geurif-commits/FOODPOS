-- ============================================================
-- Migración 006: Métodos de pago en cuentas (efectivo, tarjeta, transferencia)
-- ============================================================

ALTER TABLE cuentas
  ADD COLUMN IF NOT EXISTS efectivo NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  ADD COLUMN IF NOT EXISTS tarjeta NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  ADD COLUMN IF NOT EXISTS transferencia NUMERIC(12, 2) NOT NULL DEFAULT 0.00;
