-- =====================================================================
-- MIGRACIÓN 004: FASE 3 - Apertura de caja, movimientos, arqueos y cierres
-- FOODPOS V1 - Base de datos dedicada foodpos_v1
-- =====================================================================

-- Apertura de caja (sesión de caja)
CREATE TABLE IF NOT EXISTS aperturas_caja (
  id BIGSERIAL PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
  monto_inicial NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  notas TEXT,
  fecha TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  estado VARCHAR(50) NOT NULL DEFAULT 'Abierta',
  empresa_id INTEGER NOT NULL REFERENCES empresas(id),
  sucursal_id BIGINT
);

-- Movimientos de caja (entradas, retiros, gastos)
CREATE TABLE IF NOT EXISTS movimientos_caja (
  id BIGSERIAL PRIMARY KEY,
  empresa_id INTEGER NOT NULL REFERENCES empresas(id),
  apertura_id BIGINT REFERENCES aperturas_caja(id),
  tipo VARCHAR(50) NOT NULL, -- entrada, retiro, gasto
  monto NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  concepto VARCHAR(200) NOT NULL,
  categoria VARCHAR(100),
  beneficiario VARCHAR(200),
  notas VARCHAR(500),
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
  fecha TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  anulado_en TIMESTAMP WITHOUT TIME ZONE,
  anulado_por INTEGER REFERENCES usuarios(id),
  motivo_anulacion VARCHAR(200)
);

-- Arqueo de caja (conteo físico)
CREATE TABLE IF NOT EXISTS arqueos_caja (
  id BIGSERIAL PRIMARY KEY,
  usuario_id INTEGER REFERENCES usuarios(id),
  efectivo_sistema NUMERIC(12, 2) NOT NULL DEFAULT 0,
  efectivo_contado NUMERIC(12, 2) NOT NULL DEFAULT 0,
  diferencia_efectivo NUMERIC(12, 2) NOT NULL DEFAULT 0,
  tarjeta_sistema NUMERIC(12, 2) NOT NULL DEFAULT 0,
  tarjeta_reportado NUMERIC(12, 2) NOT NULL DEFAULT 0,
  transferencia_sistema NUMERIC(12, 2) NOT NULL DEFAULT 0,
  transferencia_reportado NUMERIC(12, 2) NOT NULL DEFAULT 0,
  notas TEXT,
  fecha TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  usd_contado NUMERIC(12, 2),
  tasa_usd NUMERIC(12, 4) DEFAULT 60.0000,
  eur_contado NUMERIC(12, 2),
  tasa_eur NUMERIC(12, 4) DEFAULT 65.0000,
  empresa_id INTEGER NOT NULL REFERENCES empresas(id),
  monto_inicial NUMERIC(12, 2) NOT NULL DEFAULT 0,
  entradas_caja NUMERIC(12, 2) NOT NULL DEFAULT 0,
  desembolsos_caja NUMERIC(12, 2) NOT NULL DEFAULT 0,
  efectivo_esperado NUMERIC(12, 2) NOT NULL DEFAULT 0
);

-- Historial de cierres
CREATE TABLE IF NOT EXISTS historial_cierres (
  id BIGSERIAL PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
  usuario_nombre VARCHAR(200) NOT NULL,
  fecha_apertura TIMESTAMP WITHOUT TIME ZONE NOT NULL,
  fecha_cierre TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  monto_inicial NUMERIC(12, 2) NOT NULL DEFAULT 0,
  total_ventas NUMERIC(12, 2) NOT NULL DEFAULT 0,
  efectivo NUMERIC(12, 2) NOT NULL DEFAULT 0,
  tarjeta NUMERIC(12, 2) NOT NULL DEFAULT 0,
  transferencia NUMERIC(12, 2) NOT NULL DEFAULT 0,
  total_itbis NUMERIC(12, 2) NOT NULL DEFAULT 0,
  total_propina NUMERIC(12, 2) NOT NULL DEFAULT 0,
  total_facturas INTEGER NOT NULL DEFAULT 0,
  efectivo_contado NUMERIC(12, 2) DEFAULT 0,
  diferencia_efectivo NUMERIC(12, 2) DEFAULT 0,
  notas TEXT,
  detalle_json JSONB,
  creado_en TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  empresa_id INTEGER NOT NULL REFERENCES empresas(id),
  total_entradas NUMERIC(12, 2) NOT NULL DEFAULT 0,
  total_desembolsos NUMERIC(12, 2) NOT NULL DEFAULT 0,
  efectivo_esperado NUMERIC(12, 2) NOT NULL DEFAULT 0,
  sucursal_id BIGINT
);

-- Índices de apoyo para FASE 3
CREATE INDEX IF NOT EXISTS idx_aperturas_caja_empresa ON aperturas_caja(empresa_id);
CREATE INDEX IF NOT EXISTS idx_aperturas_caja_estado ON aperturas_caja(estado);
CREATE INDEX IF NOT EXISTS idx_aperturas_caja_usuario ON aperturas_caja(usuario_id);
CREATE INDEX IF NOT EXISTS idx_movimientos_caja_empresa ON movimientos_caja(empresa_id);
CREATE INDEX IF NOT EXISTS idx_movimientos_caja_apertura ON movimientos_caja(apertura_id);
CREATE INDEX IF NOT EXISTS idx_movimientos_caja_tipo ON movimientos_caja(tipo);
CREATE INDEX IF NOT EXISTS idx_movimientos_caja_fecha ON movimientos_caja(fecha);
CREATE INDEX IF NOT EXISTS idx_arqueos_caja_empresa ON arqueos_caja(empresa_id);
CREATE INDEX IF NOT EXISTS idx_arqueos_caja_fecha ON arqueos_caja(fecha);
CREATE INDEX IF NOT EXISTS idx_historial_cierres_empresa ON historial_cierres(empresa_id);
CREATE INDEX IF NOT EXISTS idx_historial_cierres_fecha ON historial_cierres(fecha_cierre);

-- Registro de la migración se hace en el runner de migraciones
