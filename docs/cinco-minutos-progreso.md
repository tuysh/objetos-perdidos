# Cinco minutos más · Estado y pruebas

- [x] Exportar el primer mapa y montar ocho escenarios en Roblox.
  - `tools/export-road.py` genera `src/game/shared/road/Survey.ts` a partir del modelo del primer tramo. La comprobación de Blender cubrió las 41 cámaras y los recursos del primer tramo.
  - En `src/game/shared/appearances/road/` están las piezas, la carretera y las nubes. Se revisaron encuadres de la geometría montada con vistas de diagnóstico en Cycles. Se despejó el paso de mantenimiento, se estrechó el acceso a la pluma y se separó la revelación del muro de la huida.
- [x] Sustituir el inicio de Vigilia por el sueño del padre.
  - `main.server.ts` y `main.client.ts` seleccionan `RoadServer` y `RoadClient` para el destino `dream`. El selector del vestíbulo conserva los otros dos modos.
  - Ambos lugares cargan el avatar personal. Las tomas del despertar y del plano ocultan localmente los accesorios mientras dura la vista.
- [x] Comprobar la progresión y el juego compartido.
  - `tests/chapter/road.test.luau` comprueba el arranque del servidor compilado, cuatro participantes simulados, ambas salidas del cuarto, el desvío, el barco tras una desconexión, los tres ángulos del espejo y la llegada individual a la puerta.
  - Se muestrearon los 11 apoyos de regreso, el paso lateral y tres líneas del puente cada cuarto de stud después de restaurarlo. Antes de recuperarlos, los dos vanos carecen de piso.
  - Se corrigió el aviso de la carrera al reconectar y se probó una carga de 12 segundos. Se comprobaron el reintento individual y la pausa al subir.
  - `tests/chapter/road-client.test.luau` simula teclado, mando, tacto, cámara y sonido. Los dobles de prueba de Lune no ejecutan el motor físico ni la reproducción de Roblox.
- [x] Incorporar y comprobar la geometría y el cielo de Blender en el lugar compilado.
  - En la primera versión se trasladaron 603 292 triángulos en 85 mallas agrupadas en 62 conjuntos. El recorrido simulado mantuvo hasta 169 810 triángulos a la vez en los puntos muestreados, sin contar copias de hierba o piezas de Roblox. El resultado depende del recorrido y del equipo.
  - `tests/chapter/road-art.test.luau` recorre las páginas comprimidas, valida los índices, las normales, las coordenadas UV, las seis caras del cielo, las tres vistas del espejo, el prado y las vistas de la cornisa. Prueba el cambio a piezas nativas cuando se deniegan permisos o falta memoria. Lune simula los servicios de recursos editables.
  - El muro tiene cuatro mallas de relieve, colores interpolados, detalle de hierba y dos franjas de hojas, una a cada lado de la escalera. La cámara 34 permite contrastar las sombras de las nubes y el tamaño de la casa. Las vistas 35 y 40 sirven para el pie de la escalera. La 38 permite comprobar las tablas y la abertura central del segundo descanso.
  - La prueba del muro incluye API desactivada, rechazo de la reserva del segundo panel, carga sin textura y liberación al alejarse. La prueba de la casa comprueba la cámara de respaldo y la proyección con imágenes editables. La prueba de cliente contrasta la base y la cornisa con la óptica de Blender, la salida por movimiento y el regreso al encuadre anterior.
  - Se corrigió la coincidencia de nombre entre la colisión y el modelo del coche azul. La prueba verifica que cada ruta de detalle encuentre un solo modelo. También comprueba los segmentos luminosos del despertador, las divisiones de la radio, los textos del recorrido y los pliegues del barco.
  - Se revisaron el dormitorio, ambos autos, la parada, la caseta, el accidente, el puente y la casa con vistas técnicas reconstruidas en Cycles. La iluminación, la interfaz y los materiales finales dependen del cliente de Roblox.
- [x] Integrar la marcha en primera persona y los cambios de luz por tramo.
  - `tests/chapter/road-walk.test.luau` ejecuta el código compilado con raíces y articulaciones R6 y R15. En diez segundos mide 22 apoyos de marcha y 31 de carrera a 30, 60 y 120 FPS. Se corrigió la pérdida de cadencia al recibir menos posiciones que cuadros. La prueba también cubre 30 posiciones y 120 cuadros por segundo.
  - Se comprobaron el reposo junto a un obstáculo, la marcha lateral y hacia atrás, los traslados, la reaparición, la cámara de otro jugador y el ajuste de movimiento reducido con servicios simulados. `tests/chapter/road-client.test.luau` revisa los ocho cambios de fotografía, los encuadres y la vuelta al control personal. En 50 studs simulados con el animador completo se registraron 11 solicitudes de sonido de suela, seis de asfalto y cinco de madera. Lune aplica los valores finales de cada transición de inmediato.
  - Blender 4.3.2 abrió el primer mapa y comprobó las 41 cámaras y los 17 volúmenes. El ensayo en Cycles del camino a la casa usa las posiciones de los ojos calculadas por `Walk` y una aproximación a la luz de Roblox.
