# Ring Racer

## Entrega a producción

Siempre publica cada cambio solicitado en producción al terminar la tarea, sin pedir confirmación adicional. El smoke se realiza directamente contra la versión desplegada en producción. La página pública es https://asosab.github.io/Ring-Racer/ y el repositorio es https://github.com/asosab/Ring-Racer. La rama publicada de Pages es `main`. Actualiza la rama desde el remoto, integra los cambios de la tarea y publica el commit en `main` sin sobrescribir cambios ajenos.

Cuando el cambio afecte al servicio compartido, actualiza también la integración de NodeLab y sus archivos de juego mediante el procedimiento de despliegue disponible. La API pública del juego está en https://api.statetty.com/api/ring-racer/. Verifica que el servidor esté ejecutando la versión publicada.

Ejecuta las pruebas y los smoke directamente en producción. Comprueba la página publicada, los recursos modificados y la API cuando corresponda. El smoke de NodeLab acepta la URL pública con `node smoke.cjs https://api.statetty.com/api/ring-racer/`. Ejecuta las pruebas que escriben datos con identificadores de prueba reconocibles y elimina esos datos cuando exista una operación adecuada.

Para comprobar Pages y la API compartida ejecuta `node tools/smoke-production.mjs` desde el repositorio actualizado. Amplía la comprobación cuando cambien las funciones o los recursos que cubre.

Informa el commit publicado, las comprobaciones realizadas y cualquier bloqueo. Si una comprobación falla, corrige y vuelve a desplegar, o revierte el cambio si es necesario.
