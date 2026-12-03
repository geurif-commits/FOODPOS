-- =====================================================================
-- MIGRACIÓN 002: FASE 2 - Productos, categorías y punto de venta
-- FOODPOS V1 - Base de datos dedicada foodpos_v1
-- =====================================================================

-- Categorías de productos
CREATE TABLE IF NOT EXISTS categorias (
  id SERIAL PRIMARY KEY,
  nombre VARCHAR(150) NOT NULL,
  descripcion TEXT,
  orden INTEGER NOT NULL DEFAULT 0,
  activa BOOLEAN NOT NULL DEFAULT true,
  empresa_id INTEGER NOT NULL REFERENCES empresas(id),
  creado_en TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actualizado_en TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT categorias_empresa_nombre_unique UNIQUE (empresa_id, nombre)
);

-- Productos
CREATE TABLE IF NOT EXISTS productos (
  id SERIAL PRIMARY KEY,
  categoria_id INTEGER REFERENCES categorias(id),
  codigo VARCHAR(100),
  nombre VARCHAR(200) NOT NULL,
  descripcion TEXT,
  precio_venta NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  costo NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  itbis BOOLEAN NOT NULL DEFAULT false,
  propina BOOLEAN NOT NULL DEFAULT false,
  activa BOOLEAN NOT NULL DEFAULT true,
  orden INTEGER NOT NULL DEFAULT 0,
  empresa_id INTEGER NOT NULL REFERENCES empresas(id),
  creado_en TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actualizado_en TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT productos_empresa_codigo_unique UNIQUE (empresa_id, codigo)
);

-- Mesas
CREATE TABLE IF NOT EXISTS mesas (
  id SERIAL PRIMARY KEY,
  codigo VARCHAR(50) NOT NULL,
  nombre VARCHAR(150),
  capacidad INTEGER NOT NULL DEFAULT 4,
  estado VARCHAR(50) NOT NULL DEFAULT 'disponible', -- disponible, ocupada, reservada, bloqueada
  zona VARCHAR(100),
  empresa_id INTEGER NOT NULL REFERENCES empresas(id),
  creado_en TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actualizado_en TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT mesas_empresa_codigo_unique UNIQUE (empresa_id, codigo)
);

-- Cuentas (pedidos abiertos)
CREATE TABLE IF NOT EXISTS cuentas (
  id SERIAL PRIMARY KEY,
  numero VARCHAR(50) NOT NULL,
  mesa_id INTEGER REFERENCES mesas(id),
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
  estado VARCHAR(50) NOT NULL DEFAULT 'abierta', -- abierta, cerrada, anulada
  subtotal NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  itbis NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  propina NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  total NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  fecha_apertura TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fecha_cierre TIMESTAMP WITHOUT TIME ZONE,
  notas TEXT,
  empresa_id INTEGER NOT NULL REFERENCES empresas(id),
  CONSTRAINT cuentas_empresa_numero_unique UNIQUE (empresa_id, numero)
);

-- Detalles de cuenta (líneas de pedido)
CREATE TABLE IF NOT EXISTS cuenta_detalles (
  id SERIAL PRIMARY KEY,
  cuenta_id INTEGER NOT NULL REFERENCES cuentas(id) ON DELETE CASCADE,
  producto_id INTEGER NOT NULL REFERENCES productos(id),
  cantidad NUMERIC(10, 3) NOT NULL DEFAULT 1.000,
  precio_unitario NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  subtotal NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  notas TEXT,
  creado_en TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  empresa_id INTEGER NOT NULL REFERENCES empresas(id)
);

-- Índices de apoyo para FASE 2
CREATE INDEX IF NOT EXISTS idx_categorias_empresa ON categorias(empresa_id);
CREATE INDEX IF NOT EXISTS idx_categorias_activa ON categorias(activa);
CREATE INDEX IF NOT EXISTS idx_productos_empresa ON productos(empresa_id);
CREATE INDEX IF NOT EXISTS idx_productos_activa ON productos(activa);
CREATE INDEX IF NOT EXISTS idx_productos_categoria ON productos(categoria_id);
CREATE INDEX IF NOT EXISTS idx_mesas_empresa ON mesas(empresa_id);
CREATE INDEX IF NOT EXISTS idx_mesas_estado ON mesas(estado);
CREATE INDEX IF NOT EXISTS idx_cuentas_empresa ON cuentas(empresa_id);
CREATE INDEX IF NOT EXISTS idx_cuentas_estado ON cuentas(estado);
CREATE INDEX IF NOT EXISTS idx_cuentas_mesa ON cuentas(mesa_id);
CREATE INDEX IF NOT EXISTS idx_cuentas_usuario ON cuentas(usuario_id);
CREATE INDEX IF NOT EXISTS idx_cuenta_detalles_cuenta ON cuenta_detalles(cuenta_id);
CREATE INDEX IF NOT EXISTS idx_cuenta_detalles_producto ON cuenta_detalles(producto_id);

-- Registro de la migración se hace en el runner de migraciones
