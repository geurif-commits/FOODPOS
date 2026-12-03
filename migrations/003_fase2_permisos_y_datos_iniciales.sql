-- =====================================================================
-- MIGRACIÓN 003: FASE 2 - Permisos por defecto y datos iniciales
-- FOODPOS V1 - Base de datos dedicada foodpos_v1
-- =====================================================================

-- Empresa predeterminada (requerida por las claves foráneas de empresa_id)
INSERT INTO empresas (id, nombre, slug, estado)
VALUES (1, 'FOODPOS', 'foodpos', 'Activa')
ON CONFLICT (id) DO UPDATE SET
  nombre = EXCLUDED.nombre,
  slug = EXCLUDED.slug,
  estado = EXCLUDED.estado;

-- Permisos por defecto para el rol Administrador (acceso total a módulos de FASE 2)
INSERT INTO seguridad_permisos (rol, modulo, puede_ver, puede_crear, puede_editar, puede_eliminar)
VALUES
  ('Administrador', 'categorias', true, true, true, true),
  ('Administrador', 'productos', true, true, true, true),
  ('Administrador', 'mesas', true, true, true, true),
  ('Administrador', 'cuentas', true, true, true, true)
ON CONFLICT (rol, modulo) DO UPDATE SET
  puede_ver = EXCLUDED.puede_ver,
  puede_crear = EXCLUDED.puede_crear,
  puede_editar = EXCLUDED.puede_editar,
  puede_eliminar = EXCLUDED.puede_eliminar,
  actualizado_en = CURRENT_TIMESTAMP;

-- Permisos por defecto para el rol Cajero (ver y crear cuentas, ver productos/mesas/categorías)
INSERT INTO seguridad_permisos (rol, modulo, puede_ver, puede_crear, puede_editar, puede_eliminar)
VALUES
  ('Cajero', 'categorias', true, false, false, false),
  ('Cajero', 'productos', true, false, false, false),
  ('Cajero', 'mesas', true, false, false, false),
  ('Cajero', 'cuentas', true, true, true, false)
ON CONFLICT (rol, modulo) DO UPDATE SET
  puede_ver = EXCLUDED.puede_ver,
  puede_crear = EXCLUDED.puede_crear,
  puede_editar = EXCLUDED.puede_editar,
  puede_eliminar = EXCLUDED.puede_eliminar,
  actualizado_en = CURRENT_TIMESTAMP;

-- Permisos por defecto para el rol Camarero (ver productos/mesas, crear cuentas)
INSERT INTO seguridad_permisos (rol, modulo, puede_ver, puede_crear, puede_editar, puede_eliminar)
VALUES
  ('Camarero', 'categorias', true, false, false, false),
  ('Camarero', 'productos', true, false, false, false),
  ('Camarero', 'mesas', true, false, false, false),
  ('Camarero', 'cuentas', true, true, true, false)
ON CONFLICT (rol, modulo) DO UPDATE SET
  puede_ver = EXCLUDED.puede_ver,
  puede_crear = EXCLUDED.puede_crear,
  puede_editar = EXCLUDED.puede_editar,
  puede_eliminar = EXCLUDED.puede_eliminar,
  actualizado_en = CURRENT_TIMESTAMP;

-- Permisos por defecto para el rol Supervisor / Capitán de Camareros
INSERT INTO seguridad_permisos (rol, modulo, puede_ver, puede_crear, puede_editar, puede_eliminar)
VALUES
  ('Capitán de Camareros', 'categorias', true, false, false, false),
  ('Capitán de Camareros', 'productos', true, false, false, false),
  ('Capitán de Camareros', 'mesas', true, false, false, false),
  ('Capitán de Camareros', 'cuentas', true, true, true, false)
ON CONFLICT (rol, modulo) DO UPDATE SET
  puede_ver = EXCLUDED.puede_ver,
  puede_crear = EXCLUDED.puede_crear,
  puede_editar = EXCLUDED.puede_editar,
  puede_eliminar = EXCLUDED.puede_eliminar,
  actualizado_en = CURRENT_TIMESTAMP;

-- Categoría predeterminada "General" (configuración básica, no datos ficticios)
INSERT INTO categorias (nombre, descripcion, orden, activa, empresa_id)
VALUES ('General', 'Categoría predeterminada para productos sin clasificación', 1, true, 1)
ON CONFLICT (empresa_id, nombre) DO NOTHING;

-- Mesa predeterminada "Mesa 1" (configuración básica del salón)
INSERT INTO mesas (codigo, nombre, capacidad, estado, zona, empresa_id)
VALUES ('M001', 'Mesa 1', 4, 'disponible', 'Salón Principal', 1)
ON CONFLICT (empresa_id, codigo) DO NOTHING;
