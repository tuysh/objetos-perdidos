# Integración de los dos recorridos

Base de trabajo en GitHub, rama `feat/integracion-typescript`. Véanse las [decisiones](integracion-decisiones.md).

- [x] Comprobar las etiquetas y la igualdad del commit de GitLab con la base de TypeScript. `npm ci`, `npm run build` y `npm run check` generaron los dos places y comprobaron 305 módulos sin ciclos. Git LFS validó los 13 archivos de audio.
- [x] Plano común en `shared/dream/Map.ts`. Los 4.224 extremos y las 576 ubicaciones del hilo coinciden con Luau. `lune run tools/test-dreams` comprueba los 192 mapas tras compilar.
- [ ] Portar los hallazgos y las pistas del álbum.
- [ ] Reconstruir los escenarios y compartir mobiliario, avatar y Eco.
- [ ] Conectar viajes, progreso cooperativo y cierre individual de capítulo.
- [ ] Portar la presentación, la música y las opciones de escucha.
- [ ] Conectar la elección del vestíbulo y los dos arranques.
- [ ] Contrastar ambos recorridos, compilar y documentar las pruebas en Studio.