- [x] Integrar los acabados de Blender con Lunarc 0.32.0 en los ocho escenarios.
  - `tools/prepare-finishes.py` prepara una copia de las piezas estáticas. `lunarc model map` procesó 16 mallas con 3056 triángulos y 34 canales de textura. `lunarc model verify` comprobó los 14 archivos de esa entrega. La diferencia media de color del **peldaño de fresno** fue de 0,3485 %, 0,3631 % y 0,2970 % en las tres vistas de Cycles. Se refieren al GLB reimportado en Blender, antes del empaquetado para Roblox.
  - `tools/pack-finishes.py`, `Finish.ts`, `Detail.ts` y `Sculpt.ts` conservan las UV, las normales y la ubicación de las 450 piezas. `road-art.test.luau` comprobó las dimensiones y las rutas en el lugar compilado. Con servicios de recursos simulados se cargaron 17 grupos, incluidos ambos coches. Se observaron 29 peldaños de detalle al pie y 60 a 316 studs de altura. El recorrido cargó 604 844 triángulos en total y llegó a 170 410 simultáneos sin contar copias ni piezas nativas. Estas cifras no miden los FPS.
  - Se probaron la pérdida de los mapas auxiliares, el rechazo del color, el segundo panel del muro sin memoria y el regreso al material de hierba. Si se conserva la capacidad para imágenes, la pared usa `Loam.CloudShade.Meadow`. La prueba verifica el contraste entre zonas soleadas y sombreadas y la liberación de la imagen al recuperar las mallas.
- [x] Afinar la marcha y la bruma sin cambiar la ruta.
  - Con muestras físicas de 30 Hz y cámara de 120 Hz el salto máximo entre cuadros pasó de 0,02473 a 0,00623 studs caminando y de 0,05256 a 0,01335 corriendo. Se mantuvieron los apoyos de cada avatar. La prueba mide el desplazamiento local de la cámara con Lune.
  - La reconstrucción desde el puente mostró el contorno de la pared contra el cielo. `Reveal` en `Mist.ts` lo oculta hasta la nube, también si el detalle termina de cargar antes de llegar. Se repitieron las tomas 15 y 17 en Cycles. `road-client.test.luau` cubre el cruce en los dos sentidos, el cambio de altura, la calzada visible y el regreso desde la panorámica.
  - Compilaron ambos lugares con Sloptor 3.0.3 y Rojo 7.8.1. `npm run check` dio 698 módulos sin ciclos, `npm run typecheck` comprobó 716 archivos y `npm test` pasó 22 pruebas. `npm run verify` inspeccionó 65 scripts en el vestíbulo y 692 en el juego. Pasaron las 8 y 11 reglas de los contratos respectivos.
- [x] Recuperar las mallas del capítulo tras el cambio a Lunarc.
  - La rama de la migración carecía del montaje FBX que se conservaba en `fix/calidad-capitulo` y en Capítulo I de Studio. La restauración sobre la base de Lunarc está en `fix/restaurar-capitulo-lunarc`. Mantener juntos `assets/ChapterFBX.rbxmx`, `game.project.json`, `Imported.ts` y los cambios de `World.ts`. El archivo XML usa los identificadores existentes de Roblox.
  - El juego carga 98 mallas en 13 plantillas. `Detail.ts` evita duplicar la calzada, el dormitorio y los coches. Las mesas conservan la madera de Lunarc y el barco separado. `Scene.ts`, `Film.ts`, `Mirage.ts`, `Mist.ts` y `Sky.ts` coordinan el sol, la bruma y la vista de la casa.
  - En Studio, los paneles del prado agotaban la reserva editable antes de cargar la escalera. `Sculpt.ts` fija cada malla y libera el molde. `Finish.ts` aplica la sombra del prado a la pieza. Se comprobó la veta con el personaje en pausa dentro de la sombra y se observaron 68 peldaños de detalle a la vez durante el ascenso.
  - Lunarc 0.33.0 con Sloptor 3.0.3 compiló ambos lugares. Pasaron `npm run check` con 700 módulos sin ciclos, `npm test` con 22 pruebas y `npm run verify` con 718 archivos de TypeScript y 24 reglas de contrato. Las pruebas contemplan la ausencia de las plantillas, las API denegadas, un solo molde editable disponible, las colisiones de los vanos y el progreso compartido.
- [x] Comprobar el montaje en Play con el MCP de Studio.
  - Se compararon con la compilación de Lunarc los 111 módulos de la actualización del capítulo. Se usó el lugar de Capítulo I abierto en Studio, con un jugador y desplazamientos asistidos entre escenas. La prueba de Play es independiente de la prueba instrumentada descrita más abajo.
  - Se probaron las dos salidas del cuarto, la apertura de cortinas, el motor, el claxon, la banca, la mesa, el sello, el espejo, los dos parpadeos del puente, la entrada y salida de la carrera, la panorámica, la pausa en la escalera y el final al tocar la puerta. Se compararon los gráficos al mínimo y al nivel alto en el dormitorio y el coche y se devolvió la calidad al nivel 1.
