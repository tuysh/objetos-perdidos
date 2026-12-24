# Vigilia · bitácora

Base en `a342af5`. Rama de prueba `feat/vigilia`. Mantener la publicación y `main` intactos.

- [x] Renovar la dirección de arte y el recorrido.
  - `docs/direccion-arte.md`, `docs/mundo-de-los-suenos.md` y guías de trabajo alineadas en detalle selectivo, dos señales y ruta fotográfica.
  - Base con `npm test` en verde. Tras editar, `npm run build` y `npm run check` sin errores. Comparar siluetas y escala de objetos en Studio.
- [x] Corregir la visibilidad entre salas.
  - `Sight.ts` y `DreamClient.ts` ocultan partes, carteles, luces y efectos de otras salas sin mover el suelo ni tocar a otros jugadores. El cambio espera a `Here`.
  - Build y ciclos en verde. `test-album` cubre ida y vuelta, adición tardía, retirada y restauración de transparencia. Probar con streaming y con gráficos al máximo en Studio.
- [x] Graduar la fotografía del sueño desde el álbum.
  - El cliente monta `Film`, una viñeta suave, color por sala, halo y foco lejano. `Álbum → Ajustes` cambia la intensidad local sin afectar el sonido. La foto recupera la visibilidad de su propia copia del cuarto.
  - Build, ciclos, Biome, `test-album` y `test-audio` en verde. Probar las cuatro opciones en pantallas reales con calidad alta y baja.
- [x] Modelar y animar las dos apariciones.
  - `Presence.ts` monta solo la sala activa y anima los pivotes, la respiración y los párpados. El reloj del servidor determina la apertura del Vigía.
  - `build` y `check` en verde. `test-album` probó las diez salas y retiró las apariciones al salir. `test-chapter 2 0` mantuvo dos finales independientes. Se reabrieron los dos proyectos en Blender 4.3 y se inspeccionaron los nodos GLB.
  - Primera parte compilada en `appearances/dream`, `sculpt` y `Relief.ts`. `test-figures` midió 45 552 triángulos en el Vigía y 39 832 en la Jardinera. `test-relief` simula carga, falta de memoria, permisos y abandono.
  - `tools/blender-figures.py` crea proyectos editables y GLB por separado. Probar permisos reales en Studio y tiempo de montaje en móviles.
- [x] Abrir la pradera, el invernadero y los desvíos.
  - La pradera y los ocho desvíos añaden aproximadamente 77 146 studs² antes de restar obstáculos. El cuarto oscuro suma otros 884. Se conservaron las entradas y el anillo de conexiones.
  - Build y ciclos en verde. En Lune pasaron las llegadas de seis partidas, la interfaz y la ruta en pareja del plano 2. Se revisaron los encuadres de las ocho cámaras en Blender. Pendientes las colisiones físicas y las luces de Studio.
- [x] Integrar las pruebas, los negativos y la llave en el álbum compartido.
  - El álbum explica las dos rutas, guarda los negativos en Caminos y señala qué falta para la llave. Las dos pruebas tienen pistas visuales y audio. El servidor valida también el billete de la Terminal y las pisadas del faro.
  - Build, ciclos y las pruebas de recorrido, salas, álbum y capítulo en pareja en verde. Las 192 semillas cubren las dos pruebas, las dos series y las combinaciones. Verificar el ritmo de lectura con pantalla pequeña.
- [x] Dar una anatomía común a los ojos del capítulo y esculpir las setas en Blender.
  - El ojo de los tres protagonistas comparte la misma bóveda que cubre el blanco al cerrar. El Vigía usa 52 536 triángulos, la Jardinera 46 816 y las Cantoras comparten un juego de 57 184. Las tres animaciones editables de Blender se reproducen a 24 fps.
  - Build y ciclos en verde. Pasaron en Lune las pruebas de mallas, sala, álbum y óptica. La decoración local admite seis miradas articuladas a la vez y dos en primer plano. Los durmientes mantienen los ojos cerrados.
