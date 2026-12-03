-- FASE 5: rol Supervisor alineado con la matriz funcional
INSERT INTO roles (nombre, descripcion) VALUES ('Supervisor', 'Supervisa ventas, caja, cierres y reportes')
ON CONFLICT (nombre) DO UPDATE SET descripcion = EXCLUDED.descripcion;

INSERT INTO seguridad_permisos (rol, modulo, puede_ver, puede_crear, puede_editar, puede_eliminar)
VALUES
  ('Supervisor', 'reportes', true, false, false, false),
  ('Supervisor', 'caja', true, true, true, false),
  ('Supervisor', 'cuentas', true, true, true, false),
  ('Supervisor', 'productos', true, false, false, false),
  ('Supervisor', 'categorias', true, false, false, false),
  ('Supervisor', 'mesas', true, false, false, false)
ON CONFLICT (rol, modulo) DO UPDATE SET
  puede_ver = EXCLUDED.puede_ver, puede_crear = EXCLUDED.puede_crear,
  puede_editar = EXCLUDED.puede_editar, puede_eliminar = EXCLUDED.puede_eliminar,
  actualizado_en = CURRENT_TIMESTAMP;