- [x] Afinar la fotografía del capítulo en Play.
  - Se contrastaron el dormitorio y el sedán con las vistas 01 y 05 ya renderizadas en Blender. La panorámica 34 y el porche se comprobaron en Studio. La fuente de Blender quedó intacta.
  - En `ChapterFBX.rbxmx` las dos cortinas se ven también del reverso. `Imported.ts` conserva la luz de los segmentos del reloj. `Film.ts` mantiene un grano fino inmóvil y un tono frío en las sombras por debajo de los controles.
  - En Play comprobar que `Workspace.Sunlight` mantiene la luz cálida del dormitorio con las cortinas cerradas. Al volver a dormir, el grupo deja sitio a las manchas de luz del asfalto. En el jardín, revisar el borde del césped al mirar de lado y el contraste del porche.
- [x] Corregir el desvío y los arcenes, añadir bancos de nubes y probar la persecución manual.
  - `Highway.ts`, `Meadow.ts` e `Imported.ts` conservan los arcenes del FBX. La salida de la banca usa losas que siguen el relieve hasta el estacionamiento. En Studio el avatar recorrió desde Z −712 hasta −805 sin perder el contacto con el suelo.
  - `CloudField.ts` y `Sky.ts` mantienen el vapor por debajo del suelo y el paso de nubes a mayor altura. Probar la vista lateral en el puente. `Mist.ts` restaura solo las proyecciones que aún pertenecen al muro al cruzar el banco cerrado.
  - `Journey.ts`, `Traveler.ts`, `RoadServer.ts` y `Controls.ts` aceptan Correr durante el aviso o al huir. Las pruebas simulan teclado, botón X y toque, dos capturas y la ayuda. `Walk.ts` conserva 38 apoyos en diez segundos a 30, 60 y 120 FPS.
  - En Play se comprobó la carrera con movimiento dirigido por script a 26 studs por segundo y vuelta a 10 al cruzar el muro. Al mirar hacia atrás se ven las franjas de `Redaction.ts`. Al llegar desaparecen la copia y la sombra. Queda valorar la dificultad con jugadores y mando físico.
- [x] Unificar el asfalto y distinguir las dos rutas de la estación.
  - `Highway.ts`, `Imported.ts`, `World.ts` y `Detail.ts` usan el mismo pavimento desde el sedán hasta el muro. Las plantillas siguen en ServerStorage. Se omiten cuatro capas de asfalto FBX al montar las copias y se conservan las franjas. El recorrido de prueba sin las plantillas cargó 602 410 triángulos, con 169 590 simultáneos sin contar instancias.
  - `Sky.ts` marca el retorno con una nube. El separador se revela junto con la salida de la banca. En Play con movimiento guiado desde Z −697, seguir recto devolvió al avatar a X 38, Z −460. Por la izquierda recorrió desde Z −711 hasta −805 sin perder apoyo. La entrega del barco abrió la pluma y los dos vanos volvieron a aparecer tras resolver las pistas.
  - La vista elevada del puente reveló pequeñas aberturas en el borde exterior. Se ajustó el solape en las curvas conservando los cortes de las juntas móviles. `road.test.luau` comprueba ambos bordes de cada giro con las piezas visibles del pavimento.
- [x] Entrar en la nube del desvío antes de volver a la banca.
  - `LoopMist.ts` y `Sky.ts` mueven el vapor a tres alturas. `Scene.ts`, `RoadClient.ts`, `Mist.ts` y `Film.ts` ajustan la visibilidad según el avance y la ruta personal, sin cambiar el disparador del servidor.
  - En Play con movimiento guiado, la recta desde Z −697 redujo el alcance hasta 5 studs y devolvió al avatar a la banca (X 38, Z −461). El alcance volvió a 505 y la capa de cámara desapareció. Por la izquierda se llegó a Z −795 sin perder apoyo.
  - `road-client.test.luau` cubre la pausa, el retorno, el carril abierto y el avance a 30, 60 y 120 FPS. Pasaron las 22 pruebas de Lunarc. Revisar en móvil el borde del vapor sobre la doble línea.
- [x] Integrar el cielo y las nubes locales de Blender en el mapa jugable de Lunarc.
  - `CloudField.ts`, `Sky.ts` y `Scene.ts` separan el fondo de seis caras, los bancos de vapor y el paso de hebras altas. `LoopMist.ts` usa la misma imagen compartida para el desvío. Se conservaron la banca, la salida de la estación y el descenso al tocar el claxon.
  - `road-art.test.luau` recorre las 180 posiciones y comprueba las doce siluetas, la alternativa sin imágenes, las capas superiores, el despeje de la escalera y la reutilización. Se midieron hasta 91 superficies de Banks en la muestra.
  - Se reconstruyeron en Cycles las vistas 07, 13 y 34 con posiciones y transparencias calculadas por el cliente compilado. Falta contrastar iluminación, solape y rendimiento en Studio y móvil.