- [x] Comparar el tratamiento de cámara con la cinta original y ajustar el color de las salas.
  - En `a342af5` los sueños usaban luz y niebla por lugar. En `v1.0.0` y en supervivencia el vídeo usa contraste +0,1 y saturación −0,1. `Film.ts` permite recuperar esa paleta y las líneas de la cinta. `test-album`, `test-optics`, build y ciclos en verde.
- [x] Revisar los materiales y la escena de entrada con la nueva dirección de arte.
  - Eco usa tela cosida y ojos móviles. En el Campo se renovaron las nubes, el árbol, las margaritas y la mesa. El visor de Sol comparte el cuerpo de las cámaras de los ocho desvíos.
  - Build y ciclos en verde. En Lune se completó el capítulo en pareja por los encuentros y por las ocho cámaras. Comparados tres encuadres de la geometría de la base y de la rama en Blender. Comprobar el alcance de los avisos en la mesa y el color en Studio.
- [x] Afinar el visor y la llegada a la casa.
  - La cámara recibe el foco de cada escena. Las apariciones miran al visor y vuelven a mirar al personaje al salir. En la puerta se repiten los emblemas de la foto de prueba y ocho remaches.
  - Compilación y ciclos en verde. En Lune se comprueban el foco, el giro de la hoja, la entrada en primera persona y la restauración de los reflejos después del blanco. En Studio, probar a acercarse, retroceder y volver a la casa desde los créditos.
- [x] Revisar el recorrido, las pruebas y la entrega.
  - Actualizados el recorrido del plano 002 en `docs/pruebas-capitulo-1.md` y la arquitectura. `npm test` compiló los dos lugares, comprobó 390 módulos sin ciclos y cubrió 192 planos, 384 secuencias, tres partidas en pareja, las cuatro opciones de imagen y el sonido. Pasaron Biome, StyLua y la compilación de Luau.
  - En una comprobación geométrica adicional, las entradas, las metas y las acciones se podían alcanzar en una cuadrícula de medio stud. Se revisaron 166 puntos por plano en 002, 119, 032, 064, 167 y 016. Los seis GLB se reimportaron en Blender. Las tres versiones animadas tienen una pista de seis segundos y vuelven a su pose inicial.
  - Se volvió a abrir la copia de `game.rbxlx` con Lune. El arranque de Studio es `DREAM`, con Foto y la firma `Vigilia`. Pendientes en Roblox Studio las colisiones físicas del avatar, los permisos de audio y de mallas, la latencia y el rendimiento en dispositivos reales.

- [x] Comprobar también la versión de piezas de las tres figuras.
  - En la Cantora, el perfil del sombrero tapaba parte del velo y atravesaba la base clara. `Amanita.ts` ajusta cada mota a la superficie y coloca las láminas bajo el borde. La versión de piezas utiliza 343 partes.
  - `test-figures` detectó la intersección en la compilación anterior y pasó con el cambio. Se revisaron los ángulos bajo y superior en Blender. Las tres exportaciones para mallas detalladas siguen idénticas. `npm test` volvió a pasar, incluidos el build y la comprobación de ciclos.

## Vuelta de jugabilidad

- [x] Separar intentos y mensajes del progreso del grupo.
  - `Journey`, `Travel`, `Trials` y `DreamClient` distinguen señales comunes e intentos personales. Cruzar fuera del arco tiene indicación, la cuarta nota se ilumina y cerrar el álbum repite la demostración interrumpida.
  - `npm run build`, `npm run check`, `test-album`, `test-audio`, `test-vigils` y tres partidas de `test-chapter` pasaron en Lune. La 067 incluye un tercer jugador que llega con las dos señales obtenidas. Pendiente la prueba con latencia en Studio.
