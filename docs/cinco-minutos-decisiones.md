# Cinco minutos más · Decisiones de implementación

## Qué se juega

El destino `dream` abre el sueño del padre en 1999. El recorrido empieza en la cama, atraviesa siete tramos exteriores y termina al tocar la puerta de la casa rosa. **El otro lado** queda reservado por decisión del autor. Los archivos originales de Blender siguen intactos.

La cámara es personal y en primera persona. El vestíbulo y el juego cargan la apariencia de Roblox de cada usuario. Las rutinas para colorear miniaturas de Vigilia siguen aisladas del arranque. Se conservan las opciones de supervivencia y los tamaños de grupo del vestíbulo. El recorrido de cooperación se ha comprobado con cuatro jugadores simulados.

## Primera persona y fotografía

[FirstPerson](../src/game/client/road/FirstPerson.ts) mantiene la cámara ligada al avatar local. Al reaparecer recupera la primera persona y la altura propia del personaje. [Lens](../src/game/client/road/Lens.ts) sigue controlando los planos del reloj, el despertar, el contacto del auto, la banca y la vista opcional del prado. La marcha deja intactos la orientación y el campo de visión. El ajuste de movimiento reducido de Roblox y la realidad virtual desactivan el balanceo sin silenciar las pisadas.

[Walk](../src/game/client/road/Walk.ts) mide cuánto avanzó cada avatar sobre el suelo. Una vuelta del ciclo cubre dos apoyos. La animación de piernas, rodillas y brazos de R15, la de caderas y hombros de R6, el sonido de la superficie y el desplazamiento local de los ojos siguen ese ciclo. Se descartan los saltos de posición entre puntos de control. El servidor conserva las velocidades de 10 y 18 studs por segundo y el mismo margen de huida. Solo el destino del capítulo instala esta marcha en `PlayerAnimation`.

[Film](../src/game/client/road/Film.ts) comparte los efectos de imagen entre los ocho escenarios y cambia sus valores al cruzar de tramo. La mañana gana calidez en el descanso y se enfría en el puente y la carrera. El filtro respeta el primer plano, conserva el contraste de la sombra del prado y deja la casa rosa enfocada desde la curva. La viñeta queda debajo de los controles táctiles y los subtítulos.

**A confirmar en dispositivos reales.** La cadencia de 2,2 y 3,1 apoyos por segundo, la altura del balanceo de 0,047 y 0,078 studs, el margen de 50 ms entre muestras, la flexión de las articulaciones y la respuesta al soltar el mando son ajustes de animación. Los tonos de cada tramo, la transición de 1,85 segundos, la intensidad de los brillos, la suavidad del fondo y la opacidad de los bordes son decisiones de fotografía. Conviene revisar estos valores con pantallas de distintos tamaños y niveles de calidad gráfica.

## Cómo llega el modelo a Roblox

[El exportador](../tools/export-road.py) lee la escena de `Cinco_minutos_mas_V2.blend` a escala de 0,28 metros por stud. Toma las posiciones, rotaciones, tamaños, colores, puntos de control, calzada, frenadas y paso de mantenimiento. Para los objetos animados usa los fotogramas 1, 24 y 34. El eje Y de la planta se convierte en −Z en Roblox.

La base física está montada con piezas de Roblox. [Survey.ts](../src/game/shared/road/Survey.ts) y `LadderData.ts` contienen las posiciones, los materiales y la forma básica. `QuiltData.ts` conserva los cambios de hilo, la caída lateral y los pliegues principales del edredón. La colisión del colchón y del edredón es idéntica para todos.

### Qué se ve de cerca

El [exportador de detalle](../tools/export-relief.py) conserva caras, normales de esquina y colores del modelo. Separa los materiales para que cada superficie responda a la luz de Roblox. Las posiciones usan 16 bits por eje dentro de cada malla, con un máximo de 15 500 triángulos por pieza. Las coordenadas UV se proyectan en el espacio de la escena. Las muestras de los dos asfaltos conservan grietas y áridos del material original. Cada sector libera su referencia al salir de la zona. En el arcén y en el jardín se reutilizan matas de avena y bromos. Los materiales de nodos, la iluminación y la densidad de la vegetación son aproximaciones en el motor de Roblox.

Las vistas del reloj, el despertar, el contacto del coche y el plano de la banca proceden de las cámaras 2, 5, 6 y 9. El desplazamiento de la lente modifica la dirección de la mirada. El campo de visión vertical se ajusta al tamaño de pantalla y vuelve al valor del jugador al salir de cada toma. Los rótulos se proyectan a partir del texto, la orientación y la posición de los objetos de Blender. Los segmentos del reloj y las divisiones del tablero conservan su iluminación.

### El prado vertical

El [muestreo en Cycles](../tools/bake-wall.py) separa la iluminación de la toma 34 del detalle de las hojas. Conserva la proyección diagonal de la sombra en un campo de 1800 × 510 muestras. Las cuatro mallas de la pared suman 52 188 triángulos. Se han seleccionado las columnas y las filas del relieve original con más detalle en el centro. El color se interpola en cada triángulo y se atenúa la luz que la pasada de Cycles ya contiene en las hojas. La parte inferior del muro continúa bajo las nubes.

La textura de 1024 × 1024 cubre una muestra de 24 studs de lado. Solo aporta el detalle local, para que la sombra de la nube se aplique una vez. El extremo de una repetición se mezcla con el centro de la muestra y las coordenadas se ondulan de forma continua. En la última curva se comparte la misma imagen con los márgenes de la carretera, cambiando el plano de proyección. Una franja de 15 studs contiene las briznas de ambos lados de la escalera. El atributo `savia` de Blender da el color de cada raíz y cada punta. Hay hasta cinco copias junto a la cámara. El fresno de los peldaños y los listones recibe la misma sombra que la hierba.

