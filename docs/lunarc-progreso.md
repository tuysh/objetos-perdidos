# Migración a Lunarc

- [x] Compilar el vestíbulo y el juego desde un solo manifiesto.
  - Punto de partida en `bbde9ca`. Con rbxtsc 3.0.0 y Rojo 7.7.1 se generaron ambos lugares. Pasaron el análisis de 616 módulos y los 21 casos de Lune.
  - La detección automática de Lunarc intercambiaba los puertos del juego y el vestíbulo. El manifiesto conserva sus nombres, salidas y puertos originales.
  - Lunarc 0.32.0 con Sloptor 3.0.3 y Rojo 7.8.1 pasó `npm run build`, `npm run check` y `npm run typecheck`. `lunarc compare` confirmó rutas, clases y opciones de ejecución para 610 scripts del juego y 65 del vestíbulo. Los dos contratos se cumplieron. También coincidieron las 2472 llamadas a `TS.import`.
- [x] Integrar las pruebas y comprobar los lugares desde una copia limpia.
  - Las pruebas viven en `tests/world/` y `tests/chapter/`. El análisis de ciclos se ejecuta también desde Lunarc. `npm test` pasó los 22 casos.
  - Se retiraron los compiladores npm y se regeneró el lockfile. Sloptor incluye la biblioteca de ejecución. Para repetir la comparación con rbxtsc usa una copia de la revisión anterior `bbde9ca`, que conserva sus dependencias y los comandos de referencia de `lunarc bench`.
  - Tras `npm ci`, sin salidas ni cachés del compilador, `npm run verify` superó las pruebas y las ocho reglas de cada lugar sin generar archivos de Studio en la raíz. El contrato de lobby rechazó el archivo de game en una prueba de control.
- [x] Revisar el flujo de desarrollo y actualizar las instrucciones.
  - Se probaron ambos servidores Rojo en puertos propios, el mapa del editor, la resolución de trazas a TypeScript y la exportación de las tres figuras de Vigilia. El [README](../README.md#desarrollo) recoge los comandos.
  - Las 20 skills y las tres referencias de Blender coinciden con el paquete de Lunarc. Se probaron las consultas MCP del proyecto y de ambos archivos de escena.
  - El perfil privado de Studio usa Windows por SSH. La consulta al servidor remoto agotó el tiempo de espera. Quedan pendientes la conexión real y Play.

## Cómo retomar

Ejecuta `npm ci`, `npm test` y `npm run verify`. Para probar [Studio remoto](../README.md#skills-y-mcp-de-lunarc) configura el alias SSH en la máquina de desarrollo, activa MCP en Studio y comprueba `lunarc mcp test`. Revisa el [recorrido jugable](cinco-minutos-progreso.md#recorrido-para-validar-en-studio) y el vestíbulo. El teletransporte real necesita ambos lugares publicados.
