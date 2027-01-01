# Cinco minutos más · Decisiones de implementación

## Qué se juega

El destino `dream` abre el sueño del padre en 1999. El recorrido empieza en la cama y reúne dos mapas en la misma partida. Al subir por el muro, *Cinco minutos más* da paso a *El otro lado*. El nuevo final es el mirador de la ciudad hundida. Los archivos originales de Blender siguen intactos.

La cámara es personal y sigue la mirada del jugador durante la marcha. Al coronar el muro y en el mirador se aleja para mostrar el avatar. El vestíbulo y el juego cargan la apariencia de Roblox de cada usuario. Las rutinas para colorear miniaturas de Vigilia siguen aisladas del arranque. La [parada 07](lobby-individual-decisiones.md) conserva las opciones de supervivencia y solo inicia partidas individuales. La prueba interna con cuatro jugadores simulados sigue cubriendo la cooperación.

## Primera persona y fotografía

[FirstPerson](../src/game/client/road/FirstPerson.ts) mantiene la cámara ligada al avatar local. Al reaparecer recupera la primera persona y la altura propia del personaje. [Lens](../src/game/client/road/Lens.ts) coordina la toma de Despertar y la mirada desde el asiento y la vista del prado. La marcha conserva el campo de visión. El cabeceo y la inclinación se aplican a la cámara y a su foco después del control de Roblox. Antes de leer el siguiente movimiento se recupera la mirada original. El ajuste de movimiento reducido de Roblox y la realidad virtual desactivan el balanceo sin silenciar las pisadas.

[BodyView](../src/game/client/road/BodyView.ts) muestra las extremidades y la ropa del avatar local al caminar. Oculta la cabeza y los adornos que cruzarían la mirada. Al mirar hacia los pies, los ojos se adelantan según el grosor del torso. Una esfera de 0,3 studs de radio limita el avance contra las paredes y el pecho se desvanece si falta espacio. En las tomas fijas se oculta el avatar completo para que solo se vea el brazo animado cuando corresponde.

[Walk](../src/game/client/road/Walk.ts) mide cuánto avanzó cada avatar sobre el suelo. Una vuelta del ciclo cubre dos apoyos. La animación de piernas, rodillas y brazos de R15, la de caderas y hombros de R6, el sonido de la superficie y el desplazamiento local de los ojos siguen ese ciclo. Se descartan los saltos de posición entre puntos de control. El servidor mantiene la marcha a 10 studs por segundo. Durante la persecución permite correr a 26. Solo el destino del capítulo instala esta marcha en `PlayerAnimation`.

### Parpadeo voluntario

[Eyelids](../src/game/client/road/Eyelids.ts) toma la apertura y el desenfoque del último parpadeo de `Despertar.blend` (fotogramas 448 a 483). Un toque de F, LT o **Parpadear** recorre el cierre completo aunque se suelte entre dos cuadros. Mantener la pulsación prolonga el fotograma 453. Al soltar, primero se abren los ojos y después se recupera el enfoque. Con movimiento reducido o realidad virtual se conserva el gesto sin desenfoque.

El gesto se puede hacer durante todo el recorrido jugable, incluso al correr y al subir. En la parada, el aviso de embarque y el impacto controlan los párpados. En el inicio manda la toma de Blender. Durante los acertijos se conserva el requisito de 1,2 segundos antes de soltar y la alternativa **Un toque**. El servidor sigue comprobando el tiempo y la posición. Perder el foco cancela un parpadeo voluntario. Durante el embarque y el atropello mantiene los ojos cerrados.

[Film](../src/game/client/road/Film.ts) comparte los efectos de imagen entre los nueve escenarios y cambia sus valores al cruzar de tramo. La mañana gana calidez en el descanso y se enfría en el puente y la carrera. El filtro respeta el primer plano, conserva el contraste de la sombra del prado y deja la casa rosa enfocada desde la curva. La viñeta queda debajo de los controles táctiles y los subtítulos. El grano es una muestra monocroma de 160 × 160 generada una vez por cliente. Si Roblox deniega las imágenes editables, este efecto se omite.

[Sunlight](../src/game/shared/appearances/road/Sunlight.ts) sitúa la luz sobre el escenario. Se conserva la quietud de una foto de 1999 en tres momentos del recorrido.

| Momento | Punto de atención | Detalle de profundidad |
| --- | --- | --- |
| Antes de volver a dormir | El reloj y la luz cálida de la lámpara | Las cortinas permanecen cerradas durante la toma. |
| Despertar en la calzada | La silueta roja y la doble línea amarilla | El asfalto recibe luz rasante y el vapor se reparte entre los dos arcenes. |
| Último peldaño | La casa rosa contra el cielo | Las dos vallas blancas bajan la vaguada y vuelven a subir hasta la casa. |

Solo se mantiene el grupo local del tramo correspondiente. Los efectos se retiran al salir y quedan fuera de colisiones y consultas. La cantidad de grano, el brillo y la extensión de las sombras quedan **a confirmar en móvil**.

**A confirmar en dispositivos reales.** La cadencia de 2,2 y 3,8 apoyos por segundo, la amplitud vertical base de 0,047 y 0,089 studs, el margen de 50 ms entre muestras, la flexión de las articulaciones y la respuesta al soltar el mando son ajustes de animación. Los tonos de cada tramo, la transición de 1,85 segundos, la intensidad de los brillos, la suavidad del fondo y la opacidad de los bordes son decisiones de fotografía. Conviene revisar estos valores con pantallas de distintos tamaños y niveles de calidad gráfica.

### Muestras de movimiento y distancia de la niebla

Cuando la posición del avatar llega con menos frecuencia que el dibujo en pantalla, [Walk](../src/game/client/road/Walk.ts) reparte entre cuadros el desplazamiento de los ojos que ya recorrió el cuerpo. El sonido y las articulaciones usan la distancia real. Se conserva la altura de cámara del avatar.

| Situación | Respuesta de la cámara | Comprobación |
| --- | --- | --- |
| Caminar o correr | El siguiente apoyo no se anticipa. | A 30 muestras y 120 cuadros por segundo se conservan los 22 o 38 apoyos en diez segundos. |
| Parar ante una pared | El balanceo vuelve al centro. | Sin desplazamiento no se generan pasos. |
| Caer, reaparecer o cambiar a un plano fijo | Desaparece el desplazamiento local de los ojos. | El avatar previo recupera su altura de cámara. |

