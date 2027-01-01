# Pulido de Objetos Perdidos · Pruebas

Las [decisiones](pulido-concurso-decisiones.md) describen los criterios. Lune ejecuta el código compilado con servicios simulados. Las pruebas de Blender leen los archivos editables.

## Capítulo 1

- [x] Reanudar el recorrido si tarda en volver el avatar.
  - `RoadServer` y `Traveler` conservan la señal del cliente al cambiar de personaje y descartan las operaciones de una visita anterior.
  - `tests/chapter/road-start.test.luau` cubre la señal anticipada, dos fallos de carga seguidos en la escalera y una reconexión con un reintento pendiente. Los dos primeros casos fallaban en la versión anterior. Pasaron también el recorrido de cuatro personas de `road.test.luau`, tipos, compilación y ciclos.
- [x] Revisar el recorrido en Blender 4.3.2.
  - `blender-capitulo.py -- --pasos` comprobó ambos tramos, las cámaras, el paso de la valla y el camino al mirador.
  - `export-awakening.py`, `export-ascent.py` y `export-vigilia.py` con `-- --check` coincidieron con las pistas del juego. Se conservaron las fuentes.

## Colección y récords

- [x] Usar semanas completas y mantener las tablas de cada modo separadas.
  - `Daily`, `Collection`, `HardTables` y `Records` fijan la fecha del amanecer, descartan el puntaje semanal vencido y permiten volver a consultar tras un fallo de red.
  - `calendar.test.luau` falló antes del arreglo y ahora cubre cambios de año, febrero bisiesto y una escritura que cruza la medianoche. Pasaron `modes`, tipos, compilación y ciclos. Una comparación local adicional con el calendario ISO coincidió en los 47 847 días de 1970 a 2100.
- [x] Mantener las preferencias al quitar un cosmético y al reconectar.
  - `Collection` valida las ranuras de `Catalog`, descarta cambios repetidos y guarda solo las preferencias editadas. Un cambio durante un guardado queda en la cola del mismo perfil.
  - `collection.test.luau` cubre lecturas y escrituras fallidas, confirmación perdida, cambios paralelos, salida y cierre. Pasaron además calendario, billete, tipos, compilación y ciclos.

## Primera impresión

- [x] Adaptar la portada de ambos lugares a la pantalla.
  - `Loading` compone el amanecer, la nube, el título y los puntos con formas locales. Mantiene el nombre que espera el capítulo y omite el rebote y el balanceo en movimiento reducido o VR.
  - `loading.test.luau` ejecutó el script compilado sin ReplicatedStorage, en seis tamaños, con y sin personaje y con Sin Eco. Pasaron tipos, compilación, ciclos y billete. Se revisó también una representación aproximada de las formas y letras a partir del árbol creado en Lune.
- [x] Aclarar las acciones de la carretera y del mirador.
  - `ActionBar` y `Controls` separan los botones del subtítulo, usan el glifo del dispositivo y muestran el avance al cerrar los ojos o levantarse. «Más distancia» conserva R e Y tras pulsar «Correr».
  - `road-client` reprodujo el cambio accidental de tecla y pasó con el arreglo. Cubrió cinco tamaños, dos dedos a la vez, cancelación y progreso. Pasaron también `road`, `road-start`, tipos, compilación y ciclos.
- [x] Mantener el título y permitir un nuevo intento cuando falle un viaje.
  - `Credits` separa la tarjeta final de los avisos. `SoloTravel` coordina por jugador la ida desde el billete y el regreso del capítulo, ignora fallos de otros destinos y libera la reserva local al salir.
  - `road-client`, `road` y `trips` simularon créditos repetidos, pulsaciones dobles, un rechazo inmediato, un error posterior, falta de salida y un segundo intento. Pasaron compilación, tipos y ciclos.

## Menús y accesibilidad

- [x] Mantener el foco del mando en la ventana superior sin recorrer la interfaz en reposo.
  - `Modals` recuerda el botón de atrás por su nombre, evita filas ocultas y limpia la entrada al cerrar, cambiar de dispositivo o perder el foco. La cruceta distingue lectura y navegación sin ordenar todas las filas.
  - `modals.test.luau` contó 180 búsquedas de descendientes en 180 cuadros sin entrada antes y cero después. Pasaron las selecciones aplazadas en orden inverso, billete, álbum, cliente del capítulo, tipos, compilación y ciclos.