- [x] Hacer legible el primer minuto y el regreso a la mesa.
  - `Field` acerca la aparición a la nota. `story/Dream`, `Album` y `Negatives` distinguen lo que llevas de lo entregado, dan una pista al principio de la página y reservan los nombres hasta descubrir las salas. `Journey` guarda quién consiguió cada hallazgo.
  - Pasaron build y comprobación de ciclos, 192 recorridos de `test-journey`, `test-album`, `test-scenes` y tres partidas de `test-chapter`, incluida la lectura sin mover el avatar y las firmas al entrar tarde. Comprobar tamaño de letra con teléfono real.
- [x] Poder volver por una foto y elegir un recuerdo personal.
  - `Prints`, `Negatives` y `PrintGate` muestran los ocho relieves del cuarto oscuro y dejan elegir una copia personal. `Travel.negative` valida la foto, el Campo y la distancia, y usa el paso de carga habitual. `Field` destaca la escalera con un reloj y `Keepsake` deja libre la vista.
  - Compilaron ambos lugares y la comprobación de ciclos pasó con 391 módulos. Pasaron `test-album`, `test-journey`, `test-scenes` y los tres `test-chapter`. Se probó el viaje de una visita tardía, el reintento tras una confirmación fallida y el rechazo de datos inválidos. Revisado el encuadre en Blender. Faltan los controles táctiles reales en Studio.
- [x] Hacer que el sueño recuerde al jugador.
  - `Exposure` vuelve a montar la mesa, el negativo elegido y la cámara. `World` identifica la figura del mirador. `DreamClient` recuerda quién miró la novena foto. `Finale` se acerca al objetivo, ajusta el ángulo para móvil y devuelve la cámara al avatar tras los créditos.
  - El build y la revisión de ciclos pasaron con 392 módulos. `test-album` compara dos finales, uno interrumpido y otro completo, y comprueba que no cambien las demás figuras. Pasaron la sala 067 en grupo, el plano 151 con una sola persona y `test-scenes`. Se revisó en Blender la posición de la puerta y de los modelos.
- [x] Reunir a los amigos junto a las cámaras y conservar las pistas locales.
  - `Travel` sitúa las llegadas junto a cada trípode. `Album` y `PrintGate` muestran quién sigue en la sala y mantienen la pista del letrero hasta revelar el negativo. Cambiar el número de visitantes conserva el botón de cruce.
  - Build y comprobación de ciclos correctos. Pasaron `test-scenes` en dos variantes, `test-album`, 192 rutas de `test-journey` y `test-chapter` con una, dos y tres personas. La copia del Parque quedó a menos de 13 studs del atril. Falta el ensayo de latencia real.
- [x] Dar una razón para regresar por la puerta cosida.
  - `Gate`, `Shadow` y `Thread` unen la pantufla del marco con una copia del pijama. `Travel` confirma la ida y `Album` deja tres puntadas en Caminos. La vuelta conserva el recuerdo compartido.
  - Compilación, ciclos y pruebas de cliente, servidor y salas correctas. En Blender se separó la silueta de la cabeza del jugador. `test-seams` reprodujo las dos rutas que pasan de largo y el regreso intencional en 1 152 variantes por ruta. Pendiente observar cuántas personas se giran sin ayuda.
- [x] Dejar sitio a los seis jugadores al llegar juntos.
  - `Passages.apart` busca hueco al terminar de cargar. El Campo y el cuarto reciben a los seis en arco. Las cámaras y las puertas respetan las paredes de la sala.
  - Pasaron la compilación, la comprobación de ciclos, `test-album`, las cuatro partidas anteriores y `test-chapter 32 1 friends`. `test-scenes` comprueba el suelo y el espacio en 1 152 llegadas de grupo. La prueba de seis encontró seis posiciones en lugar de una en ambas salas. Revisar la perspectiva y la latencia en Studio.