Si la textura no cabe, se mantienen los colores por vértice con el material Grass. Si tampoco cabe la malla, el cliente usa la superficie LeafyGrass, una proyección de la sombra con texturas locales de Roblox y hasta tres franjas de hojas hechas con piezas. El servidor conserva las colisiones de la pared y los descansos. Las dos placas de apoyo son invisibles para que se vean los listones y el paso de la escalera.

[Detail.ts](../src/game/client/road/Detail.ts) añade el detalle por proximidad. Las piezas originales siguen sosteniendo al personaje. Se ocultan localmente al completar el grupo de mallas y reaparecen cuando se libera su memoria. La habitación anticipa el primer tramo exterior. La banca y los dos vanos esperan la recuperación que controla el servidor. La carga de una malla no concede acceso a un objeto ni añade suelo.

El cielo sale de seis tomas de 90° en el fotograma 5, cada una de 640 × 640. El sol forma parte del fondo. El vapor cercano se desplaza, la nube del claxon baja y la niebla reacciona al ascenso. La [proyección de la cornisa](../tools/bake-horizon.py) usa la óptica del portal de la cámara 34. El cielo, el porche y los bancos de vapor están a distinta profundidad. Un segundo plano prolonga el vapor fuera de la vista vertical para pantallas anchas. Cerca de la escalera se desvanece el cielo proyectado. La casa completa está a 80 studs del borde. Con las imágenes deshabilitadas se usa una cámara secundaria sobre una copia de la casa, sin añadir colisiones al mundo. Las tres vistas del espejo son imágenes de 320 × 320 preparadas en el accidente. La última muestra la línea amarilla del paso de servicio. El paso existe incluso antes de recuperar el espejo.

En la curva, después de cruzar la niebla, **Mirar la casa** recupera la cámara 34 durante seis segundos. La óptica original tiene un desplazamiento vertical que Roblox no admite directamente. El exportador calcula una inclinación y un ángulo vertical de 95,28° para conservar las alturas de la cornisa y del pie de la escalera en pantalla. Los demás puntos del encuadre pueden variar. Caminar o repetir la acción devuelve la cámara al jugador. El servidor y los compañeros siguen jugando durante la toma.

Para la experiencia publicada hay que habilitar **Allow Mesh & Image APIs** en **Security** y cumplir los requisitos de Roblox para esa opción. Si se deniega el acceso a las mallas, se conserva la versión de piezas nativas. Si una asignación falla por memoria se descarta el grupo incompleto. El cielo solo sustituye al fondo base tras completar las seis caras. El espejo conserva las formas y el indicador incluso sin imágenes editables.

**A confirmar en dispositivos reales.** Los radios habituales de entrada y salida de 175 y 235 studs, los de la pared de 455 y 540 studs, los intervalos de actualización, los reintentos, el trabajo de unos 3 ms entre pausas y la densidad de hierba son ajustes técnicos. Es preciso medirlos en Studio y móvil, junto con la exposición y el tiempo de aparición del detalle.

### Regeneración

Los datos de [baked](../src/game/client/road/baked/) se incluyen en el código fuente. Para compilar usa [Lunarc con Sloptor](../README.md#instalar-en-linux), Node y las dependencias de npm. Para regenerar el arte, descargar primero el primer tramo con Git LFS y usar Blender 4.3, Python con Pillow y el ejecutable `zstd` desde el worktree. La carpeta temporal recibe los datos de geometría y las imágenes intermedias. La pared requiere la pasada de iluminación antes de exportar el relieve.

```bash
destino=$(mktemp -d)
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/blender-capitulo.py -- --tramo 1
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/export-road.py
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/bake-wall.py -- "$destino"
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/bake-horizon.py -- "$destino"
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/bake-asphalt.py -- "$destino"
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/export-relief.py -- "$destino"
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/bake-sky.py -- "$destino"
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/bake-mirror.py -- "$destino"
python3 tools/pack-road.py "$destino"
npm run format
npm test
```

## Juego compartido

El servidor controla la distancia, la fase, la duración del cierre de ojos, los objetos recuperados y los puntos de regreso. Los dos vanos del puente se arman con colisión antes de entrar en el mundo. El motor, el plano de la banca, el barco, la pluma y el puente persisten durante la sesión. Cualquier integrante puede entregar el barco recuperado.

Los participantes pueden reunirse hasta el inicio de la persecución. A partir de ahí cada uno supera su carrera y su escalera. Una reconexión al mismo servidor conserva el progreso individual, con recuperación desde el último apoyo seguro. No se escribe en DataStore.

## Sonido

El viento, la alarma, el ventilador, los pasos y las señales de interacción usan los recursos de efectos del proyecto. Los diálogos se leen en pantalla. El teléfono y el cierre usan un efecto de voz provisional.

[Music.ts](../src/game/shared/road/Music.ts) acepta los identificadores numéricos como cadenas, sin prefijo, por escenario. Las claves son `Room`, `Wake`, `Road`, `Rest`, `Crash`, `Bridge`, `Chase` y `Wall`. Al recibir las pistas, la experiencia necesita permiso de reproducción en Roblox. Las entradas vacías dejan oír solo el ambiente. [Audio.ts](../src/game/client/road/Audio.ts) hace los fundidos al cambiar de escenario.