- [x] Conservar los márgenes de la ventana en móvil y consola.
  - `Scale` compensa la escala de los controles al medir el panel y cancela la animación si cambia la cámara. `Elements` respeta movimiento reducido y VR. `Fonts` limita la espera inicial de la precarga.
  - `interface.test.luau` cubre la doble reducción que se veía en 320 píxeles, nueve tamaños, un cambio de cámara, ambas preferencias y una precarga sin respuesta. Pasaron álbum, billete, mando, cliente del capítulo, tipos, compilación y ciclos.
- [x] Separar los controles de las ventanas pequeñas.
  - `Panel` distribuye las pestañas en una o dos filas, marca la activa con una línea y dibuja el aspa sobre una zona táctil mayor. `Elements` comparte el ancho de la fila con su botón. `MapCanvas` toma la posición del cuerpo de la ventana.
  - `interface.test.luau` cubre el alto de los controles, el cambio entre dispositivos y los márgenes de cada pestaña. Pasaron billete, álbum, mando, tipos, compilación y ciclos.

## La parada

- [x] Dejar la salida a la vista al recorrer las opciones.
  - `TicketFace` muestra las 06:59 del dormitorio, la ruta y un amanecer de tinta. `TicketUi` mantiene la confirmación y el récord fuera de la lista. Cambiar un modificador conserva la fila y el desplazamiento. `Modals` enlaza el último control con la salida.
  - `ticket.test.luau` reprodujo el problema y comprobó el pie fijo, la pulsación doble, el cambio de modo, los multiplicadores y la separación con mando. Pasaron también viajes, mando, ventanas, álbum, tipos, compilación y ciclos. Se revisaron representaciones en seis dimensiones con Lune.
- [x] Comprobar los dos lugares después del billete.
  - `npm run verify -- --timeout 180` pasó las 32 pruebas disponibles en este corte, la revisión de tipos y la construcción de ambos lugares temporales.
  - Se analizaron 77 scripts en el vestíbulo y 795 en el juego. No hubo errores de sintaxis ni incumplimientos en las 9 y 15 reglas de contrato.

## Interacción con el mundo

- [x] Soltar el gesto al salir de un objeto o de la ventana.
  - `PromptUi` conserva un globo por objeto y escucha el dedo que empezó la acción. El glifo sigue al último dispositivo, el control de consola se amplía una sola vez y los avisos respetan la preferencia de movimiento.
  - `prompts.test.luau` reprodujo la tecla fija en táctil y comprobó dos dedos, ratón fuera de la tarjeta, cancelación, pérdida de foco y 80 reaperturas sin acumular oyentes. Pasaron ventanas, mando, billete, tipos, compilación y ciclos.

## Supervivencia difícil

- [x] Guardar el recorrido que acompaña a un récord personal.
  - `Nights`, `RunRecords` y `HardRecords` pasan la marca anterior al fantasma en el amanecer. `Ghost` conserva la muestra cada dos segundos, archiva las noches completas y vacía la reproducción al volver de día. `Collection` descarta rutas inferiores y no reenvía todo el álbum por un cambio privado.
  - `ghost.test.luau` reprodujo el récord sin recorrido. Pasaron dueño, empate, salida antes del final, reintento, estado apagado y 80 noches con 8 000 muestras en los extremos del rango. También colección, calendario, destinos, viajes, tipos, compilación y ciclos.
- [x] Suavizar el desplazamiento de la silueta.
  - `GhostFx` interpola las mismas muestras y calcula la altura con el terreno que utiliza el mapa. La silueta no proyecta sombras ni toca objetos. Cuando llega otra noche o se apaga, se retira el movimiento anterior.
  - `ghost-client` simuló un tejado a 40 studs sobre el suelo que antes elevaba la silueta. Pasaron el desplazamiento en 60 cuadros, el giro, dos muestras idénticas, el reemplazo, el final de la noche y la desconexión. También fantasma del servidor, modos, tipos, compilación y ciclos.

## Herramientas y controles