[Mist](../src/game/client/road/Mist.ts) calcula el alcance desde la posición en la ruta y la altura, también al retroceder. La pared lejana puede recortar el cielo aunque quede detrás de la niebla. El cliente oculta el jardín hasta el centro del primer banco y deja visibles la calzada y los vanos. La precarga del relieve y las colisiones son independientes. La toma 34 deja libre la línea de visión hasta el porche.

**A confirmar en Studio.** Las distancias inicial y final en studs son 40 y 185 en el cuarto, 138 y 505 en la carretera, 34 y 310 en el puente y 54 y 360 al empezar la carrera. El fondo se acerca a 205 antes de la primera nube. Durante la salida se abre a 64 y 1100. En El otro lado la bruma se abre a 530 y 1610 al coronar el muro. En la última cuesta el límite se acerca a 1080 para perder las últimas casas en la distancia. La vista del prado conserva 620 y 745. Los dos bancos más cerrados llegan a 0 y 24. Son ajustes visuales, incluidos los intervalos de transición de `Mist.ts`.

### Carrera y censura

El botón **Correr** se ofrece desde el aviso y se puede pulsar una vez por intento, incluso después de arrancar. Se acepta E o Mayús izquierda, X en mando y un toque en pantalla. Hay que dirigir al personaje. La captura y la llegada devuelven el control a la marcha. Tras dos fallos sigue disponible **Más distancia**.

