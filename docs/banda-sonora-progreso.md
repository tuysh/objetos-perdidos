# Banda sonora · Bitácora

Rama de trabajo `feat/banda-sonora`, actualizada con `main` en `1dca559`. Base del mapa `b4d6ae4`, etiqueta `direccion-dreamcore-v1`. Consulta las [decisiones de música](banda-sonora-decisiones.md) y el [catálogo del capítulo](../musica/capitulo-1/README.md).

## [x] Situar la música en el mapa

- Se cotejaron las dos escenas principales, las vistas de referencia y las 15 marcas del recorrido a pie. Los archivos originales de Blender se conservan intactos.
- El WAV 07 arranca en el fotograma 1 y ocupa 6 000 fotogramas. `WAV/Marcas.csv` incluye los tiempos de las nueve piezas y los fotogramas del paseo. La salida de la presencia en 1 805 es una marca musical añadida.

## [x] Entregar el álbum y los bucles

- `WAV/` contiene las nueve mezclas completas y las listas de 32:01 y 29:45. `Bucles/` reúne las ocho versiones de exploración. El tema de terror queda en la edición completa.
- El reproductor autónomo `Escuchar.html` incorpora los nueve MP3 y el libreto. Se comprobó que el contenido coincide con la edición de escucha.
- El libreto de 12 páginas incorpora las vistas de los dos escenarios, 27 señales de escucha y el motivo del dormitorio. Se revisaron el texto, las alturas del pentagrama y los enlaces del índice.
- Se escucharon las mezclas y las uniones de los ocho bucles. Las mediciones de los WAV y las sumas de verificación están en `WAV/Mezcla.csv`. Los OGG se decodificaron para comprobar la cantidad de muestras y los puntos de repetición.

## [x] Conservar los arreglos

- `Instrumentos/` guarda el banco SF2 con 14 programas, nueve MIDI de tipo 1 y la información de interpretación en CSV. Las 1 546 notas pertenecen a las capas de síntesis.
- Se cargaron los 14 programas y los nueve MIDI en FluidSynth. Se comprobó el audio y la longitud de las secuencias. Los efectos del álbum se escuchan en el WAV.

## [x] Comprobar la entrega

- La sesión de ocho piezas consta de 83 520 000 muestras por canal, 29:00 a 48 kHz. Se comprobaron sus siete transiciones y ocho marcas de entrada. `WAV/Fundidos.csv` guarda las curvas.
- Se regeneraron el banco de sonidos y el WAV continuo con `Instrumentos/Fuentes/`. Ambos coincidieron byte a byte con las exportaciones originales.
- Se cotejaron 1 546 inicios de nota y sus alturas entre MIDI y CSV. Se verificaron los 30 archivos del catálogo gestionados por Git LFS con las reglas y los punteros de Git LFS, y los destinos de las listas y los enlaces.
- En una copia de la escena 02 con la música empaquetada se recuperaron las 12 000 000 de muestras por canal del máster a través de la mezcla de Blender. La copia de escucha se guarda fuera de los mapas fuente.
- En `f69830b` pasaron las pruebas del capítulo en Blender 4.3.2 con `--pasos`, el formato y `npm test` con Lune 0.11.2. Rojo compiló ambos lugares y el análisis de 395 módulos terminó sin ciclos. La música se entrega como arte independiente. No se probó en Roblox Studio.
- Sobre `1dca559` se compilaron el vestíbulo y el juego con Lunarc 0.32.0 y Rojo 7.8.1. `npm run check` revisó 793 módulos sin ciclos. También se probó el reproductor sin conexión con las nueve pistas y sus imágenes.

## Cómo retomar

1. Comprueba la rama actual con `git status -sb` y la disponibilidad de los objetos de Git LFS. Abre la lista local `musica/capitulo-1/WAV/01-Album-completo.m3u8`.
2. Si se modifica un tema, revisa su final y su unión en bucle, las mediciones y las marcas del catálogo. En la pista 07 coteja el recorrido a 24 fps. Para alinear el audio usa el WAV desde el fotograma 1.
3. La música está en fase de producción artística. Una eventual adaptación al juego requerirá decidir las transiciones y probarlas dentro del motor.
