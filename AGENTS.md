# AGENTS.md — FOODPOS

## IDENTIDAD DEL PROYECTO

Estás trabajando en FOODPOS, un sistema profesional de punto de venta para comedores y pequeños negocios gastronómicos de República Dominicana.

Debes respetar la especificación funcional completa de FOODPOS V1 proporcionada por el usuario.

## REGLAS DE DESARROLLO

1. Inspecciona siempre el proyecto antes de modificarlo.
2. Lee este archivo y la documentación existente antes de comenzar.
3. Mantén la arquitectura modular.
4. No elimines funcionalidades existentes sin autorización.
5. No crees datos ficticios para simular funcionalidades.
6. No dejes botones sin implementar.
7. No dejes endpoints vacíos.
8. No almacenes información financiera únicamente en el navegador.
9. No utilices FLOAT para valores monetarios.
10. Valida todos los datos en el backend.
11. Implementa permisos en el servidor.
12. Utiliza migraciones PostgreSQL versionadas.
13. Registra todas las operaciones financieras importantes.
14. Utiliza transacciones para ventas, pagos y cierres.
15. Mantén las ventas y cierres históricos protegidos contra modificaciones.
16. No agregues módulos fuera del alcance de FOODPOS V1 sin autorización.
17. Mantén documentación actualizada.
18. Ejecuta pruebas después de cada módulo.
19. No declares terminada una funcionalidad que no hayas probado.
20. No expongas contraseñas, tokens ni secretos.

## MÉTODO DE TRABAJO

Trabaja por fases y no desarrolles todo simultáneamente.

FASE 1:
Fundación, arquitectura, PostgreSQL, migraciones, autenticación, roles, permisos y layout.

FASE 2:
Productos, categorías y punto de venta.

FASE 3:
Apertura de caja, movimientos, gastos y cierres individuales.

FASE 4:
Dashboard, reportes y auditoría.

FASE 5:
Impresión ESC/POS de 80 mm, seguridad, pruebas, instalación y documentación.

## CONTROL DE CALIDAD

Al finalizar cada fase:

- Ejecuta las pruebas.
- Comprueba que frontend y backend funcionen.
- Comprueba la persistencia en PostgreSQL.
- Revisa errores de consola.
- Revisa permisos.
- Revisa integridad financiera.
- Actualiza la documentación.
- Informa los archivos modificados.
- Informa errores pendientes.

No avances a una fase posterior sin comprobar la anterior.

## REGLAS FINANCIERAS

La fórmula de efectivo esperado es:

Fondo inicial + ventas en efectivo + entradas de efectivo - retiros - gastos pagados en efectivo.

Las ventas con tarjeta y transferencia no forman parte del efectivo físico.

Cada venta debe pertenecer a un usuario y una sesión de caja.

Cada cierre debe pertenecer a una sesión de caja.

No se puede modificar directamente una venta completada ni un cierre finalizado.

Las correcciones deben ser operaciones independientes y auditadas.

## OPERACIÓN LOCAL

FOODPOS debe funcionar en una red LAN sin depender de Internet para las ventas normales.

La base de datos PostgreSQL será centralizada en el equipo servidor.

Los equipos clientes accederán mediante navegador.

No expongas PostgreSQL a los clientes.

## INSTRUCCIÓN PRINCIPAL

Construye software real y funcional.

Prioriza estabilidad, seguridad, facilidad de mantenimiento y exactitud financiera.

No improvises decisiones que contradigan la especificación del usuario.

Si encuentras una decisión técnica importante no definida, presenta la alternativa recomendada y justifica su elección.

Nunca reemplaces una funcionalidad real con una maqueta visual.