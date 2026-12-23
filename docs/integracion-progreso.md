# Integración de los dos recorridos

Base de trabajo en GitHub, rama `feat/integracion-typescript`. Véanse las [decisiones](integracion-decisiones.md).

- [x] Comprobar las etiquetas y la igualdad del commit de GitLab con la base de TypeScript. `npm ci`, `npm run build` y `npm run check` generaron los dos places y comprobaron 305 módulos sin ciclos. Git LFS validó los 13 archivos de audio.
- [x] Plano común en `shared/dream/Map.ts`. Los 4.224 extremos y las 576 ubicaciones del hilo coinciden con Luau. `lune run tools/test-dreams` comprueba los 192 mapas tras compilar.
- [x] Hallazgos y pistas en `server/dream/Journey.ts` y `story/Dream.ts`. Tras compilar, `lune run tools/test-journey` recorre las 192 semillas con órdenes de entrega distintos, comprueba recogidas repetidas, ocho notas y la llave. Falta la prueba con jugadores de Studio.
- [x] Diez escenarios de `shared/appearances/dream` y su ensamblaje en `server/dream/World.ts`. `lune run tools/test-scenes` comprueba 138 extremos en seis partidas, las dos variantes, el mobiliario, la reja y la placa 204. La prueba de suelo es geométrica. Falta recorrerlo en Studio.
- [ ] Conectar viajes, progreso cooperativo y cierre individual de capítulo.
- [ ] Portar la presentación, la música y las opciones de escucha.
- [ ] Conectar la elección del vestíbulo y los dos arranques.
- [ ] Contrastar ambos recorridos, compilar y documentar las pruebas en Studio.
