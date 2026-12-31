# Paisaje sonoro · avance y prueba

- [x] Preparar los sonidos.
  - 63 WAV editados en `assets/audio/fuentes/paisaje/`, con 36 pasos y 27 efectos. Se escucharon los recortes y la mezcla de demostración fuera del motor.
  - `python3 tools/gen_audio.py --paisaje` empaqueta el OGG y genera `PaisajeAtlas.ts`. Dos ejecuciones dieron archivos idénticos. Se conservaron los atlas e IDs anteriores.
- [x] Integrar los contactos y los ambientes.
  - `common/client/animation/Footsteps.ts` reúne la selección por superficie para los dos lugares. Reemplazó al antiguo módulo del álbum. `Foley.ts` controla la descarga y la alternativa.
  - En `game/client/road/`, la marcha usa la velocidad medida por la animación, la escalera sigue la altura real y el coche sigue el reloj del servidor. El sedán de la parada y el avión usan sus modelos como fuentes.
  - `RoomAudio.ts` sigue los cuatro cuartos del vestíbulo. En supervivencia, `Ambience.ts` añade el reloj y el campo, y `ambience/Steps.ts` detecta los charcos que omite el raycast.
- [x] Revisar el código y la mezcla.
  - Se ajustaron la alarma y el zumbido tras escuchar los archivos. Se redujo el nivel de la alternativa sintética del motor y se evitó repetir un apoyo al reanudar la escalera.
  - La versión inicial superó 24 pruebas. Se simularon carga correcta, ID vacío y descarga fallida.
- [x] Adaptar el capítulo a la revisión `c51cf1b` de main.
  - Se conservan la alarma ligada a la mano, la animación del sedán con la llave puesta, los tiempos de la parada, la tregua de la persecución y la rotura de los peldaños.
  - `Soundscape.ts` reconoce El otro lado. El mirador conserva las pisadas de Vigilia y la mandíbula. Se retiraron la llamada a una puerta y la voz del cierre anterior.
  - `tests/chapter/road-audio.test.luau` verifica la nueva secuencia, los 63 tramos y el vestíbulo. El archivo `paisaje.ogg` conserva los mismos bytes que el anterior.
  - Pasaron las 26 pruebas de `npm run verify`, los contratos de ambos lugares, `npm run typecheck`, `npm run build` y `npm run check`. Se comprobaron los 64 punteros de Git LFS frente a sus archivos.
- [ ] Activar y escuchar en Roblox Studio.
  - Sigue pendiente el ID que Roblox asigna a [paisaje.ogg](../assets/audio/paisaje.ogg) y el permiso de la experiencia. Sin Studio conectado no se han probado la moderación, los altavoces ni la atenuación espacial real.

## Cómo retomar

1. Revisa [las decisiones](paisaje-sonoro-decisiones.md) y [la guía de importación](../assets/audio/README.md#cómo-subirlos-a-roblox). Para activar el banco, asigna el ID a `paisaje` en `src/common/shared/Sounds.ts`. Ejecuta `npm run build` y `npm run check`.
2. Abre `lobby.rbxlx` en Studio. Prueba pasillo y cuartos de 1, 2, 4 y 6 personas. Entra y sal rápido. El sonido de entrada debe sonar una sola vez y el ambiente anterior debe desaparecer.
3. Abre `game.rbxlx` con auriculares. Comprueba reloj, manta y alarma, luego camina del asfalto al arcén y al pasto. Cierra los ojos y escucha el fondo. Comprueba los dos arranques. Si otra persona ya dejó la llave puesta, el giro del interruptor debe omitirse. En el banco espera el aviso, cierra los ojos y avanza. El claxon debe cesar al abrir los ojos y el pitido debe desvanecerse al levantar el cuerpo.
4. Revisa la cabina, el recibo, el sello, el espejo, la pasarela y el puente. Gira la cámara durante la persecución. La dirección de los pasos debe cambiar y la del pulso se mantiene. Al recuperar distancia se oye otra vez el viento. Pausa la escalera, escucha el avión y comprueba la rotura y los agarres. Al pasar a El otro lado, sigue las pisadas hasta el mirador y comprueba los pasos de Vigilia antes de los créditos.
5. Prueba `StudioMode` con `normal` y `hard`. Compara refugio, campo y alcantarilla. Camina dentro y fuera de los charcos. En Silencio total deben permanecer los pasos y apagarse el fondo del campo.
6. Repite con dos jugadores y en altavoz de móvil. Comprueba que se distingue al compañero de las señales de peligro y que no aparecen errores de permisos en la consola.