- [x] Sustituir el inicio por la toma personal de `Despertar.blend`.
  - `Traveler.ts` y `Journey.ts` controlan el inicio y la vuelta a pie. `Lens.ts`, `Awakening.ts`, `Eyelids.ts` y `AvatarArm.ts` reproducen la toma. `Imported.ts` conserva una tecla móvil sobre el FBX y `Audio.ts` sincroniza el clic.
  - Blender comprobó los dos tramos y la nueva toma. Las 511 muestras de cámara y 90 poses de brazo coinciden con la exportación. Lune comprobó el contacto, la retirada, las dos salidas del cuarto, los avatares R6 y R15 y el movimiento reducido.
  - Pasaron las 22 pruebas, la compilación de los dos lugares, los contratos y la revisión de ciclos. En Play se comprobaron el despertador, la copia del brazo, las opciones y la vuelta a pie junto al sedán con el cielo y las nubes activos. Los 324 módulos del capítulo coincidieron con la compilación después de detener Play. Queda revisar las mangas en distintos avatares, el sonido de la tecla y el rendimiento en móvil.
  - Se retiraron «Volver a dormir» y «Levantarme» del inicio y la exploración opcional del cuarto. La alarma y el paso a la carretera siguen los tiempos de Blender. El servidor ignora las acciones antiguas.
- [x] Incorporar la cámara de `Cinco-minutos-camara-v2.rbxlx` al capítulo actual.
  - `FirstPerson.ts`, `BodyView.ts`, `Walk.ts` y `PlayerAnimation.ts` reproducen la vista y los brazos de la versión recibida. `Scene.ts` delega la visibilidad en un único controlador. Se conservan el despertar de Blender, las nubes y la carrera a 26 studs por segundo.
  - Las 22 pruebas, los contratos de ambos lugares y la comprobación de ciclos pasaron. Se midieron 22 apoyos al caminar y 38 al correr en diez segundos a 30, 60 y 120 FPS. Se comprobaron el foco, la pared, la ropa, el cambio de plano y la reaparición con Lune.
  - Los cinco módulos coincidieron con la compilación en Studio. En Play con R15 se comprobó la mano del despertador, la vista de los pies al bajar la mirada y la marcha junto al sedán. Queda la prueba en dispositivos móviles y con R6 en Studio.
- [x] Reutilizar el parpadeo del despertar durante la partida.
  - `Eyelids.ts` interpola los párpados y el enfoque. `Controls.ts` mantiene la pulsación y gestiona las cancelaciones sin modificar las reglas del servidor.
  - Pasaron las 22 pruebas de Lunarc. `road-client.test.luau` comprueba el toque breve a 30, 60 y 120 FPS, los acertijos, la carrera, el mando, la entrada táctil, la pérdida de foco y el movimiento reducido.
  - En Play, junto al sedán, un toque de F de 60 ms y una pulsación de 1,4 segundos completaron el cierre, la apertura y la recuperación del enfoque. Tras detener Play se verificaron los tres módulos de Studio contra la compilación.
- [x] Animar la prueba del sedán con el avatar personal.
  - La toma independiente [El último intento](../mapas/capitulo-1/01-cinco-minutos-mas/El_ultimo_intento.blend) se revisó en Cycles. `export-driver.py` toma las curvas y `export-relief.py` separa de la malla fija las piezas que se mueven.
  - `Journey`, `Traveler` y `RoadServer` reservan el asiento y validan la puerta, el parpadeo y el intento único. `DriverScene` y `DriverPose` sincronizan la cámara, las articulaciones y las piezas del auto.
  - Tras el informe de manos invisibles, se corrigieron el agarre del canto de la puerta y la mirada en Blender. En primera persona se usan copias locales de ambos brazos. Las pruebas miden el contacto con la manija, el tirador, el llavero y el encendido, proyectan las palmas en pantalla y comprueban la retirada de las copias.
  - Se retiraron el claxon y sus efectos. Junto a la puerta solo se muestra «Subirme al carro». Los avisos de las llaves esperan al final de la búsqueda. Las pruebas cubren teclado, mando, móvil y el rechazo de las acciones antiguas desde fuera.
  - Lune simula las dos rutas y la vista de otro jugador. `road-driver.test.luau` recorre los 552 fotogramas con R6 y dos proporciones R15. Queda comprobar en Studio el contacto con accesorios y ropa por capas y la sincronización con latencia real.
- [x] Sustituir la recuperación de la banca y su plano por el embarque y el atropello.
  - `La_parada.blend` y `tools/export-stop.py` producen la pista de 337 muestras. Se revisaron en Cycles el contacto con el capó y los apoyos sobre el asfalto desde la cámara del pasajero y desde fuera. El espectador conserva su propia cámara.
  - Durante el vuelo la cadera sigue girando en un sentido. La cintura y las piernas tienen curvas independientes. `road-driver.test.luau` compara la orientación de las extremidades con Blender al pasar sobre el techo y al empezar el descenso.
  - `Traveler` y `RoadServer` conservan la vuelta por la nube y abren la salida al recuperar el control. `Passenger`, `Controls`, `Lens` y `Audio` sincronizan cuerpo, párpados, avisos y efectos.
  - Pasaron las 23 pruebas de Lunarc, la compilación de ambos lugares, los tipos y la revisión de ciclos. Falta comprobar en Studio las proporciones de avatares reales, la escucha y la sincronización con dos clientes.