- [x] Navegar y usar toda la barra en móvil y mando.
  - `ToolStrip` mantiene las ranuras dentro del área útil y desplaza la elegida hasta que se ve completa. `Hotbar` usa los nombres del catálogo para las herramientas difíciles, conserva solo el giro del modelo activo y cancela la repetición de RT al soltar o perder el foco. `ToolInput` desconecta la herramienta que salió.
  - `hotbar` reprodujo «Curar» en la bengala. Pasaron las tres y las ocho ranuras, seis tamaños, interacción bloqueada por menú, cambios de herramienta, dos secuencias de RT y 180 cuadros sin consultar de nuevo qué se lleva. Pasaron además globo, billete, fantasma local, ventanas, mando, tipos, compilación y ciclos.
- [x] Completar los controles táctiles de postura, luz y ladrido.
  - `TouchActions` comparte márgenes con la barra, alterna agacharse y correr, muestra el estado de luz y pide mantener el dedo medio segundo para apuntar al centro de la vista. El mando apunta al mismo sitio. La cámara respeta el movimiento reducido. Las ventanas, los cambios de dispositivo y la pérdida de foco interrumpen la acción.
  - `posture` reprodujo la carrera que continuaba al salir de la ventana. Pasaron los tres tipos de entrada, dos dedos, seis tamaños, interrupciones, apagón, día y modificadores. Pasaron barra, ventanas, billete, globo, tipos, compilación y ciclos.
- [x] Permitir la primera orden de Eco y retirar las que no pertenecen a la noche actual.
  - `Eco` publica si tiene cuerpo y puede acudir. El cliente retira la acción al perderlo. `EcoBark` valida punto, noche, personaje y compañero al aceptar y al completar la orden. El minuto de espera solo se cuenta desde una orden aceptada.
  - `bark` reprodujo el bloqueo al principio del servidor. Pasaron 8 s de señuelo, espera restante, primera orden, reinicio, salida, reemplazo del personaje, noche nueva, coordenadas inválidas, Eco perdido y modo normal. También controles, fantasmas, modos, tipos, compilación y ciclos.
- [x] Respetar un señuelo activo por jugador y limpiar los lanzamientos pendientes.
  - `Lures` retira tanto el registro como la radio, la luz o la repulsión al expirar, reemplazar, salir o reintentar. `Throwing` comprueba qué se lleva, el alcance de recogida, la dirección y la vida del jugador antes de gastar. Calcula la parábola desde el origen.
  - `lures` reprodujo la radio que seguía sonando. Pasaron la duración de 15 s, dos dueños, la bengala, impactos, trayectorias a 10 y 60 cuadros por segundo, reinicio en vuelo, equipamiento, distancia y recogida doble. También Eco, postura, barra, tipos, compilación y ciclos.

## Pantalla final de supervivencia

- [x] Reconocer las marcas que se guardan antes de llegar al resumen.
  - `RunRecords` recuerda la mejora lograda por cada jugador durante esta partida. `Endings` distingue entre la nueva marca y un empate en el reintento, sin cambiar el cómputo de noches ni duplicar los envíos a las tablas.
  - `records` reprodujo la marca olvidada en la pantalla final. Pasaron tres perfiles, empates, varios amaneceres, reintentos, salida y ambos modos. Pasaron también fantasmas, colección, calendario, tipos, compilación y ciclos.

## Interfaz del campo

- [x] Separar reloj, condiciones, lámpara, mochila, vida, minimapa y controles.
  - `SurvivalLayout` reparte las capas según el área útil. En vertical deja el reloj arriba y en una pantalla baja coloca el mapa junto al libro y el fantasma. Se mantiene una sola escala por botón, el estado de la silueta tiene una indicación visual y el corazón respeta el movimiento reducido.
  - `hud` mide los controles compilados en 104 combinaciones de pantalla, modo y entrada. Una comprobación local adicional en Lune de 4 384 tamaños táctiles pasó de 135 solapamientos a cero entre los elementos medidos. Se revisaron composiciones simuladas. Pasaron barra, postura, fantasma, ventanas, interfaz, tipos, compilación y ciclos. Antes del cambio, `verify` completó 40 pruebas y 24 reglas en `7fde339`.
- [x] Separar avisos, detector y acciones de la barra.
  - `Footer` reserva el espacio de las filas activas y las pistas de teclado y mando. `StatsCard` escucha la mochila y sus contadores, el detector responde a sus lecturas y los avisos respetan el movimiento reducido y el espacio disponible.
  - `hud` comprobó una sola lectura del objeto cargado al cambiar 90 veces el saldo, 56 avisos con y sin movimiento, sustitución de la fila de Sol y lecturas fuera de rango. `posture` comprobó el detector sobre las acciones. Pasaron también barra, ventanas, interfaz, fantasma local, tipos, compilación y ciclos.
