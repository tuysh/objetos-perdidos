# Pulido de Objetos Perdidos · Pruebas

Las [decisiones](pulido-concurso-decisiones.md) describen los criterios. Lune ejecuta el código compilado con servicios simulados. Las pruebas de Blender leen los archivos editables.

## Capítulo 1

- [x] Reanudar el recorrido si tarda en volver el avatar.
  - `RoadServer` y `Traveler` conservan la señal del cliente al cambiar de personaje y descartan las operaciones de una visita anterior.
  - `tests/chapter/road-start.test.luau` cubre la señal anticipada, dos fallos de carga seguidos en la escalera y una reconexión con un reintento pendiente. Los dos primeros casos fallaban en la versión anterior. Pasaron también el recorrido de cuatro personas de `road.test.luau`, tipos, compilación y ciclos.
- [x] Revisar el recorrido en Blender 4.3.2.
  - `blender-capitulo.py -- --pasos` comprobó ambos tramos, las cámaras, el paso de la valla y el camino al mirador.
  - `export-awakening.py`, `export-ascent.py` y `export-vigilia.py` con `-- --check` coincidieron con las pistas del juego. Se conservaron las fuentes.

## Pendiente en Roblox

- [ ] Con `tools/probar-final.luau` en `rotura`, probar una reaparición en el primer descanso y pulsar **Continuar**. Revisar el control y las manos con R6 y R15.

## Cómo retomar

Desde el worktree, ejecutar `npm ci`, `npm test` y `npm run verify -- --timeout 180`. Para las fuentes de Blender, recuperar los mapas con Git LFS y correr `blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/blender-capitulo.py -- --pasos`.
