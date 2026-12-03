-- =====================================================================
-- MIGRACIÓN 007: FASE 4 - Integridad de ventas, reportes y auditoría
-- =====================================================================

ALTER TABLE cuentas
  ADD COLUMN IF NOT EXISTS apertura_id BIGINT REFERENCES aperturas_caja(id);

CREATE INDEX IF NOT EXISTS idx_cuentas_apertura ON cuentas(apertura_id);

-- Una cuenta cerrada debe conservar su relación con la caja que la procesó.
-- Las cuentas antiguas quedan sin apertura y no se consideran en cierres nuevos.
CREATE OR REPLACE FUNCTION impedir_modificacion_venta_cerrada()
RETURNS trigger AS $$
BEGIN
  IF OLD.estado = 'cerrada' AND (
    NEW.estado IS DISTINCT FROM OLD.estado OR
    NEW.total IS DISTINCT FROM OLD.total OR
    NEW.efectivo IS DISTINCT FROM OLD.efectivo OR
    NEW.tarjeta IS DISTINCT FROM OLD.tarjeta OR
    NEW.transferencia IS DISTINCT FROM OLD.transferencia OR
    NEW.apertura_id IS DISTINCT FROM OLD.apertura_id
  ) THEN
    RAISE EXCEPTION 'VENTA_CERRADA_INMUTABLE';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_venta_cerrada_inmutable ON cuentas;
CREATE TRIGGER trg_venta_cerrada_inmutable
BEFORE UPDATE ON cuentas
FOR EACH ROW EXECUTE FUNCTION impedir_modificacion_venta_cerrada();

CREATE OR REPLACE FUNCTION impedir_modificacion_cierre_finalizado()
RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'CIERRE_FINALIZADO_INMUTABLE';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_cierre_finalizado_inmutable ON historial_cierres;
CREATE TRIGGER trg_cierre_finalizado_inmutable
BEFORE UPDATE OR DELETE ON historial_cierres
FOR EACH ROW EXECUTE FUNCTION impedir_modificacion_cierre_finalizado();

INSERT INTO seguridad_permisos (rol, modulo, puede_ver, puede_crear, puede_editar, puede_eliminar)
VALUES
  ('Administrador', 'reportes', true, false, false, false),
  ('Cajero', 'reportes', true, false, false, false),
  ('Capitán de Camareros', 'reportes', true, false, false, false)
ON CONFLICT (rol, modulo) DO UPDATE SET puede_ver = EXCLUDED.puede_ver,
  actualizado_en = CURRENT_TIMESTAMP;