- [x] Hacer visible al grupo cuando se reúne en el cuarto.
  - `Album`, `Pages` y `DreamClient` distinguen la invitación familiar, las otras visitas y la novena foto pendiente. El contador se actualiza sin sustituir el botón elegido.
  - Compilaron los dos lugares, sin ciclos. Pasaron el cliente y los recorridos de grupo del crítico. El sexto encontró a cinco en el cuarto, vio bajar la cuenta a cuatro, entró, miró la novena, terminó y pudo volver. Falta comprobar las fuentes y la lectura de las pistas en móvil.
- [x] Probar las rutas en solitario, en grupo y al llegar tarde.
  - La [prueba desde seis perspectivas](prueba-jugadores-vigilia.md) recoge los problemas reproducidos y las tres rondas de cambios. Las rutas de Studio quedan en `pruebas-capitulo-1.md`.
  - `npm test` compiló los dos lugares y revisó 394 módulos sin ciclos. Pasaron los 192 planos, los tres recorridos de la costura, 1 152 llegadas de grupo, cinco partidas del capítulo y las pruebas de álbum y audio. Biome revisó los 83 archivos modificados de `src`. Falta probar en Studio con red real, teléfono y mando, y preguntar qué escena queda en la memoria al día siguiente.

- [x] Conservar la selección y los visores de Caminos mientras viajan los amigos.
  - `Album` conserva la lista de textos en pantalla y la suelta al cerrar. `Negatives` actualiza las visitas a través de `Ui.row`. En el mismo recorrido simulado, al recibir solo `Company` se pasó de sustituir 377 instancias de Caminos a sustituir cero.
  - `npm test` en verde, sin ciclos en 394 módulos. La prueba de álbum conserva los ocho visores, el mapa y el botón al pasar de dos amigos a uno, cambiar de amigo y quedarse solo. Biome revisó los 84 archivos de `src` y se compiló el Luau generado. Falta comprobar el gesto táctil en un teléfono real.

## Corrección de luz diurna

La revisión parte de `6795621` en `fix/brillo-vigilia`.

- [x] Recuperar el azul del horizonte y el volumen de las nubes y los blancos del Campo.
  - En `Hills`, `Coast`, `Fence`, `Field` y `House` se separaron los tonos de nubes, ropa, postes, tablones y fachada. `Porcelain`, `Pool`, `Showers` y `Beach` reservan los blancos más claros para detalles. Con el plano 2, variante 0, se conservaron formas y posiciones de las piezas al comparar las dos versiones del Campo, la Piscina y la Playa.
  - `Ambience`, `Daylight` y `Film` ajustan la luz del cliente antes de la película. El Campo pasa de 2,45 a 1,65 de sol y de −0,06 a −0,50 EV en Media. El registro de las diez salas conservó los valores anteriores de las otras siete. Compilación y comprobación de ciclos en verde.
- [x] Probar la luz de día en los cuatro filtros, al cambiar de sala y al volver de la casa.
  - Se añadió **Luz de día** a Ajustes. `test-album` comprueba el ciclo de niveles, la mezcla independiente, la vuelta desde los créditos y la restauración de efectos de plantilla. `test-scenes` controla la separación tonal de las dos familias de nubes y los blancos extensos.
  - `npm test` pasó, sin ciclos en 395 módulos. También se recorrieron en Lune las 120 combinaciones de sala, nivel y filtro, primero sin efectos añadidos y luego con un cielo personalizado. El vestíbulo compilado es idéntico al anterior. Falta comprobar las luces en Studio y en un teléfono según `docs/pruebas-capitulo-1.md`.

## Cómo retomar

Leer `docs/vigilia-decisiones.md`, comprobar `git status` y ejecutar `npm ci` si faltan dependencias. `npm test` compila ambos places, comprueba ciclos y ejecuta las pruebas en Lune. Abrir `game.rbxlx` para la prueba física en Studio. Usar `game.project.json` para el juego con Rojo.
