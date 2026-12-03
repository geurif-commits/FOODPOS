-- =====================================================================
-- MIGRACIÓN 010: Imagen de catálogo
-- =====================================================================
ALTER TABLE productos ADD COLUMN IF NOT EXISTS imagen_data TEXT;

