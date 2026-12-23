# Integración de los dos recorridos

Base de trabajo en GitHub, rama `feat/integracion-typescript`. Véanse las [decisiones](integracion-decisiones.md).

- [x] Comprobar las etiquetas y la igualdad del commit de GitLab con la base de TypeScript. `npm ci`, `npm run build` y `npm run check` generaron los dos places y comprobaron 305 módulos sin ciclos. Git LFS validó los 13 archivos de audio.
- [x] Plano común en `shared/dream/Map.ts`. Los 4.224 extremos y las 576 ubicaciones del hilo coinciden con Luau. `lune run tools/test-dreams` comprueba los 192 mapas tras compilar.
- [x] Hallazgos y pistas en `server/dream/Journey.ts` y `story/Dream.ts`. Tras compilar, `lune run tools/test-journey` recorre las 192 semillas con órdenes de entrega distintos, comprueba recogidas repetidas, ocho notas y la llave. Falta la prueba con jugadores de Studio.
- [x] Diez escenarios de `shared/appearances/dream` y su ensamblaje en `server/dream/World.ts`. `lune run tools/test-scenes` comprueba 138 extremos en seis partidas, las dos variantes, el mobiliario, la reja y la placa 204. La prueba de suelo es geométrica. Falta recorrerlo en Studio.
- [x] Servidor de capítulo y elección del vestíbulo. En la simulación del servidor compilado, dos participantes se reparten las esquinas y completan los mapas 002 y 119 con caída, reaparición y cierres independientes. En una prueba del arranque con los sistemas externos simulados se eligieron las reglas de normal y difícil y se conservó el modo al reiniciar. Falta el viaje real de Roblox.
- [x] Presentación y sonido en `client/dream`. La simulación del cliente compilado recorrió diez salas, cinco pestañas y dos cierres, con retorno de cámara, avatares y mezcla. `lune run tools/test-audio` verifica las 159 regiones, las nueve superficies y el comportamiento si falla la precarga. Falta escuchar la mezcla en Roblox.
- [x] Conexión de los dos arranques. Se simularon los cuatro aforos del vestíbulo y el inicio del cliente con el modo conocido al entrar y recibido más tarde. El capítulo arranca sus cuatro sistemas comunes y el cliente de exploración. Normal y difícil conservan los 40 arranques anteriores.
- [x] Unir los historiales. El commit `8913092` incorpora la rama `feat/mundo-de-suenos` y mantiene los puntos de entrada de TypeScript.
- [x] Compilar ambos places y ejecutar `npm test`. Se han comprobado 346 módulos sin ciclos, los 192 mapas y la progresión en los dos recorridos simulados. La [guía de prueba](pruebas-capitulo-1.md) cubre los tres destinos del vestíbulo.
- [ ] Validar en Studio el movimiento, la cámara, la escucha y las interfaces con varios jugadores, mando y móvil. En una experiencia publicada faltan la prueba del teletransporte y los permisos de audio.