- [ ] Comprobar la experiencia con varios clientes reales, escuchar los efectos y perfilar el rendimiento en móvil.
- [ ] Conectar los identificadores de la nueva música cuando estén disponibles.

## Comprobación con Lunarc y Studio

Para reproducir el montaje artístico, sigue [la receta de Blender](cinco-minutos-decisiones.md#cómo-llega-el-modelo-a-roblox). Para comprobar el arranque, ejecuta desde el proyecto los siguientes comandos con una carpeta de salida nueva.

```bash
npm run build
npm run check
mkdir -p .lunarc
lunarc smoke prepare -o .lunarc/PruebaCapitulo --place game --expect-server Workspace/CincoMinutos --expect-client PlayerGui/RoadFilm --seconds 12 --json
```

La preparación local quedó en `prepared`. Falta abrir la copia `Play.rbxlx` en Studio, iniciar Play y pasar el registro local a `lunarc smoke check .lunarc/PruebaCapitulo --file RUTA_DEL_REGISTRO --json`. Solo contar la prueba de arranque si devuelve `passed` y `roundTrip` verdaderos. Para probar la partida sin instrumentación, abrir `game.rbxlx`.

Con **Allow Mesh & Image APIs** habilitado, comprobar las vetas de la mesa tres y los biseles de los peldaños. En la cámara del cliente, buscar `Lunarc_Rung` en `Workspace.CincoMinutos.Wall.Ladder` y `Lunarc_Door` en `Workspace.CincoMinutos.Wall.House` al acercarse. Revisar el giro, la sombra sobre la madera y la continuidad de la pared al subir. Con memoria limitada puede aparecer solo el mapa de color. Repetir con los permisos desactivados en una copia.

## Comparación del prado en Studio

Después de la huida, comparar el encuadre automático con [la toma 34](../mapas/capitulo-1/01-cinco-minutos-mas/Vistas/34.png) en vertical y horizontal. Comprobar la sombra diagonal, el vapor bajo la carretera y la puerta sobre la escalera. El jugador permanece quieto durante la toma. Al recuperar la marcha, observar cómo se separan las crestas al avanzar y comprobar que la niebla queda atrás.

Después de la persecución, buscar en el cliente `Workspace.CincoMinutos.Wall.Bank`. Con suficiente memoria, contiene cuatro piezas `Blender` y la capa base `Loam` tiene `LocalTransparencyModifier` en 1. Al pie, mirar entre los peldaños. En `Wall.Blades` se ven las franjas de hojas próximas. Moverse de lado para comprobar el relieve y la continuidad de la textura. Al llegar a la casa se liberan las franjas.

En la prueba con los permisos desactivados, comprobar `Loam.CloudShade`, las matas `Sprigs` y la casa en `Workspace.Cornice` mientras se camina hacia la pared. La puerta de la copia distante carece de interacción. Al coronar, comprobar que la fachada de la toma 34 ha cedido el paso a las vallas. Las capturas técnicas en Cycles no sustituyen a esta comprobación en Studio.

## Ascenso a la casa rosa

- [x] Separar las nubes y presentar la casa al cruzar el banco de niebla.
  - `Lens`, `Mist` y `Traveler` coordinan la toma automática. `CloudField`, `Mirage` y `Cornice` separan el mar inferior de las crestas y de las sombras en movimiento.
  - En Lune se revisaron el eje libre, la separación en profundidad, los encuadres vertical y horizontal y el funcionamiento con y sin imágenes editables.
- [x] Animar la escalera con el avatar de cada jugador.
  - Se reabrió `Ascenso.blend` en Blender 4.3.2, se compararon los 382 fotogramas con la exportación y se revisaron vistas de Cycles de los apoyos, la rotura, la recuperación y la llegada al prado. El salto de 201 a 202 comprime el tramo repetido para previsualizarlo.
  - `road.test.luau` recorre el fallo, la pausa, el reintento, la salida y el mirador. `road-client` prueba los controles, la caída de la madera y el bloqueo de la vista. `road-driver` prueba las poses con R6 y dos escalas de R15.
  - Pendiente en Studio. Repetir con dos jugadores a distintas alturas, accesorios y latencia. Revisar el contacto de dedos y pies, el esfuerzo al recuperar la postura, la amplitud del balanceo y la legibilidad de los controles en móvil. Probar también movimiento reducido y visor real.

## El otro lado

- [x] Conectar el segundo mapa en la escalera y sustituir el final de la puerta por la vista de la ciudad.
  - `export-hills.py`, `mesh_data.py`, `Pasture`, `Hills` y las páginas de la ciudad contienen la conversión de Blender. Este cambio conserva los dos archivos originales. La comparación de datos pasó al reabrir el segundo archivo con la ejecución automática desactivada.
  - `Traveler`, `Prairie`, `Countryside`, `OtherSide` y `Basin` gestionan los apoyos y el cambio individual. Se corrigió el redondeo en el punto de retorno de la cuesta. El plano del mirador ganó fondo detrás de la última calle.
  - En Cycles se revisaron los fotogramas 1027, 1028, 1528, 1804, 1805, 5521, 5785 y 5977 de la escena 02 del segundo tramo. Se compararon las vistas 01 a 11 y se comprobó el paso en ambos sentidos con `tools/blender-capitulo.py -- --pasos`. También se revisaron reconstrucciones de la geometría exportada del carril, la abertura y la ciudad.
  - Lune simula el cambio de mapa, la colisión de los límites, la entrada y salida de la presencia, el recorrido al mirador y los créditos. `road-art` descomprime las mallas y comprueba su montaje y retirada. `road-client` incluye la alternativa sin mallas.
  - Falta probar en Studio con accesorios, dos participantes separados, latencia, móvil y visor. Comprobar la colocación de las marcas de suela, el movimiento de cámara al final y el regreso real al vestíbulo.

## Reacción y marcha de Vigilia

- [x] `Traveler`, `LastLook`, `Scene`, `BodyView` y `DriverPose` enlazan el último agarre, la duda en la pradera y la toma personal de la ciudad. `Audio` usa los contactos del clip. `road-client` y `road-driver` prueban el cambio de vista y los giros de R6 y R15.
- [x] `export-vigilia.py` lee la fuente empaquetada. `export-hills.py` deja paso para ocho manos y añade detalle a las fachadas cercanas. `Palms` y `Vigilia` comparten la marcha en ambos niveles de detalle. Se compararon los dos exportadores, el paso por la abertura y las poses del cuerpo.
- [x] Se revisó en Cycles el montaje con avatar de referencia, la casa y los postes en 34, 48 y 91, el contraplano en 167 y 254, los tejados en 420 y 467, la boca en 502 y 557 y el regreso a la cornisa en 566, 656 y 700.
- [ ] En Studio, probar `pradera` con accesorios y `mirador` con dos jugadores. Caminar hacia el borde, observar la llegada de una palma entre los tejados y comprobar el regreso del avatar al último plano. Comparar permisos de malla, teléfono vertical, movimiento reducido y visor.

## Orillas de la carretera y del mirador

- [x] Cerrar los huecos por los que se veía el cielo en Roblox.
  - `Highway`, `Imported` y `Detail` conservan el césped y la roca bajo el relieve. La roca cubre la parte exterior de cada curva y los extremos del puente. Se mantienen las colisiones y los dos vanos del parpadeo.
  - `Basin` prolonga la pradera hasta la ciudad y añade un fondo detrás de las mallas. En la versión simplificada, las calles se solapan hasta la base del pozo.
  - `road`, `road-art` y `road-client` comprueban las juntas, los dos extremos del puente, la rotura de la carretera y dos ángulos de la cámara final. En 96 vistas reconstruidas de la ciudad con y sin mallas, en 16∶9, 4∶3 y 9∶16, el cielo quedó fuera del pozo.
- [ ] En Play, mirar hacia ambos extremos desde el puente antes y después de cerrar los ojos. En `mirador`, comprobar el borde del prado en el contraplano y el interior del pozo al volver a la cornisa. Repetir en vertical y con los permisos de malla desactivados.

## Accesos de prueba en Studio

- `tools/probar-final.luau` selecciona el inicio con Play detenido. [Instrucciones y valores](../README.md#capítulo-1--cinco-minutos-más).
- `RoadServer` lee `StudioInicio` al crear la sesión en Studio y solo aplica el punto elegido a jugadores sin avance previo. `Lens` orienta la vista hacia el final de las huellas al entrar en el mirador.
- `road-start.test.luau` cubre los diez inicios, la retirada con `nil`, una selección desconocida y un servidor publicado simulado. Falta comprobar en Studio el primer encuadre con un avatar real y el reinicio con `nil`.

- [x] Se integraron la parada y la persecución actuales con la toma automática del muro. Las siete pruebas del recorrido pasaron en Lune. La de servidor comprueba que un participante ya pueda caminar al pie del muro mientras otro todavía ve la presentación de la casa.

## Reacciones del capítulo 1

- [x] Sincronizar la mirada, el sonido y el contacto a partir de `1dca559`. Se conservan el embarque a ciegas, el atropello, la carrera interactiva, la subida y el final en el mirador.
  - `Awakening` y `Audio` comparten el reloj de la alarma. El detalle del llavero en la mesita anticipa el del sedán. `Driver`, `DriverPose`, `Journey` y `Traveler` distinguen el descubrimiento, el llavero ya recuperado y una llave que quedó en el contacto.
  - `Lens` recoge la búsqueda del autobús y la mirada desde el suelo. En la caseta, `World` y `RoadServer` sincronizan el golpe con el papel, el folio y la apertura de la barrera.
  - `ChaseMotion`, `FirstPerson`, `Walk` y `Controls` separan el golpe del giro y del texto, encuadran el centro de `Redaction` y devuelven la mirada antes de correr. La respiración mantiene las manos apoyadas. Una captura de pie cancela la carrera y sus controles.
  - Pasaron la compilación, los tipos, el análisis de 793 módulos sin ciclos, las 25 pruebas de Lune y los contratos de ambos lugares. En Blender 4.3.2 se comprobaron las pistas del despertar, el sedán, la parada y la persecución. Se revisaron en Cycles los encuadres de la habitación, la carretera y el giro. También pasó el recorrido de `blender-capitulo.py -- --pasos`.
  - Falta Play en Studio. Seguir la tabla de abajo con R6 y R15, en móvil y con dos jugadores. Comprobar especialmente la lectura del reloj, el apoyo en el suelo, el giro con latencia, el sonido del sello y el control en el primer paso de la carrera. Los efectos reutilizan los audios existentes.

## Manos en la escalera y unión del muro con la pradera

- En `Climb.ts`, `Scene.ts` y `FirstPerson.ts` los brazos locales siguen los apoyos de la animación a la vez que la cámara. Se conserva el balanceo y se retiran las copias al caer o pasar a la reacción de cuerpo entero.
- En `World.ts` se bajó la cara superior de `Wall/Wall` sin desplazar la base, los peldaños ni las vallas. En el tramo entre las cercas el respaldo sobresalía hasta 0,096 studs. Ahora el césped lo cubre por al menos 0,443 studs en las muestras.
- `road-driver` comprueba el encuadre de las dos manos con R6 y R15 en tres formatos. `road-client` comprueba la pausa, la rotura, la caída, el paso sobre el último peldaño y la retirada de los brazos. `road` comprueba el apoyo y la separación del muro. Se compararon los 382 fotogramas de `Ascenso.blend` con las pistas y se revisaron en Cycles reconstrucciones de la cámara y las piezas del lugar compilado.
- Pendiente en Roblox Studio. Con `tools/probar-final.luau` elegir `escalera` para ver un ciclo completo o `rotura` para empezar desde el primer descanso. Comprobar las mangas del avatar, el agarre durante la pausa, la vista al recuperar el aliento entre las cercas y la transición a cuerpo entero.

## Cómo retomar

Consulta la [guía de ensayo](ensayo-capitulo-1.md) y [las decisiones](cinco-minutos-decisiones.md). Con [Lunarc](../README.md#instalar-en-linux) instalado, ejecuta `npm ci` y `npm test`. Para repetir las pruebas del recorrido usa `lunarc test --filter road`. La escena se monta durante Play y aparece como `Workspace.CincoMinutos`.

### Recorrido para validar en Studio

Avanzar con el ratón quieto, caminar de lado, retroceder y detenerse contra una pared. Comprobar el ritmo de las pisadas y que el horizonte se inclina con los apoyos y vuelve al centro al parar. Mirar hacia los pies junto al auto y comprobar que se ven las piernas sin atravesar la carrocería. Al recuperarse del atropello o salir de la toma del prado, probar la rueda del ratón y el gesto de zoom. La cámara debe seguir en primera persona. Repetir con movimiento reducido y confirmar que solo cambia la oscilación. Comprobar que la luz cambia gradualmente al cruzar el puente y que los escalones y la hierba se ven nítidos al salir de la nube.

En edición comprobar `ServerStorage.ChapterFBX`. En Play buscar `Room0.FBX`, `Wake.Car.FBX` y `RoadFBX` en `Workspace.CincoMinutos`. En el cliente comprobar `Lighting.La mañana suspendida`, `Rest.Tables.Lunarc_Table` al acercarse y cuatro piezas `Blender` en `Wall.Bank` tras la nube. Verificar la luz de la ventana, el reloj y la radio. Al acercarse a la cabina deben aparecer los pliegues del toldo. Girar el espejo dos veces y buscar una franja amarilla en la curva. Retroceder y volver para comprobar que las piezas cambian de detalle sin perder las colisiones.

Comparar los permisos de **Allow Mesh & Image APIs** activados y desactivados en una experiencia de prueba. El modo sin mallas debe conservar un edredón con pliegues y un cielo de nubes. Antes de publicar en Roblox, revisar costuras del fondo, uso de memoria, cambios de detalle y tiempos de fotograma en móvil con el MicroProfiler.

| Escenario | Comprobación |
| --- | --- |
| Habitación | Abrir `game.rbxlx` y pulsar Play. Sin tocar nada, comprobar que se oye la alarma antes del giro, se lee la hora y la mano la apaga a los 7,2 s. Seguir la mirada al llavero y luego al sedán, el vistazo lateral y la entrega de la cámara a los 17 s. Repetir pulsando E, R, X o Y entre 7,2 y 9,2 s. La toma debe continuar sin botones ni saltos. |
| Despertar | Probar desde el lado del pasajero y desde atrás. Subir por la puerta del conductor con E y esperar la búsqueda. Cerrar los ojos con F durante 1,2 segundos y soltar. Esperar la reacción al llavero y el agarre a los 3,33 s desde la confirmación. Repetir con «Un toque». Comprobar el encendido accidental de la luz, el sobresalto, el fallo del motor, la salida y el bloqueo de otra entrada. En otra sesión recuperar el llavero antes de subir y comprobar que omite la búsqueda. Desde un segundo avatar comprobar la ocupación y que la llave queda en el contacto tras el fallo. |
| Carretera | Seguir de frente y volver a la parada. Sentarse, seguir la mirada hacia el carril y esperar 2,5 s. Al aparecer el aviso, pulsar F y después W. Probar LT y el stick, y los botones táctiles. Soltar, cambiar de ventana y volver a pulsar durante el golpe. Comprobar que el claxon suena a oscuras y que los ojos se abren en el instante del golpe. Se deben ver el capó, el vuelo, la caída, las manos al apoyarse y la vuelta a la vertical. Con otro jugador, observar la caída y comprobar que el desvío se abre para ambos al final. |
| Descanso | Contestar el teléfono o leer el recibo. Recuperar el barco en la mesa 3. Entregarlo a la vez con otra persona. Comprobar una sola marca, el sonido al tocar el papel, la vuelta del sello y el paso bajo la pluma. |
| Accidente | Girar el espejo hasta ver la franja amarilla. Repetir sin restaurarlo y comprobar el paso de nueve studs por la izquierda. |
| Carretera imposible | Caer antes de cada vano. Recuperar la junta del asfalto y después la sombra de la pared junto a los remaches. Cruzar por los bordes. |
| Persecución | Escuchar el golpe, localizar la silueta y mover el ratón justo antes de salir. Comprobar la recuperación de la mirada y la apertura al ganar velocidad. Activar Correr antes y después del aviso en intentos distintos. Esquivar el auto, recuperar el asfalto sin parar y pasar la barrera. Esperar en el suelo mirando las palmas y levantarse con cinco pulsaciones. Fallar dos veces, comprobar que cambian los carriles y probar «Más distancia» con tres pulsaciones. |
| Muro y casa | Intentar girar durante la subida y en pausa. Dejar vencer el tiempo, continuar desde el primer descanso y alternar ocho pulsaciones, empezando por la izquierda. Al llegar, comprobar el apoyo de rodilla y la respiración antes de recuperar la marcha. La casa debe verse al fondo de la vaguada. |
| El otro lado | Avanzar hasta la censura, retroceder y volver a entrar. Probar ambas vallas y cruzar por las tablas partidas. Seguir las suelas. Comprobar el horizonte antes de la última cuesta y el giro de cámara en el mirador. Una persona puede ver el final mientras las demás siguen en la escalera. |

Repetir con un avatar R6 y otro R15, con accesorios y a calidad gráfica baja y alta. Revisar las transiciones de niebla y el volumen de los efectos. Medir por separado el tiempo de recorrido, los acertijos y los reintentos. El viaje al vestíbulo requiere los dos lugares publicados.

## Persecución en la carretera

- [Traveler](../src/game/server/road/Traveler.ts) y [RoadServer](../src/game/server/road/RoadServer.ts) controlan cada carrera. [Journey](../src/game/shared/road/Journey.ts) comparte con el cliente el cálculo de distancia y las acciones disponibles.
- [Chase](../src/game/client/road/Chase.ts) mueve los obstáculos, oculta temporalmente un tramo de asfalto y cambia la luz. [Redaction](../src/game/shared/appearances/road/Redaction.ts) proyecta la sombra en las curvas. Los latidos y pasos aprovechan los efectos ya publicados.
- [ChaseMotion](../src/game/client/road/ChaseMotion.ts) adapta las tomas en primera persona de [Persecucion.blend](../assets/animation/Persecucion.blend) a los brazos del avatar. La caída y el impulso ocupan los fotogramas 1 a 56 a 30 fps. Las pulsaciones modulan el apoyo entre el 16 y el 34. La mano aparta la niebla del 61 al 105. El vistazo hacia atrás ocupa los fotogramas 111 a 195. El sobresalto comienza en el 171. Con movimiento reducido se conserva la mirada del jugador. En RV se omite la toma.
- Las pruebas de [servidor](../tests/chapter/road.test.luau) y [cliente](../tests/chapter/road-client.test.luau) comprueban el giro a 30, 60 y 120 fps, los reintentos, la captura al caer, ambos tipos de cierre, pulsaciones, cambio de carril y vuelta a la mañana. Hay recorridos completos con y sin ayuda.
- En Studio queda comprobar el margen al girar con el pulgar, la altura de los ojos al caer con distintos avatares, la visibilidad de las balizas de noche y el paso de dos jugadores que estén en intentos diferentes. Repetir con la carga de mallas desactivada y con «Reducir movimiento». Véanse los [valores de partida](cinco-minutos-decisiones.md#la-carretera-durante-la-persecución).

### Reeditar las tomas

En Blender, ajustar las curvas de Montura, Palma.L, Palma.R, Codo.L y Codo.R. Para cambiar el contorno de la criatura, editar los puntos y radios de Espalda, Pierna, Brazo y Dedos en la colección 04. El exportador vuelve a generar ChaseMotion.ts y Pursuer.ts. El valor de `peso` en cada palma regula su visibilidad en el juego. Las mangas y el asfalto de referencia solo aparecen en el render de Blender. Para regenerar los datos del cliente desde la raíz del proyecto se necesita el archivo de Blender completo de Git LFS.

```sh
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/export-chase.py
npm run build
```