El corredor avanza a 26 studs por segundo. En una trayectoria directa, los 600 studs se recorren en unos 23 segundos, más el tiempo para levantarse. La ventaja inicial es de 61 studs. La ayuda añade 45. Los [ajustes de la carrera](#la-carretera-durante-la-persecución) tienen en cuenta la caída. La cámara v2 combina el impulso de los brazos con una inclinación lateral limitada a 4 grados. El giro de los hombros sigue al cambio de dirección.

[Redaction](../src/game/shared/appearances/road/Redaction.ts) proyecta la posición del perseguidor sobre la imagen. La interferencia se concentra sobre el rostro en trece bandas y una copia desfasada a diez cuadros por segundo. [Shadow](../src/game/shared/appearances/road/Shadow.ts) usa las mismas curvas de Blender para el cuerpo y la sombra. Sobre la calzada, las pinceladas de humo siguen las curvas de la ruta y se estiran a distinto ritmo con la cercanía de la criatura. El movimiento reducido y la realidad virtual suprimen los cortes laterales y estabilizan las bandas. Las pisadas de la criatura se acercan según la distancia que calcula el servidor.

Al oír el aviso, la mirada gira sobre el hombro derecho, vacila y alcanza a ver la criatura. El cuerpo sigue a la cabeza. Al volver al frente baja la mirada, el horizonte se inclina y hay dos correcciones pequeñas. Se conserva el movimiento de la cámara de Blender en los tres ejes. En el reintento se acorta el vistazo y se mantiene la duración del regreso. Con movimiento reducido o realidad virtual se omite el giro.

**A confirmar en Studio.** Comprobar los márgenes del plano de 150 studs, el repintado a 24 Hz y la lectura de los dedos en móvil. En el primer intento transcurren 140 ms entre el golpe y el inicio del giro. El texto aparece a los 420 ms. El encuadre se cierra hasta 12° al reconocer la silueta y vuelve a la óptica inicial. La mirada queda libre 220 ms antes de correr y 100 ms antes en el reintento. El aviso dura 3 s o 1,5 s respectivamente. Si la red deja menos de 450 ms para mirar hacia atrás antes del regreso, se omite el giro.

### Altura y desvío

[CloudField](../src/game/shared/appearances/road/CloudField.ts) usa las 180 posiciones de las colecciones 09e, 09f, 09g, 09h y 09j del mapa. [El exportador](../tools/bake-clouds.py) ilumina doce siluetas a partir de los VDB. Los bancos cercanos y el desvío comparten una sola imagen de 1024 × 1024. Si no se puede crear, el vapor conserva sus posiciones y su movimiento con la textura de humo de Roblox. El fondo tiene su propia alternativa en Terrain.

Las superficies inferiores se inclinan desde el arcén. Las crestas a los lados de la curva y el espejo se separan en profundidad. Las hebras que rozan la calzada se desvanecen al acercarse a los ojos. Hay siete pasos de vapor alto. Frente al prado, doce crestas y hebras forman dos bancos separados en profundidad y dejan libre la escalera. La proyección fija conserva el mar inferior. El viento cambia la posición, la inclinación y la densidad de las nubes y mueve las sombras sobre la hierba. El cliente retira los objetos distantes y reutiliza los mismos al volver. **A confirmar en móvil** quedan la amplitud del viento, la densidad y el coste de las transparencias.

Los arcenes conservan el relieve FBX y reciben el material Grass en las copias de juego para quitar el brillo y la sombra horneada. Las matas varían con su posición en el mapa. La calzada, la rampa, el estacionamiento, el paso de la pluma y los dos vanos usan Asphalt en los apoyos que ya recorre el avatar. El tono común es RGB (30, 27, 34). Las copias del FBX conservan las franjas y el relieve. Se omiten los cuatro paños de asfalto importado que superponían un acabado distinto. La biblioteca original queda intacta.

**Entrada en la nube.** En la recta, el vapor cruza primero la pintura y después oculta el horizonte. En los últimos 44 studs (unos 4,4 segundos a pie), el alcance de la vista baja de 505 a 5 studs. Si alguien se detiene, el viento continúa sin cerrar más la vista. Retroceder la despeja. Al abrir la salida, la izquierda conserva su visibilidad. Con movimiento reducido o en realidad virtual se detiene el desplazamiento del vapor superpuesto a la cámara. El servidor conserva los 0,48 segundos de transición. **A confirmar en móvil** quedan el contraste y el coste de las transparencias.

**Lectura del cruce.** Antes del atropello, la doble línea se pierde en la nube que devuelve a la banca. Cuando el pasajero recupera el equilibrio, el rayado y los reflectores separan la línea amarilla de la izquierda. Al pasar el guardarraíl se descubre la cabina y después las mesas. El ángulo del separador coincide con el corte del servidor. Las medidas de ambientación quedan **a confirmar** con más jugadores.

```text
                                        estación y mesa 3
                                      / X −40, avance 785
banca → atropello → salida amarilla izquierda
                   ╲  guardarraíl en X −27, avance 747,2
                    ╲ doble línea → nube → regreso a la banca
```

**A confirmar con más ángulos de cámara.** El solape longitudinal es de 2,56 studs en la carretera y 0,62 en el puente. En los extremos de los vanos se mantienen 0,10 studs para conservar el corte original. Los valores cubren las bisectrices de las curvas del trazado actual.

El croquis usa studs de avance sobre −Z. Los 747,2 studs corresponden a 794 medidos sobre la curva. Antes era fácil seguir la doble línea hasta lo que parecía el estacionamiento, o cruzarla tarde sin distinguir dónde empezaba el retorno.

## Despertar en primera persona

[Despertar.blend](../mapas/capitulo-1/00-despertar/Despertar.blend) contiene los marcadores de la cámara Mirada a 30 Hz. El reloj de cada jugador empieza con la primera señal de carga. El servidor controla el silencio de la alarma, el cambio de escenario y la devolución de la marcha.

| Segundos | Acción |
| --- | --- |
| 0 a 4 | Se abren los párpados y aparece el ventilador. |
| 4 a 7,2 | Suena la alarma. La mirada tarda en dejar el ventilador, lee las 07:00 y baja a la tecla. El brazo entra después de leer la hora. |
| 7,2 a 9,2 | El clic coincide con el apoyo de la mano. Al retirarla, la mirada se detiene en el sol del llavero de la mesita. |
| 9,2 a 11,1 | Se cierran los ojos y el traslado a la carretera queda oculto. |
| 11,1 a 17 | Al ver el sedán, el personaje retrocede ligeramente, busca el cuarto a su izquierda y vuelve a mirar el coche. Se recuperan la altura y el campo de visión del avatar antes de caminar. |

El cliente calcula el inicio y el fin de la alarma con el mismo reloj que la mano. Así se evita que una confirmación tardía repita el sonido. **A confirmar en Studio.** El giro se retrasa hasta seis muestras de la guía, el brazo entra en la 182 y la tecla se hunde en la 216. El cambio de cámara sigue oculto tras los párpados.

[AvatarArm](../src/game/shared/appearances/road/AvatarArm.ts) copia el brazo derecho R6 o las tres piezas R15 sin uniones, física ni consultas. La tecla del FBX sobresale 0,08 studs para cubrir la fija durante los 0,064 studs de pulsación. [Awakening](../src/game/client/road/Awakening.ts) ajusta el apoyo de la mano y libera la copia al retirarse. Con movimiento reducido o en realidad virtual se usan encuadres estables sin destello ni desenfoque. **A confirmar en Studio** quedan el ajuste con avatares de distintas proporciones y la ropa clásica. La copia parcial excluye accesorios y prendas por capas.

Para comprobar la exportación ejecutar `blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/export-awakening.py -- --check`. Para regenerarla después de editar la guía de mano y cámara, omitir `-- --check`. Mantener sincronizados los marcadores y `ROAD`. En Blender 5 el exportador lee la curva de apertura migrada del compositor original.

## Cómo llega el modelo a Roblox

[El exportador](../tools/export-road.py) lee la escena de `Cinco_minutos_mas_V2.blend` a escala de 0,28 metros por stud. Toma las posiciones, rotaciones, tamaños, colores, puntos de control, calzada, frenadas y paso de mantenimiento. Para los objetos animados usa los fotogramas 1, 24 y 34. El eje Y de la planta se convierte en −Z en Roblox.

La base física está montada con piezas de Roblox. [Survey.ts](../src/game/shared/road/Survey.ts) y `LadderData.ts` contienen las posiciones, los materiales y la forma básica. `QuiltData.ts` conserva los cambios de hilo, la caída lateral y los pliegues principales del edredón. La colisión del colchón y del edredón es idéntica para todos.

### Mallas importadas y superficies interactivas

[ChapterFBX.rbxmx](../assets/ChapterFBX.rbxmx) contiene 13 modelos y 98 referencias a mallas de los FBX del capítulo con sus materiales. El archivo conserva los identificadores de Roblox y las transformaciones en studs. Para reproducirlo, la experiencia necesita acceso a esos recursos. [El proyecto de juego](../game.project.json) lo instala en `ServerStorage.ChapterFBX`. El contrato de Lunarc comprueba tres mallas representativas y excluye la biblioteca del vestíbulo.

[Imported](../src/game/shared/appearances/road/Imported.ts) monta las plantillas sobre el recorrido de `Survey.ts`. Conserva los apoyos físicos, las luces y los puntos de interacción. Al ventilador y al llavero se les da un padre propio para que sigan la animación y el parpadeo. La pintura importada queda sobre el pavimento nativo. Cada vano tiene su propia malla que se une al recuperar el paso. Si falta una plantilla completa, el conjunto afectado conserva la construcción de Roblox.

El FBX de las mesas incluye el barco. Por eso solo se usa el techo importado y se aplican las tablas de Lunarc a las mesas jugables. El barco aparece en la tercera mesa al resolver la pista. [Detail](../src/game/client/road/Detail.ts) evita que el relieve del cliente se superponga a las superficies que ya aporta el FBX. Quedan activos los detalles independientes, como los del prado, los peldaños y la casa.

**A confirmar en móvil.** Las sombras de contacto en los dos coches usan las posiciones de los cuatro neumáticos sobre un único plano sin colisión. El cristal del mosquitero atenúa el parpadeo de los hilos finos. El cielo usa un giro de 90 grados para que las nubes conserven su orientación en las esquinas. La iluminación realista y el ajuste de prioridad pertenecen al lugar. La calidad gráfica sigue siendo una elección del jugador.

### Qué se ve de cerca

El [exportador de detalle](../tools/export-relief.py) conserva caras, normales de esquina y colores del modelo. Separa los materiales para que cada superficie responda a la luz de Roblox. Las posiciones usan 16 bits por eje dentro de cada malla, con un máximo de 15 500 triángulos por pieza. Las coordenadas UV se proyectan en el espacio de la escena. Las dos muestras de asfalto de Blender quedan como referencia fuera de la selección de detalle, también cuando faltan plantillas. Cada sector libera su referencia al salir de la zona. En el arcén y en el jardín se reutilizan matas de avena y bromos. Los materiales de nodos, la iluminación y la densidad de la vegetación son aproximaciones en el motor de Roblox.

La vista desde el asiento mira hacia el carril y deja ver el cuerpo del avatar. El desplazamiento de la lente modifica la dirección de la mirada. El campo de visión vertical se ajusta al tamaño de pantalla y vuelve al valor del jugador al salir de cada toma. Los rótulos se proyectan a partir del texto, la orientación y la posición de los objetos de Blender. Los segmentos del reloj y las divisiones del tablero conservan su iluminación.

### Acabados de Lunarc

[Resources](../src/game/client/road/Resources.ts) y [Sculpt](../src/game/client/road/Sculpt.ts) convierten las imágenes estáticas y las mallas terminadas en contenido temporal de la partida. Cada panel del prado libera su malla editable tras crear la pieza fija. Si Roblox rechaza la conversión, el cliente conserva el objeto editable hasta descargar la zona. Los mapas de `SurfaceAppearance` permanecen editables mientras se usan. En el fresno, [Finish](../src/game/client/road/Finish.ts) aplica la sombra a `MeshPart.Color`. En Studio, teñir directamente el material oscurecía la veta hasta volverla negra.

[La preparación](../tools/prepare-finishes.py) evalúa en Blender los fotogramas 1, 5, 9, 10, 13, 15, 17 y 34. Copia los biseles y separa la niebla ligada a la cámara del material. Usa una semilla fija para el fresno. El barniz y el brillo de la tela pueden cambiar con la luz de Roblox. Se conservan 16 formas para 450 posiciones de los ocho escenarios. Ambos coches usan el mismo respaldo.

[El empaquetador](../tools/pack-finishes.py) comprueba la huella del GLB y extrae las esquinas con sus normales y UV. La geometría se centra en el sistema local de la pieza. [Finish](../src/game/client/road/Finish.ts) toma su tamaño y giro del lugar compilado. Solo oculta la pieza original para ese cliente después de colocar la copia, que no participa en colisiones, contacto ni consultas. Si falla `SurfaceAppearance`, conserva el color sobre la malla. Si no se puede cargar la malla o el color, queda visible la pieza de Roblox. Los cambios de dormitorio descartan los trabajos pendientes del anterior.

**A confirmar en móvil.** El color conserva 512 × 512 píxeles. Las normales y la rugosidad variable usan 256 × 256. Los valores uniformes usan un píxel. Los moldes se preparan a 75 studs y se liberan a 105. Las copias locales aparecen a menos de 36 y salen a 46. La madera toma la sombra del canal verde de la pieza de fresno con un mínimo de 0,45. Conviene revisar los cambios de detalle en la escalera a contraluz.

### El prado vertical

El [muestreo en Cycles](../tools/bake-wall.py) separa la iluminación de la toma 34 del detalle de las hojas. Conserva la proyección diagonal de la sombra en un campo de 1800 × 510 muestras. Las cuatro mallas de la pared suman 52 188 triángulos. Se han seleccionado las columnas y las filas del relieve original con más detalle en el centro. El color se interpola en cada triángulo y se atenúa la luz que la pasada de Cycles ya contiene en las hojas. La parte inferior del muro continúa bajo las nubes.

La textura de 1024 × 1024 cubre una muestra de 24 studs de lado. Solo aporta el detalle local, para que la sombra de la nube se aplique una vez. El extremo de una repetición se mezcla con el centro de la muestra y las coordenadas se ondulan de forma continua. En la última curva se comparte la misma imagen con los márgenes de la carretera, cambiando el plano de proyección. Una franja de 15 studs contiene las briznas de ambos lados de la escalera. El atributo `savia` de Blender da el color de cada raíz y cada punta. Hay hasta cinco copias junto a la cámara. El fresno de los peldaños y los listones recibe la misma sombra que la hierba.

Si la textura no cabe, se mantienen los colores por vértice con el material Grass. Si falla la malla, el cliente intenta proyectar sobre LeafyGrass una copia de la pasada ortográfica con la sombra de la nube. Cuando tampoco se pueden crear imágenes, usa sombras con texturas locales de Roblox y hasta tres franjas de hojas hechas con piezas. **A confirmar** en dispositivos con poca memoria, la copia ligera usa 900 × 255 píxeles, transparencia de 0,18 e influencia de luz de 0,26. El servidor conserva las colisiones de la pared y los descansos. Las dos placas de apoyo son invisibles para que se vean los listones y el paso de la escalera.

[Detail.ts](../src/game/client/road/Detail.ts) añade el detalle por proximidad. Las piezas originales siguen sosteniendo al personaje. Se ocultan localmente al completar el grupo de mallas y reaparecen cuando se libera su memoria. La habitación anticipa el primer tramo exterior. La banca está disponible al llegar. Los dos vanos esperan la recuperación que controla el servidor. La carga de una malla no concede acceso a un objeto ni añade suelo.

El cielo sale de seis tomas de 90° en el fotograma 5, cada una de 640 × 640. El sol y las nubes lejanas de las colecciones 09a a 09d forman parte del fondo. Los volúmenes próximos se excluyen de estas caras para evitar duplicarlos. El vapor cercano se desplaza y la niebla reacciona al ascenso. La [proyección de la cornisa](../tools/bake-horizon.py) usa la óptica del portal de la cámara 34. El cielo, el porche y los bancos de vapor están a distinta profundidad. Un segundo plano prolonga el vapor fuera de la vista vertical para pantallas anchas. Cerca de la escalera se desvanece el cielo proyectado. La casa completa está a 80 studs del borde. Con las imágenes deshabilitadas se usa una cámara secundaria sobre una copia de la casa, sin añadir colisiones al mundo. Las tres vistas del espejo son imágenes de 320 × 320 preparadas en el accidente. La última muestra la línea amarilla del paso de servicio. El paso existe incluso antes de recuperar el espejo.

Al pasar de la huida al prado, la raíz se detiene durante 4,2 segundos. La cámara se eleva desde el asfalto y termina en la toma 34, con apertura vertical de 95,28°. Al volver al avatar la niebla se queda atrás. En movimiento reducido se muestra directamente el encuadre final y en realidad virtual se mantiene la primera persona.

### El último esfuerzo

[Ascenso.blend](../mapas/capitulo-1/01-cinco-minutos-mas/Ascenso.blend) conserva las guías de la mirada, el cuerpo y las dos manos a 36 fps. El maniquí de Blender sirve para revisar el movimiento. En la partida, [Climb](../src/game/client/road/Climb.ts) y [DriverPose](../src/game/client/road/DriverPose.ts) aplican las poses al avatar R6 o R15 que ya lleva cada jugador. La cámara mira al frente incluso durante la pausa. En realidad virtual se oscurece la vista al intentar mirar atrás. Los ajustes de movimiento reducido conservan la animación del cuerpo con la cámara estable.

| Fotogramas | Qué se ve | Qué dirige el movimiento |
| --- | --- | --- |
| 1 a 25 | Dos apoyos separados por 1,2 studs | La altura recorrida. La pausa congela el ciclo. |
| 26 a 55 | El avatar mira abajo y pierde pie | Ceden los largueros y los 25 peldaños entre 180 y 210 studs. El corte afecta solo a quien lo vive. |
| 56 a 152 | El avatar se aferra, tiembla y levanta el cuerpo | Cada pulsación alternada válida adelanta la pose. La barra marca el tiempo que queda. |
| 153 a 201 | Vuelve a apoyar un pie | El servidor reanuda el ascenso y conserva el segundo descanso. |
| 202 a 382 | Apoya las manos en el borde, pasa la rodilla, respira y levanta la vista | La raíz sigue la pista de Blender hasta la explanada. El jugador recupera la cámara y la marcha al terminar. |

**Manos en primera persona.** `Scene` pasa la misma muestra de Blender a la cámara y a `FirstPerson`. `DriverHands` dibuja los brazos del avatar local y `BodyView` oculta los originales de cada lado que pudo copiar. Los peldaños siguen siendo la referencia del agarre, incluso al pausar. Al mirar hacia la rotura, las manos pueden quedar por encima de la vista. Si se cae el personaje o se usa realidad virtual, se ven las extremidades reales. Los demás jugadores conservan la pose del esqueleto.

**A confirmar en Studio.** El encuadre deja 0,78 studs más entre los ojos y los peldaños, con hasta 0,7 adicionales en vertical. Entre los fotogramas 202 y 222 la izquierda sale del peldaño inferior y los dos antebrazos salvan el último listón. Los ajustes locales de muñeca y codo en `Climb.ts` se probaron con proporciones R6 y R15. Conviene revisar los paquetes de avatar con manos grandes y ropa en capas. El respaldo oscuro del muro acaba 0,6 studs debajo de la cima para quedar dentro de las losas de 0,7 studs de la pradera.

**A confirmar con jugadores.** Se prueban 3,6 studs por segundo para alcanzar un peldaño en cada tercio de segundo. Tras 0,8 segundos de rotura se piden ocho pulsaciones en seis segundos. El servidor comprueba el lado y un intervalo mínimo de 0,12 segundos. Si se agota el tiempo, la caída dura 0,65 segundos y el intento se retoma desde el primer descanso. El impulso tras salvarse dura 1,35 segundos y la salida cansada dura cinco. Los tiempos están en `ROAD`.

Para regenerar las pistas, ejecutar `blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/export-ascent.py`. Añadir `-- --check` para comparar la fuente con las dos exportaciones sin escribir archivos.

Para la experiencia publicada hay que habilitar **Allow Mesh & Image APIs** en **Security** y cumplir los requisitos de Roblox para esa opción. Si se deniega el acceso a las mallas, se conserva la versión de piezas nativas. Si una asignación falla por memoria se descarta el grupo incompleto. El cielo solo sustituye al fondo base tras completar las seis caras. El espejo conserva las formas y el indicador incluso sin imágenes editables.

**A confirmar en dispositivos reales.** Los radios habituales de entrada y salida de 175 y 235 studs, los de la pared de 455 y 540 studs, los intervalos de actualización, los reintentos, el trabajo de unos 3 ms entre pausas y la densidad de hierba son ajustes técnicos. Es preciso medirlos en Studio y móvil, junto con la exposición y el tiempo de aparición del detalle.

### Regeneración

Los datos de [baked](../src/game/client/road/baked/) se incluyen en el código fuente. Para compilar usa [Lunarc con Sloptor](../README.md#instalar-en-linux), Node y las dependencias de npm. Para regenerar el arte, descargar primero el primer tramo con Git LFS y usar Blender 4.3, Python con Pillow y NumPy y el ejecutable `zstd` desde el worktree. La carpeta temporal recibe los datos de geometría y las imágenes intermedias. La pared requiere la pasada de iluminación antes de exportar el relieve.

```bash
destino=$(mktemp -d)
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/blender-capitulo.py -- --tramo 1
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/export-road.py
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/bake-wall.py -- "$destino"
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/bake-horizon.py -- "$destino"
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/bake-asphalt.py -- "$destino"
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/export-relief.py -- "$destino"
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/bake-clouds.py -- "$destino"
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/bake-sky.py -- "$destino"
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/bake-mirror.py -- "$destino"
python3 tools/pack-road.py "$destino"
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/prepare-finishes.py -- "$destino"
lunarc model map "$destino/Acabados.blend" --bake 512 --compare --compare-mesh Rung -o "$destino/Entrega" --timeout 900
lunarc model verify "$destino/Entrega" --max-color-error 1 --max-detail-error 1 --max-opacity-error 0.5
python3 tools/pack-finishes.py "$destino"
npm run format -- src/game/client/road/baked src/game/shared/road
npm test
```

Para regenerar solo el cielo y las nubes, ejecutar las dos pasadas de `bake-clouds.py` y `bake-sky.py` en la misma carpeta temporal, seguidas de `python3 tools/pack-road.py "$destino" --clouds`, `npm run format` y `npm test`.

Los umbrales de esta comprobación son técnicos y quedan **a confirmar**. El visor `Comparar.html` contrasta tres ángulos de un peldaño en Cycles antes y después de la conversión a GLB. Solo ese objeto queda cubierto por la comparación numérica. Para elegir otro cambia `Rung` y usa una carpeta de salida nueva. Lunarc 0.32 conserva la última selección al repetir la opción. Véanse las incidencias [#1](https://github.com/tuysh/lunarc/issues/1) y [#2](https://github.com/tuysh/lunarc/issues/2).

## El último intento

La única acción del sedán es «Subirme al carro». El servidor la ofrece junto a la puerta delantera izquierda. La zona sigue el giro de la puerta `Puerta.002`. Solo una persona ocupa el asiento a la vez. Cada participante tiene una entrada por sesión, incluso si se vuelve a conectar al mismo servidor. El primer intento fallido permite que el grupo avance por la carretera. El motor nunca arranca.

Los avisos «Mantén los ojos cerrados» y «Un toque» aparecen al terminar la búsqueda sin llaves. Mientras se camina se conserva el parpadeo voluntario. El atajo de un toque para el llavero solo funciona al esperar dentro del carro.

Las llaves y el sol del llavero aparecen juntos al cerrar los ojos. El servidor guarda la situación al subir. [Journey](../src/game/shared/road/Journey.ts) usa el mismo reloj en el servidor y en cada cliente para coordinar la mirada, las manos, las luces y el intento de arranque.

| Situación al subir | Gesto |
| --- | --- |
| Falta el llavero | Revisa la consola, el asiento y la puerta. Espera a que se recuperen las llaves. Al abrir los ojos retrocede un poco, mira el sol y acerca la mano. Se detiene junto al aro antes de tomarlo. |
| El llavero ya está colgado | Va a buscarlo directamente al terminar de sentarse. |
| Alguien ya intentó arrancar | La llave sigue en el contacto. Lleva la mano al volante y vuelve a intentar el arranque. |

**A confirmar en Studio.** El alcance de 3,1 studs y los tiempos están en `ROAD.car`. Tras confirmar la aparición, los fotogramas 209 a 242 de la guía se recorren en 2 s. La mano tarda otros 32 fotogramas a 24 Hz en completar el gesto, con una pausa cerca del 255 y agarre en el 261. El contacto ocurre a los 3,33 s de la confirmación. La óptica pasa de 19,7 a 24 mm y vuelve al seguir la mano. Con movimiento reducido o realidad virtual se conserva el tiempo de observación y se suprimen el retroceso y el cambio de óptica.

[El último intento](../mapas/capitulo-1/01-cinco-minutos-mas/El_ultimo_intento.blend) conserva el sedán y el entorno inmediato en metros. La escena de referencia incluye párpados y manos. [DriverPose](../src/game/client/road/DriverPose.ts) anima las articulaciones del avatar real mediante `Motor6D`. R15 flexiona los codos según el largo de los brazos y R6 apunta con el hombro. Cada cliente reproduce la misma toma con el reloj del servidor. Solo quien conduce cede el control de su cámara.

En primera persona, [DriverHands](../src/game/client/road/DriverHands.ts) copia a la cámara las piezas de cada brazo del avatar con [AvatarArm](../src/game/shared/appearances/road/AvatarArm.ts), igual que al apagar el despertador. Las coloca al dibujar cada fotograma para que las manos sigan la puerta y el llavero aunque la marcha o el paso de física vayan a otro ritmo. En R6 se apoya la punta del brazo y en R15 se orientan la palma y la muñeca. Las copias se eliminan al salir o cambiar de personaje. Los demás jugadores ven las articulaciones del avatar en el mundo.

**A confirmar en Studio.** El apoyo visual del hombro se encuentra 1,1 studs a cada lado y 1,35 por debajo de la cámara. Revisar las mangas de distintos paquetes y la ropa por capas.

El FBX del sedán agrupa las puertas con la carrocería. Mientras la puerta del conductor está abierta, [DriverScene](../src/game/client/road/Driver.ts) sustituye la carrocería y los cristales por las piezas separadas de [Sedan](../src/game/shared/appearances/road/Sedan.ts). Las ruedas y el interior permanecen en su sitio.

Tras editar los movimientos, regenera la pista y revisa que los marcadores coincidan con `ROAD.car`. El muestreo toma un fotograma de cada dos e interpola en el cliente.

```bash
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/export-driver.py
npm test
```

## La parada

La carretera conserva el regreso por la nube. La banca está a la vista y el grupo comparte la salida. El servidor reserva el asiento a quien lo usa primero. Al desconectarse o reaparecer esa persona, se libera la plaza y se retira el coche. Durante los 2,5 s de espera la mirada busca el autobús y regresa al carril antes del aviso para cerrar los ojos. El cierre se mantiene solo y el jugador debe dar la orden de avanzar. Se puede avanzar tras 1,2 s con los ojos cerrados. El claxon suena a oscuras. Los ojos se abren de golpe cuando lo alcanza el carro y permanecen abiertos hasta que recupera el control.

[La parada](../mapas/capitulo-1/01-cinco-minutos-mas/La_parada.blend) contiene el cuerpo de referencia, el sedán, las curvas, una cámara exterior para revisar los apoyos y la cámara en primera persona `Pasajero`. [El exportador](../tools/export-stop.py) entrega la posición, la orientación y la flexión de las articulaciones a [Stop.ts](../src/game/shared/road/Stop.ts). La raíz y el sedán siguen la misma trayectoria en el servidor y en los clientes. Las articulaciones se aplican a cada avatar mediante Motor6D. R6 conserva los segmentos rígidos que permite su esqueleto.

Al pasajero se le ocultan la cabeza y sus accesorios. Desde el contacto con el asfalto se oculta también el pecho para dejar a la vista las manos y los pies. La mirada sigue la trayectoria de la cabeza con el giro lateral limitado. Entre los fotogramas 122 y 169, ya tendido, el personaje busca por dónde se fue el coche antes de intentar incorporarse. Con movimiento reducido o realidad virtual se omiten la búsqueda del autobús, esta corrección de la mirada y la inclinación lateral. Los demás jugadores conservan su cámara y ven el cuerpo completo.

| Fotograma a 24 fps | Acción |
| --- | --- |
| 0–59 | El pasajero se incorpora y camina hacia el carril. |
| 60–71 | Suena el claxon con los ojos aún cerrados. |
| 72 | El frente del coche alcanza al pasajero. Los párpados se abren sin desenfoque y aparece el capó. |
| 73–103 | La cadera impulsa el giro sobre el capó. El torso se retuerce y los brazos y las piernas se recogen a destiempo. La mirada sigue al coche y baja hacia el asfalto. |
| 104–122 | El pasajero toca el asfalto y se desliza hasta quedar tendido. Al golpear el suelo se atenúa el ambiente y entra el pitido. |
| 123–228 | El pasajero respira, busca apoyo con las palmas y cede antes del segundo esfuerzo. |
| 229–336 | Apoya el pie derecho, transfiere el peso y endereza la espalda. Recupera el control y el grupo puede seguir la línea amarilla. |

**A confirmar en Studio.** Los 7 studs de alcance, la espera de 2,5 segundos, la altura de la mirada, el ajuste de cada cuerpo y los niveles del claxon y el acúfeno. El cierre previo al avance usa los 1,2 segundos habituales. El golpe sigue una trayectoria animada, sin daño ni impulso sobre los demás. El sonido usa el zumbido de 100 Hz y los efectos de contacto ya publicados.

Para actualizar las curvas, conserva los marcadores de `ROAD.stop` y ejecuta desde la raíz del proyecto

```bash
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/export-stop.py
npm test
```

## Juego compartido

El servidor controla la distancia, la fase, la duración del cierre de ojos, los objetos recuperados y los puntos de regreso. Los dos vanos del puente se arman con colisión antes de entrar en el mundo. El motor, el desvío de la parada, el barco, la pluma y el puente persisten durante la sesión. Cualquier integrante puede entregar el barco recuperado.

Los participantes pueden reunirse hasta el inicio de la persecución. A partir de ahí cada uno supera su carrera y su escalera. Una reconexión al mismo servidor conserva el progreso individual, con recuperación desde el último apoyo seguro. No se escribe en DataStore.

## Sonido

El [paisaje sonoro](paisaje-sonoro-decisiones.md) cambia en los nueve escenarios. Las pisadas siguen los contactos de la marcha. La alarma, las llaves y los intentos de arranque coinciden con sus gestos. La parada conserva el claxon y el acúfeno. En el mirador se atenúa el campo para que se oigan los apoyos de Vigilia. Los diálogos se leen en pantalla y el teléfono mantiene el efecto de voz provisional.

[Music.ts](../src/game/shared/road/Music.ts) acepta los identificadores numéricos como cadenas, sin prefijo, por escenario. Las claves son `Room`, `Wake`, `Road`, `Rest`, `Crash`, `Bridge`, `Chase`, `Wall` y `Hills`. Al recibir las pistas, la experiencia necesita permiso de reproducción en Roblox. Las entradas vacías dejan oír solo el ambiente. [Audio.ts](../src/game/client/road/Audio.ts) hace los fundidos al cambiar de escenario.

## La entrega del barco

La reserva es compartida desde la primera entrega. [World](../src/game/shared/appearances/road/World.ts) levanta el sello con el mango, lo baja sobre el margen libre del recibo y lo devuelve a la mesa. La tinta, el golpe, el texto del folio y la subida de la barrera coinciden con el contacto. La barrera se abre aunque quien entregó el barco se desconecte. **A confirmar en Studio.** La aproximación dura 0,34 s y el golpe 0,12 s. El sello se aparta en 0,16 s y vuelve a su sitio en 0,42 s.

## La carretera durante la persecución

Cada persona tiene su propio intento. El servidor valida los desvíos, la reparación, las pulsaciones y el alcance de la criatura. La luz, la figura y los obstáculos se animan en el cliente. La carretera que se recupera en carrera es personal. Las dos reparaciones anteriores del puente siguen siendo compartidas.

| Momento | Lo que ve y hace el jugador |
| --- | --- |
| Salida | La sombra se extiende por la calzada. Al empezar a correr, el cielo recorre el día y la noche. El auto se desliza desde un lado. |
| Después del auto | Aparece «Cierra los ojos. Sigue corriendo». Mantener y soltar o usar «Un toque» recupera la curva. Llegar al corte sin hacerlo devuelve al aviso. |
| Barrera | La valla se suelta en 2116 y cae 9 studs en 0,30 s. Un extremo golpea antes, el otro cede y hay un rebote pequeño. Se alternan tres inclinaciones. El carril libre queda al otro lado del que dejó el auto. Ambos cambian de lado al reintentar. |
| Tropiezo | El cuerpo cae hacia delante. Si espera, el pecho sigue respirando sobre las palmas inmóviles. Cada pulsación válida lo levanta un poco. La criatura sigue avanzando. Si la criatura llega primero, aparece «Te alcanzó antes de que pudieras levantarte» durante 1,35 s. |
| Al levantarse | El jugador recupera la carrera durante el impulso final. Regresa el viento y cesan los pasos. Si la distancia se acorta, vuelven las señales de peligro. La criatura acelera al terminar la pausa. |
| Niebla | La mano derecha aparta el vapor y el alcance de la vista aumenta hasta 12 studs durante el barrido. Al llegar al muro se recuperan el cielo original y la velocidad de marcha. |

Al ser alcanzado en pie se detienen la carrera y sus indicaciones durante el fundido. La captura en el suelo conserva el aviso específico y su duración.

**A confirmar en Studio.** Durante la carrera el campo de visión se abre hasta 5° según la velocidad real y se recupera en los últimos 24 studs de la nube. La respiración desplaza los ojos hasta 0,025 studs. En realidad virtual o con movimiento reducido se omiten ambos cambios. Los ajustes iniciales están en [ROAD](../src/game/shared/Config.ts). El ciclo solar tarda 5 segundos y se alarga a 15 con movimiento reducido o realidad virtual. El auto cruza en 2010 y la barrera en 2170. La ventana para cerrar los ojos va de 2025 a 2090 y el asfalto reaparece hasta 2120. El tropiezo se produce en 2220. Se necesitan cinco pulsaciones. «Más distancia» conserva los 45 studs adicionales y reduce la cuenta a tres. Se aceptan pulsaciones agrupadas por la red. El tiempo mínimo desde la caída es de 0,30 s o de 0,15 s con ayuda.

La criatura arranca a 27 studs por segundo. Del segundo 6 al 10 acelera a 28 y luego vuelve a 27. Durante la caída sigue avanzando a 10. Al levantarse el jugador, la criatura deja al menos 48 studs de margen y se detiene 0,85 s. Después avanza a 20 durante 3 segundos y termina a 31. A menos de 23 studs se muestra y se oye incluso durante la pausa. La sombra cambia de largo y ancho, pero solo la posición de la criatura determina la captura. Estos valores requieren pruebas de percepción y latencia en dispositivos reales.

## Del muro al mirador

| Momento | Lo que se ve | Lo que sigue oculto |
| --- | --- | --- |
| Antes | La casa encuadrada sobre el muro. La madera se parte y el avatar recupera el agarre. | La pradera tras la cornisa. |
| Cambio de mapa | A media escalera cambia el paisaje detrás del muro. Al recuperar el aliento, dos cercas blancas bajan y suben hasta la casa. | La ciudad. Las primeras suelas se descubren al acercarse a la abertura derecha. |
| Después | El rastro atraviesa las lomas y termina en la vista de los anillos y el pozo. | El fondo sigue perdiéndose en la bruma. |

**A confirmar**. Interpretamos «a mitad de camino» como media escalera. Los dos mapas comparten los peldaños y el servidor de la partida. El cambio se hace por jugador. El otro lado sustituye el final de la puerta solo en el destino dream.

[El exportador](../tools/export-hills.py) lee el suelo, las 521 marcas, las posiciones del barrio y las 12 770 viviendas de la fuente editable. Para reproducirlo con Blender 4.3 y zstd, ejecuta desde la raíz del proyecto el siguiente comando. Quita `-- --check` para regenerar los datos.

```bash
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/export-hills.py -- --check
```

- **Empalme.** La escalera mide 450 studs. A 225, después de recuperar el agarre, [Scene](../src/game/client/road/Scene.ts) activa [OtherSide](../src/game/client/road/OtherSide.ts). La fachada de la toma 34 queda fuera de la física. La escalera, la cámara y el avatar continúan en las mismas coordenadas. La entrada al campo queda en la salida de la animación de cansancio.
- **Escala.** [Hills](../src/game/shared/road/Hills.ts) sitúa el borde del muro a 450 studs y mantiene 0,28 m por stud. [Prairie](../src/game/shared/appearances/road/Prairie.ts) genera dos triángulos por celda de la cuadrícula reducida. Cada pisada se apoya en esa misma diagonal. Los nueve paneles de detalle usan la textura del muro y las normales de las colinas. Las colisiones son independientes de los permisos gráficos.
- **Desvío.** La casa rosa queda en Y = 254 m. La presencia se ve en los intervalos de la escena de Blender. La abertura derecha va de Y = 82,63 a 84,82 m. Hay puntos de retorno a la salida y en la última cuesta. La caída se mide respecto del terreno local, también en la parte más baja del camino.
- **Mirador.** El servidor valida el paso por el hueco y la proximidad al último punto. [Lens](../src/game/client/road/Lens.ts) acompaña la mirada antes de los créditos. El movimiento reducido mantiene fijo cada encuadre y la realidad virtual conserva el control del visor. Siguen disponibles los controles de regreso al vestíbulo.
- **Presupuesto gráfico.** La ciudad se observa desde la cornisa. Se reduce a medio stud por metro alrededor de ese punto de vista para conservar el encuadre y la profundidad. Las nueve mallas de la ciudad contienen 157 764 triángulos y se preparan desde X = 120 m. Aparecen después de X = 308 m. Si falla la creación de mallas se usan veinte anillos de piezas nativas.
- **A confirmar en Studio.** Ajustar con jugadores el radio de 3 m, los 18 segundos del montaje, las tolerancias de detección del hueco y del último descanso, la niebla, el tiempo de carga y el coste en móvil de la versión sin permisos. Son valores técnicos de la adaptación.


## Vigilia entre las casas

El montaje usa dos tiempos independientes por jugador. El servidor inicia la reacción al salir de la escalera y la segunda toma al alcanzar la cornisa tras pasar por la abertura. Al reaparecer en la pradera se puede seguir caminando. La valla, la presencia censurada y la ruta de las pisadas conservan sus posiciones.

| Instante | Intención y encuadre |
|---|---|
| Al coronar, 5,4 s | El porche parece estar al alcance. La cámara muestra la distancia entre las cercas. El personaje inclina la cabeza, mira a derecha e izquierda y levanta la palma antes de continuar. |
| Mirador, 0 a 3,2 s | Contraplano del avatar al asomarse. El cuello y los hombros retroceden. |
| 3,2 a 8,1 s | Se reconocen el borde, las calles y la silueta de la criatura. La mirada acompaña su paso. |
| 8,1 a 10,63 s | A la altura de las casas, puertas y ventanas permiten comparar el tamaño de la mano con la fachada. |
| 10,63 a 13,35 s | Desde debajo del vientre se ven las fauces. |
| 13,35 a 18 s | La cámara vuelve al borde y reúne al avatar con el pozo y la criatura antes del fundido. |

[LastLook](../src/game/client/road/LastLook.ts) define los cortes y los gestos. [DriverPose](../src/game/client/road/DriverPose.ts) aplica los giros en los ejes de cada articulación del personaje real. La cabeza, la cara y el pelo recuperan visibilidad en los planos exteriores. En visor se conserva la mirada libre. Los pasos y la mandíbula reutilizan efectos del banco de la criatura.

[Fuente editable de Vigilia](../mapas/capitulo-1/02-el-otro-lado/Vigilia.blend). El modelo aportado incluye 9 944 vértices, 19 584 triángulos, 42 huesos, la marcha de 12 segundos y la textura. Al proyectar la ciudad a medio stud por metro se eligieron 1,48 studs por metro de criatura para que el cuerpo sobresalga sobre los tejados. El desplazamiento compensa 30 metros por vuelta hacia el eje −X original. La animación se interpola entre muestras a 10 Hz y solo se dibuja para la persona que ha llegado.

Los espacios para las ocho palmas se midieron con la malla deformada, incluyendo los dedos, cada tres fotogramas. De las 12 770 casas de la fuente se conservan 12 556 en la proyección del juego. Si se cambia la escala, el tiempo o la dirección de marcha hay que volver a medir esos espacios en `tools/export-hills.py`. El relieve transitable y el archivo de la ciudad original permanecen intactos.

Para comparar la exportación con las fuentes, desde la raíz del proyecto con Blender 4.3 y zstd disponibles, ejecutar lo siguiente. Quitar `-- --check` para regenerar las páginas.

```bash
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/export-vigilia.py -- --check
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/export-hills.py -- --check
```

El juego lleva los pesos, la malla, el atlas y el ciclo en sus módulos. Con permisos de mallas e imágenes se usa el cuerpo original mediante EditableMesh y Bone. Si falla la creación o escritura de la imagen, cada esquina del triángulo toma su color del atlas en las mismas coordenadas UV. Si la malla falla o sigue preparándose al comenzar el plano, la figura de piezas nativas sigue los mismos huesos. En todas las versiones, Vigilia carece de colisiones, no causa daño y no inicia una persecución.
