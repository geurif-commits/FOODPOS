-- =====================================================================
-- MIGRACIÓN 001: FASE 1 - Fundación, autenticación, roles, permisos
-- FOODPOS V1 - Base de datos dedicada foodpos_v1
-- =====================================================================

-- Tabla de registro de migraciones (idempotente)
CREATE TABLE IF NOT EXISTS app_migrations (
  id VARCHAR(100) PRIMARY KEY,
  ejecutada_en TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Empresas (single-tenant FOODPOS V1; una empresa por instalación)
CREATE TABLE IF NOT EXISTS empresas (
  id SERIAL PRIMARY KEY,
  nombre VARCHAR(200) NOT NULL,
  slug VARCHAR(100) NOT NULL UNIQUE,
  estado VARCHAR(50) NOT NULL DEFAULT 'Activa',
  creado_en TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Sucursales
CREATE TABLE IF NOT EXISTS sucursales (
  id BIGSERIAL PRIMARY KEY,
  empresa_id INTEGER NOT NULL REFERENCES empresas(id),
  codigo VARCHAR(50) NOT NULL,
  nombre VARCHAR(200) NOT NULL,
  direccion TEXT,
  telefono VARCHAR(50),
  zona_horaria VARCHAR(100) NOT NULL DEFAULT 'America/Santo_Domingo',
  estado VARCHAR(50) NOT NULL DEFAULT 'activa',
  creado_en TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actualizado_en TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT sucursales_empresa_codigo_unique UNIQUE (empresa_id, codigo)
);

-- Roles de usuario
CREATE TABLE IF NOT EXISTS roles (
  id SERIAL PRIMARY KEY,
  nombre VARCHAR(100) NOT NULL UNIQUE,
  descripcion TEXT
);

-- Usuarios (autenticación por PIN)
CREATE TABLE IF NOT EXISTS usuarios (
  id SERIAL PRIMARY KEY,
  nombre VARCHAR(200) NOT NULL,
  pin VARCHAR(20),
  pin_hash TEXT,
  rol VARCHAR(100) NOT NULL DEFAULT 'Camarero',
  estado VARCHAR(50) NOT NULL DEFAULT 'Activo',
  ultimo_acceso TIMESTAMP WITH TIME ZONE,
  avatar_url TEXT,
  empresa_id INTEGER NOT NULL REFERENCES empresas(id),
  requiere_cambio_pin BOOLEAN NOT NULL DEFAULT false,
  creado_en TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Permisos por rol (relación rol → permiso)
CREATE TABLE IF NOT EXISTS permisos_rol (
  id SERIAL PRIMARY KEY,
  rol VARCHAR(100) NOT NULL,
  permiso VARCHAR(100) NOT NULL,
  activo BOOLEAN NOT NULL DEFAULT true,
  CONSTRAINT permisos_rol_rol_permiso_unique UNIQUE (rol, permiso)
);

-- Permisos detallados por módulo (ver/crear/editar/eliminar)
CREATE TABLE IF NOT EXISTS seguridad_permisos (
  id SERIAL PRIMARY KEY,
  rol TEXT NOT NULL,
  modulo TEXT NOT NULL,
  puede_ver BOOLEAN NOT NULL DEFAULT false,
  puede_crear BOOLEAN NOT NULL DEFAULT false,
  puede_editar BOOLEAN NOT NULL DEFAULT false,
  puede_eliminar BOOLEAN NOT NULL DEFAULT false,
  actualizado_en TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT seguridad_permisos_rol_modulo_unique UNIQUE (rol, modulo)
);

-- Políticas de seguridad
CREATE TABLE IF NOT EXISTS seguridad_politicas (
  id SERIAL PRIMARY KEY,
  longitud_minima INTEGER NOT NULL DEFAULT 6,
  requiere_mayuscula BOOLEAN NOT NULL DEFAULT false,
  requiere_minuscula BOOLEAN NOT NULL DEFAULT false,
  requiere_numero BOOLEAN NOT NULL DEFAULT false,
  requiere_especial BOOLEAN NOT NULL DEFAULT false,
  intentos_maximos INTEGER NOT NULL DEFAULT 5,
  bloqueo_minutos INTEGER NOT NULL DEFAULT 15,
  expiracion_dias INTEGER NOT NULL DEFAULT 90,
  actualizado_en TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Políticas de contraseña
CREATE TABLE IF NOT EXISTS politicas_contrasena (
  id SERIAL PRIMARY KEY,
  min_longitud INTEGER NOT NULL DEFAULT 4,
  requiere_mayuscula BOOLEAN NOT NULL DEFAULT false,
  requiere_numero BOOLEAN NOT NULL DEFAULT false,
  requiere_especial BOOLEAN NOT NULL DEFAULT false,
  max_intentos INTEGER NOT NULL DEFAULT 5,
  minutos_bloqueo INTEGER NOT NULL DEFAULT 15,
  dias_expiracion INTEGER NOT NULL DEFAULT 90,
  activa BOOLEAN NOT NULL DEFAULT true
);

-- Intentos de login (para bloqueo por fuerza bruta)
CREATE TABLE IF NOT EXISTS seguridad_intentos_login (
  id SERIAL PRIMARY KEY,
  usuario_id INTEGER REFERENCES usuarios(id),
  ip VARCHAR(100),
  exitoso BOOLEAN NOT NULL DEFAULT false,
  motivo TEXT,
  fecha TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Sesiones de usuario activas
CREATE TABLE IF NOT EXISTS sesiones_usuario (
  id SERIAL PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
  token VARCHAR(255) NOT NULL UNIQUE,
  dispositivo VARCHAR(200),
  ip_address VARCHAR(100),
  activa BOOLEAN NOT NULL DEFAULT true,
  expira_en TIMESTAMP WITH TIME ZONE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Auditoría de operaciones (operaciones financieras y de seguridad)
CREATE TABLE IF NOT EXISTS auditoria_operaciones (
  id BIGSERIAL PRIMARY KEY,
  usuario_id INTEGER REFERENCES usuarios(id),
  accion VARCHAR(100) NOT NULL,
  entidad VARCHAR(100) NOT NULL,
  entidad_id VARCHAR(100),
  detalle JSONB,
  ip VARCHAR(100),
  creado_en TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  empresa_id INTEGER NOT NULL REFERENCES empresas(id)
);

-- Bitácora de acciones
CREATE TABLE IF NOT EXISTS bitacora_acciones (
  id BIGSERIAL PRIMARY KEY,
  usuario_id INTEGER REFERENCES usuarios(id),
  accion VARCHAR(100) NOT NULL,
  entidad VARCHAR(100) NOT NULL,
  entidad_id VARCHAR(100),
  detalle JSONB,
  ip_address VARCHAR(100),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Configuración del sistema
CREATE TABLE IF NOT EXISTS configuracion_sistema (
  id SERIAL PRIMARY KEY,
  nombre_negocio VARCHAR(200),
  slogan VARCHAR(200),
  logo_url TEXT,
  fondo_login_url TEXT,
  tema_activo VARCHAR(100) NOT NULL DEFAULT 'marfil-dorado',
  color_primario VARCHAR(50),
  color_secundario VARCHAR(50),
  opacidad_fondo NUMERIC NOT NULL DEFAULT 1,
  setup_completado BOOLEAN NOT NULL DEFAULT false,
  actualizado_en TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  estilo_login VARCHAR(100) NOT NULL DEFAULT 'moderno',
  login_config JSONB,
  owner_pin_hash TEXT,
  owner_pin_longitud INTEGER NOT NULL DEFAULT 6,
  login_theme VARCHAR(100) NOT NULL DEFAULT 'sistema',
  color_acento VARCHAR(50),
  fondo_tipo VARCHAR(100) NOT NULL DEFAULT 'imagen',
  fondo_color VARCHAR(50),
  fondo_gradiente TEXT,
  fondo_blur INTEGER NOT NULL DEFAULT 0,
  empresa_id INTEGER NOT NULL REFERENCES empresas(id),
  login_marca_tamano VARCHAR(100) NOT NULL DEFAULT 'grande',
  owner_token_epoch INTEGER NOT NULL DEFAULT 1,
  turnos_config JSONB
);

-- Configuración del negocio
CREATE TABLE IF NOT EXISTS negocio_config (
  id SERIAL PRIMARY KEY,
  nombre_comercial VARCHAR(200) NOT NULL,
  razon_social VARCHAR(200) NOT NULL,
  rnc VARCHAR(50) NOT NULL,
  telefono VARCHAR(100) NOT NULL,
  direccion TEXT NOT NULL,
  provincia VARCHAR(100) NOT NULL DEFAULT 'La Romana',
  regimen_fiscal VARCHAR(100) NOT NULL DEFAULT 'Ordinario',
  estado_licencia VARCHAR(100) NOT NULL DEFAULT 'Activa',
  fecha_registro TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  logo_url TEXT,
  nombre_cocina VARCHAR(100) NOT NULL DEFAULT 'Cocina',
  nombre_bar VARCHAR(100) NOT NULL DEFAULT 'Bar',
  fecha_instalacion TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  duracion_meses INTEGER NOT NULL DEFAULT 0,
  licencia_bloqueada BOOLEAN NOT NULL DEFAULT false,
  cobrar_itbis BOOLEAN NOT NULL DEFAULT false,
  cobrar_propina BOOLEAN NOT NULL DEFAULT false,
  tasa_usd NUMERIC NOT NULL DEFAULT 60.00,
  tasa_eur NUMERIC NOT NULL DEFAULT 65.00,
  propietario VARCHAR(200),
  email VARCHAR(200),
  mesa_color_disponible VARCHAR(20) NOT NULL DEFAULT '#00f576',
  mesa_color_ocupada VARCHAR(20) NOT NULL DEFAULT '#ff4444',
  mesa_color_reservada VARCHAR(20) NOT NULL DEFAULT '#d6a44d',
  comanda_modo VARCHAR(50) NOT NULL DEFAULT 'kds',
  ticket_font_family VARCHAR(100) NOT NULL DEFAULT 'Inter',
  ticket_font_size VARCHAR(20) NOT NULL DEFAULT '12',
  ticket_logo_position VARCHAR(50) NOT NULL DEFAULT 'top',
  ticket_show_qr BOOLEAN NOT NULL DEFAULT true,
  ticket_margin VARCHAR(50) NOT NULL DEFAULT 'normal',
  empresa_id INTEGER NOT NULL REFERENCES empresas(id),
  propina_porcentaje NUMERIC NOT NULL DEFAULT 10
);

-- Métodos de pago
CREATE TABLE IF NOT EXISTS metodos_pago (
  id SERIAL PRIMARY KEY,
  tipo VARCHAR(100) NOT NULL,
  nombre VARCHAR(200) NOT NULL,
  titular VARCHAR(200),
  detalle TEXT,
  dato1 VARCHAR(200),
  dato2 VARCHAR(200),
  dato3 VARCHAR(200),
  activo BOOLEAN NOT NULL DEFAULT true,
  orden INTEGER NOT NULL DEFAULT 0,
  creado_en TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  link_pago VARCHAR(500),
  empresa_id INTEGER NOT NULL REFERENCES empresas(id)
);

-- Índices de apoyo para FASE 1
CREATE INDEX IF NOT EXISTS idx_usuarios_empresa ON usuarios(empresa_id);
CREATE INDEX IF NOT EXISTS idx_usuarios_rol ON usuarios(rol);
CREATE INDEX IF NOT EXISTS idx_sesiones_usuario_token ON sesiones_usuario(token);
CREATE INDEX IF NOT EXISTS idx_sesiones_usuario_activa ON sesiones_usuario(activa);
CREATE INDEX IF NOT EXISTS idx_auditoria_operaciones_creado_en ON auditoria_operaciones(creado_en);
CREATE INDEX IF NOT EXISTS idx_bitacora_acciones_created ON bitacora_acciones(created_at);

-- Registro de la migración (se hace en el runner de migraciones, no aquí)
