-- MIGRACIÓN 012: Identidad independiente de FOODPOS
-- Corrige instalaciones de desarrollo que heredaron el nombre de otro proyecto.

UPDATE empresas
SET nombre = 'FOODPOS', slug = 'foodpos'
WHERE id = 1 AND (slug = 'chloe-restaurante' OR nombre = 'Chloe Restaurante');

UPDATE negocio_config
SET nombre_comercial = 'FOODPOS', razon_social = 'FOODPOS'
WHERE empresa_id = 1 AND nombre_comercial = 'Chloe Restaurante';

UPDATE configuracion_sistema
SET nombre_negocio = 'FOODPOS'
WHERE empresa_id = 1 AND nombre_negocio = 'Chloe Restaurante';