- [x] Abrir el mapa a todo el ancho útil en vertical.
  - `MapCanvas` reserva un cuadrado y empieza a pintar las 1 024 celdas al abrirlo por primera vez. La lista desplazable de equipo y símbolos queda debajo o al lado, conserva sus filas y se mueve con el stick derecho. El izquierdo apunta y A marca. Se suspenden la mira y el minimapa bajo otras ventanas.
  - `map` detectó las celdas creadas al entrar. Pasaron once tamaños, reapertura, treinta lecturas de equipo, giro, coordenadas táctiles, eliminación de la marca propia, marca de otro jugador, los dos sticks y pérdida de foco. Pasaron también las ventanas, el estado, el billete, la interfaz, los tipos, la compilación y los ciclos.

## Colección compartida

- [x] Abrir el álbum con los datos correctos y explicar los fallos de guardado.
  - `CollectionUi` monta las filas al abrir, deja crecer las pistas y cuenta solo entradas del catálogo. Separa los récords normal y difícil. El servidor indica si la colección es temporal o si quedaron cambios pendientes tras tres escrituras fallidas. La advertencia se retira cuando vuelve a escribir.
  - `collection-ui` detectó la construcción de 27 filas ocultas. Pasaron carga pendiente, fragmentos ocultos, datos de otra versión, ambos récords, guardado temporal, recuperación y foco de cosméticos. También servidor de colección, billete, estado, ventanas, fantasmas, tipos, compilación y ciclos. La simulación de filas reproduce la retirada de controles que realiza Roblox.

## Capítulo 1 · El otro lado

- [x] Asentar las suelas en ambas pendientes y reutilizar las pisadas al caminar.
  - `Countryside` consulta las franjas próximas, calcula el apoyo de cada pieza la primera vez y conserva la geometría al retroceder. `OtherSide` retira también las copias fuera de escena.
  - `road-trail` recorrió las 521 marcas en ambos sentidos, verificó sus 6 252 esquinas y utilizó 108 modelos en total. Pasaron también `road-art`, `road-client`, tipos, compilación y ciclos.

## Capítulo 1 · Arranque

- [x] Abrir las páginas de mallas e imágenes al necesitar cada recurso.
  - `Resources` resuelve las referencias locales de cada índice cuando se lee el bloque comprimido. Conserva la marcha de Vigilia con y sin permiso para crear mallas. Los cuatro exportadores generan el mismo formato.
  - `road-pages` pasó de 304 páginas gráficas cargadas al importar `RoadClient` a cero. Verificó las 308 del catálogo, incluidos los materiales opcionales. Pasaron también el reflejo aislado, `road-art`, `road-client`, `road-vigilia`, tipos, compilación, ciclos y la comprobación de Blender de El otro lado. La de Vigilia necesitó la corrección del exportador documentada más abajo.

## Capítulo 1 · Planos del mirador

- [x] Seguir la primera mano derecha hasta el apoyo y volver al borde con el avatar a la vista.
  - `LastLook` y `Lens` encuadran la calle con la trayectoria de la mano y separan el borde de la marcha de Vigilia. La vista reducida mantiene fijos los cuatro encuadres medidos.
  - `road-vigilia` proyectó 8 344 encuadres con cuatro posiciones, siete proporciones y dos ajustes de movimiento. Pasaron también `road-client`, `road-driver`, tipos, compilación y ciclos. En Blender se compararon seis vistas de la mano con los triángulos y las poses del juego.
- [x] Conservar el plano de calle en la ciudad de piezas nativas.
  - La calzada deja libres los dedos. Solo 26 casas próximas reciben cuatro aguas, puertas y ventanas. La construcción cede el hilo por tiempo.
  - Compilación, imports, cliente y `road-basin` correctos. 156 rayos llegan a la mano en 26 instantes con y sin movimiento reducido.
- [x] Mantener la malla animada cuando falla la imagen.
  - `Vigilia` reutiliza colores de la textura embebida en los vértices y libera la imagen parcial. Si no hay malla se mantiene la figura de piezas.
  - `road-vigilia` cubre reserva y escritura fallidas, 205 colores y los 19 584 triángulos con sus pesos. Pasaron `road-art`, tipos, compilación e imports.
