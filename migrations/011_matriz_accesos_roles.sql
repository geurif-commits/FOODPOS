-- Matriz de acceso operativa: cajero trabaja caja y venta rápida.
INSERT INTO roles (nombre, descripcion) VALUES
  ('Dueño', 'Acceso total al sistema'),
  ('Cajero', 'Opera caja y registra ventas')
ON CONFLICT (nombre) DO UPDATE SET descripcion = EXCLUDED.descripcion;

INSERT INTO seguridad_permisos (rol, modulo, puede_ver, puede_crear, puede_editar, puede_eliminar)
VALUES
  ('Dueño', 'caja', true, true, true, true),
  ('Dueño', 'cuentas', true, true, true, true),
  ('Dueño', 'reportes', true, true, true, true),
  ('Cajero', 'caja', true, true, true, false),
  ('Cajero', 'cuentas', true, true, true, false),
  ('Cajero', 'productos', true, false, false, false),
  ('Cajero', 'mesas', true, false, false, false),
  ('Cajero', 'categorias', true, false, false, false)
ON CONFLICT (rol, modulo) DO UPDATE SET
  puede_ver = EXCLUDED.puede_ver, puede_crear = EXCLUDED.puede_crear,
  puede_editar = EXCLUDED.puede_editar, puede_eliminar = EXCLUDED.puede_eliminar,
  actualizado_en = CURRENT_TIMESTAMP;

