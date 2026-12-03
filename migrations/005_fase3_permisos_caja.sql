-- =====================================================================
-- MIGRACIÓN 005: FASE 3 - Permisos por defecto para caja
-- FOODPOS V1 - Base de datos dedicada foodpos_v1
-- =====================================================================

-- Permisos por defecto para el rol Administrador (acceso total a caja)
INSERT INTO seguridad_permisos (rol, modulo, puede_ver, puede_crear, puede_editar, puede_eliminar)
VALUES
  ('Administrador', 'caja', true, true, true, true)
ON CONFLICT (rol, modulo) DO UPDATE SET
  puede_ver = EXCLUDED.puede_ver,
  puede_crear = EXCLUDED.puede_crear,
  puede_editar = EXCLUDED.puede_editar,
  puede_eliminar = EXCLUDED.puede_eliminar,
  actualizado_en = CURRENT_TIMESTAMP;

INSERT INTO seguridad_permisos (rol, modulo, puede_ver, puede_crear, puede_editar, puede_eliminar)
VALUES ('Administrador', 'reportes', true, false, false, false)
ON CONFLICT (rol, modulo) DO UPDATE SET puede_ver = true, actualizado_en = CURRENT_TIMESTAMP;

-- Permisos por defecto para el rol Cajero (ver y crear aperturas, movimientos, arqueos, cierres)
INSERT INTO seguridad_permisos (rol, modulo, puede_ver, puede_crear, puede_editar, puede_eliminar)
VALUES
  ('Cajero', 'caja', true, true, true, false)
ON CONFLICT (rol, modulo) DO UPDATE SET
  puede_ver = EXCLUDED.puede_ver,
  puede_crear = EXCLUDED.puede_crear,
  puede_editar = EXCLUDED.puede_editar,
  puede_eliminar = EXCLUDED.puede_eliminar,
  actualizado_en = CURRENT_TIMESTAMP;

INSERT INTO seguridad_permisos (rol, modulo, puede_ver, puede_crear, puede_editar, puede_eliminar)
VALUES ('Cajero', 'reportes', true, false, false, false)
ON CONFLICT (rol, modulo) DO UPDATE SET puede_ver = true, actualizado_en = CURRENT_TIMESTAMP;

-- Permisos por defecto para el rol Camarero (solo ver caja)
INSERT INTO seguridad_permisos (rol, modulo, puede_ver, puede_crear, puede_editar, puede_eliminar)
VALUES
  ('Camarero', 'caja', true, false, false, false)
ON CONFLICT (rol, modulo) DO UPDATE SET
  puede_ver = EXCLUDED.puede_ver,
  puede_crear = EXCLUDED.puede_crear,
  puede_editar = EXCLUDED.puede_editar,
  puede_eliminar = EXCLUDED.puede_eliminar,
  actualizado_en = CURRENT_TIMESTAMP;

-- Permisos por defecto para el rol Capitán de Camareros (solo ver caja)
INSERT INTO seguridad_permisos (rol, modulo, puede_ver, puede_crear, puede_editar, puede_eliminar)
VALUES
  ('Capitán de Camareros', 'caja', true, false, false, false)
ON CONFLICT (rol, modulo) DO UPDATE SET
  puede_ver = EXCLUDED.puede_ver,
  puede_crear = EXCLUDED.puede_crear,
  puede_editar = EXCLUDED.puede_editar,
  puede_eliminar = EXCLUDED.puede_eliminar,
  actualizado_en = CURRENT_TIMESTAMP;