- [x] Evitar que una conversión lenta cambie la ciudad a mitad del final.
  - La primera ciudad completa se conserva hasta salir. El salto directo al borde lleva talud y horizonte mientras se termina la carga.
  - `road-basin` controla la cola, suelta primero la alternativa, sale y vuelve al mismo punto con trabajos pendientes. Pasaron cliente, tipos, compilación e imports.
- [x] Retirar el paisaje al terminar el fundido y mantener el viaje de vuelta.
  - El último estado permite abrir los créditos aunque se haya perdido el efecto o falte el avatar. Tras el negro se desconectan las poses y se liberan las mallas, las imágenes y los modelos locales.
  - Pasaron cliente, ambiente, arte, tipos, compilación e imports. Las pruebas vuelven a solicitar los créditos sin duplicarlos, envían el regreso sin personaje y reintentan tras el fallo.

## Capítulo 1 · Lectura del recorrido

- [x] Dar tiempo para parar junto al segundo tramo y conservar la mirada en VR.
  - El aviso de los remaches llega antes de la zona de cierre. El teléfono, el crujido, el desvío del carro y el regreso a la banca también se pueden seguir por texto.
  - Pasaron `road`, `road-client`, `road-audio`, compilación e imports. Dos vueltas, anticipo del aviso, alcance, resolución compartida, mirada normal, movimiento reducido y VR cubiertos.
- [x] Mantener legibles los subtítulos sobre las nubes y el asfalto.
  - El soporte mide la frase ya compuesta. Se retira al terminar el aviso y durante los créditos, y se vuelve a medir al cambiar de orientación.
  - Pasaron `road-client`, `road-driver`, `road-walk`, tipos, compilación e imports. Se simularon medidas de una línea, dos líneas y un fotograma sin medidas en Lune.
- [x] Mantener el gesto de una sombra al moverse y respetar chat y menú.
  - El botón conserva su posición e indica la pérdida de alcance. Un cierre empezado antes de llegar deja de aparentar progreso. La banca recibe una orden por impulso del stick.
  - Pasaron servidor, cliente, tipos, compilación e imports. Se probaron dos mandos, chat, menú, impulsos consumidos, salida y regreso a la sombra y parpadeo libre.
- [x] Encajar el reloj, el llavero y los contactos del sedán en móvil.
  - Al entrar la mano el campo de visión deja margen debajo de la pantalla. El plano fijo conserva el disco y la segunda vuelta de la llave deja las dos manos a la vista.
  - `road-opening` verificó 29 246 puntos en siete proporciones con y sin movimiento reducido. Pasaron también `road-driver`, `road-client`, compilación e imports.
- [x] Registrar el paso entre las tablas cuando se pierde una muestra del recorrido.
  - El servidor comprueba la intersección con la abertura real. Descarta saltos largos, alturas inválidas y tramos de otra vida del personaje.
  - Pasaron `road`, `road-start`, `road-trail`, compilación e imports. Se comprueban el paso normal, el diagonal, la valla intacta, la caída posterior y el intento de ir directo al mirador.

## Capítulo 1 · Ensayo en Studio

- [x] Poder arrancar en diez escenas sin saltarse las condiciones del recorrido posterior.
  - `tools/probar-final.luau` admite seis entradas nuevas. El servidor reproduce puertas, desvío, entrega y vanos anteriores. El inicio normal vuelve a documentar el despertar automático.
  - `road-start` comprueba diez accesos, un nombre desconocido y una copia publicada simulada. Incluye el alcance de la puerta y la banca, el timbre, la pluma, los apoyos y la salida de la carrera. Pasaron compilación, imports y servidor.

## Capítulo 1 · El corte en plena carrera

- [x] Empezar a contar al llegar al tramo de asfalto si el jugador ya venía con los ojos cerrados.
  - `Controls` inicia la cuenta en el servidor y pone el indicador a cero al entrar en la zona. El tiempo anterior y los parpadeos interrumpidos quedan fuera.
  - La prueba de cliente reprodujo el fallo de la pulsación anticipada. Pasaron la cancelación con F, el gesto completo con LT y «Un toque», además de la carrera de servidor, la cámara en marcha, la compilación y los imports.

## Capítulo 1 · Exportación de Vigilia

- [x] Conservar el índice de los datos gráficos al calcular los pesos de los huesos.
  - El primer registro conjunto mezclaba el error de Vigilia con la salida correcta de la pradera. Al comprobar cada proceso por separado se vio que los pesos del último vértice reemplazaban las referencias del índice.
  - Con las listas separadas, `export-vigilia.py -- --check` coincide con el juego en Blender 4.3.2. Pasaron las 308 páginas de recursos, la prueba de Vigilia con 8 344 encuadres, compilación y ciclos. No se regeneraron los modelos del juego.
- [x] Comprobar el recorrido y las ocho exportaciones con un solo comando.
  - `npm run check:chapter-art` comprueba cada proceso antes de continuar. La carretera, el sedán, la parada y la persecución admiten `-- --check`. Los letreros pasan por el formateador del proyecto para respetar los espacios de los textos.
  - Pasó el recorrido con 17 nubes, 41 cámaras, 521 pisadas y 12 770 viviendas. Coincidieron las ocho exportaciones. También pasaron tipos, compilación, ciclos, `road-opening`, `road-driver` y Biome para el comando.

## Capítulo 1 · La cabina y la entrega

- [x] Dar la pista del área de descanso según lo que falta por hacer.
  - Al reunirse en el descanso se recibe la llamada. Tras contestar, el recordatorio de dos minutos lleva a la mesa 3. Con el barco recuperado indica el destino de la entrega. Los subtítulos se retiran al completar el paso.
  - `road.test` reprodujo el silencio al reunirse y comprueba la llamada individual, el recordatorio único y el regreso con el barco. Pasaron también cliente, sonido, los inicios de Studio, tipos, compilación y ciclos.

## Capítulo 1 · Manos en la escalera

- [x] Indicar la mano siguiente, el número de apoyos y los segundos restantes durante la rotura.
  - Mientras ceden los peldaños se anticipa la regla. La pista nombra la mano correcta al activarse los botones y avanza al confirmar el servidor. Desaparece al soltar el apoyo.
  - `road-client` comprueba la espera, las dos manos, el tiempo y la caída. Pasaron también servidor, poses de avatar, audio, tipos, compilación y ciclos.

## Capítulo 1 · Demostración

- [x] Separar las indicaciones de primera partida y las soluciones del recorrido.
  - La [guía de ensayo](ensayo-capitulo-1.md) reúne controles, diez puntos de partida y una ruta breve. Se distingue de la guía del álbum. El selector conserva el inicio anterior al recibir un nombre incorrecto.
  - `road-start` ejecutó los diez accesos, el rechazo de un nombre, un atributo antiguo, la retirada con `nil` y el inicio publicado simulado. Pasaron cliente, compilación y ciclos. Se cotejaron las diez entradas de la guía con las del servidor y se comprobaron los cinco archivos enlazados.
- [x] Crear un ZIP para Studio y comprobarlo después de extraerlo.
  - `npm run package:chapter` compila, revisa los imports y empaqueta el juego, la guía ilustrada, el selector y las sumas SHA-256. La guía toma las pistas y los puntos de arranque del documento de ensayo.
  - Las tres sumas coinciden. En Chromium sin interfaz se comprobó el HTML extraído a 320, 375, 568, 751, 960 y 1440 píxeles. Los once comandos coinciden con el selector. Se simularon permiso y rechazo del portapapeles y se detectaron dos discrepancias inducidas entre el script y la guía.

## Capítulo 1 · Encuadre del agarre

- [x] Comprobar las dos palmas durante las ocho decisiones de la subida.
  - `road-driver` proyecta el centro de cada palma en el encuadre del cliente, entre la pérdida de pie y el impulso. La mirada inicial hacia la rotura y la de recuperación del pie quedan fuera de esta medición.
  - Las 10 080 proyecciones quedaron dentro del margen en siete proporciones de 2:5 a 21:9 y con movimiento reducido activado y desactivado. También pasaron cliente, servidor, compilación e imports.

## Capítulo 1 · Comprobación de la entrega

- [x] Verificar el juego completo y el contenido del ZIP de Studio.
  - `npm run verify -- --timeout 180` pasó en `0546fb4` con 47 pruebas, 831 archivos tipados y 813 módulos sin ciclos. La inspección de 77 scripts del vestíbulo y 799 del juego terminó sin errores de sintaxis. Las 24 reglas de ambos lugares se cumplieron.
  - El código del juego se mantuvo idéntico al empaquetar. Se volvieron a ejecutar las 12 pruebas de `chapter/road` con el archivo extraído y la prueba de agarre de `b3a2ca7`. La prueba de audio usa además la copia compilada del vestíbulo. Las tres sumas SHA-256 del ZIP coincidieron al terminar.
  - La guía se probó con teclado, giro de pantalla y el portapapeles bloqueado. El cambio de escena y la lectura de pistas funcionaron sin solicitudes de red en Chromium. El navegador de pruebas recibió el contenido del HTML extraído en memoria.
  - Las 52 fuentes de mapas y animaciones examinadas coinciden con sus referencias Git LFS. Los seis encuadres de control del mirador se renderizaron en Blender Cycles con luz de prueba, sin el avatar, la interfaz ni el cielo de Roblox.
  - Lune usa servicios simulados. Sigue pendiente la revisión en Roblox Studio con avatares y dispositivos reales, la medición de rendimiento y el traslado en una experiencia publicada.

## Pendiente en Roblox

- [ ] Con `tools/probar-final.luau` en `rotura`, probar una reaparición en el primer descanso y pulsar **Continuar**. Revisar el control y las manos con R6 y R15.
- [ ] Consultar los dos diarios y la tabla semanal con cuentas de prueba. Verificar que el récord normal queda intacto después de una noche difícil.
- [ ] En un entorno de prueba, equipar y quitar un cosmético. Cambiar de lugar y comprobar que sigue desbloqueado y se quedó sin poner.
- [ ] Girar el dispositivo durante la carga. Verificar la nitidez del texto y el paso a la habitación con gráficos bajos, movimiento reducido y VR.
- [ ] En el sedán y la carrera, mantener un dedo en el control de dirección y el otro en el parpadeo. Probar también mando de PlayStation y Xbox. Comprobar el contraste en la rotura de la escalera.
- [ ] En una copia publicada de prueba, viajar de la parada al capítulo y volver desde el mirador. Studio no realiza el traslado real.
- [ ] En difícil, terminar una noche, superar el récord y elegir **Otra vez**. Buscar la silueta en la noche correspondiente y comprobar que desaparece al amanecer sin cambiar la preferencia.
- [ ] En un móvil físico, alternar las ocho herramientas en difícil. Comprobar el desplazamiento con el pulgar, la dirección de la bengala y el espacio para saltar.
- [ ] Probar en teléfono el recorrido al correr y agacharse, el indicador de pulsación de **Ladrar** y el apuntado con mando en la misma noche.
- [ ] Con la franja de sistema visible y en horizontal, mirar la lámpara, el minimapa, el estado del fantasma y la posición de **Cavar**. Comprobar los glifos de consola y la mochila con varias cosas encima.
- [ ] Abrir el mapa en vertical y colocar una marca cerca de A1. Girar, comprobar la casilla y desplazar la lista con el stick derecho, incluida la consola con el cursor virtual activado.
- [ ] En un lugar de prueba con acceso a datos desactivado, abrir la colección, leer el aviso de perfil temporal y revisar en móvil los textos de los fragmentos ya obtenidos.
- [ ] Seguir las pisadas hasta la salida de la valla y volver sobre ellas con gráficos bajos. Comparar el apoyo sobre la hierba nativa y sobre el relieve de Blender.
- [ ] Comparar en el perfilador de Studio la llegada al despertador y la primera aparición de la ciudad, con y sin permiso para usar mallas e imágenes editables.
- [ ] Probar `mirador` en vertical con el avatar más alto disponible. En el segundo diez se deben distinguir los dedos, las fachadas y el apoyo. El plano de regreso debe incluir al personaje desde el corte.

## Cómo retomar

1. Instala las dependencias con `npm ci`. Para revisar únicamente el recorrido actual, ejecuta `lunarc test --filter chapter/road --timeout 180`.
2. Para contrastar los mapas y las pistas de animación, [recupera las fuentes con Git LFS](../mapas/capitulo-1/README.md#comprobar-el-recorrido-y-las-animaciones) y ejecuta `npm run check:chapter-art`.
3. Para revisar los dos lugares, ejecuta `npm run verify -- --timeout 180`.
4. Prepara la copia de Studio con `npm run package:chapter`, extrae `dist/Capitulo-1-Studio.zip` y abre `Guia.html`. La [guía de ensayo](ensayo-capitulo-1.md) también está disponible en GitHub.
