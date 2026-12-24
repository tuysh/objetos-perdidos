# Vigilia · decisiones de diseño del capítulo 1

El alcance es el capítulo de sueños en la rama de prueba. Se conserva la identidad de 1999. El contraste entre espacios de formas sencillas y apariciones de detalle fino sustituye la exigencia de facetar cada cosa. La guía visual está en [dirección de arte](direccion-arte.md) y el recorrido en [mundo de los sueños](mundo-de-los-suenos.md).

## Decisiones a confirmar al jugar

- Los dos encuentros y el camino de los negativos confluyen en la cama. Las dos señales pueden completarse en paralelo y duran lo mismo que el álbum. La ruta fotográfica permite evitar una prueba o ambas. Siguen existiendo ocho entregas, ocho notas y un final personal.
- Objetivo de la ampliación. Añadir suelo transitable y escenas con una segunda lectura, manteniendo las distancias de interacción, las conexiones originales y los 192 planos. Las zonas lejanas se ocultan localmente hasta confirmar la llegada a su sala. Las vistas construidas dentro de la sala, como la maqueta del Campo, se conservan.
- La cámara junto a la mesa permite ensayar la mirada sin gastar un turno ni añadir una foto al álbum. Su encuadre es personal. Confirmar que el letrero PRUEBA y las dos casillas de la tira se entienden desde la aparición.
- La fotografía de cada sala tiene un tratamiento de color local. En Ajustes se puede elegir Foto, Suave, VHS 99 o Apagado. La cinta recupera la temperatura, la saturación y las líneas de la antigua grabación. El texto y el primer plano se mantienen nítidos.
- Los modelos combinan formas de Roblox y superficies opcionales de `EditableMesh`. El jugador conserva las mismas pistas y controles si el dispositivo necesita la versión de primitivas. El audio procede de los atlas ya disponibles en el juego.

## Segunda vuelta con jugadores simulados · a confirmar

- La pluma y el pétalo pertenecen al grupo. El intento pertenece a quien cruza el arco o toca el atril. Completar una serie de fotos o terminar una prueba permite que los demás sigan jugando. Volver a cruzar o pedir otra canción despierta a la aparición para esa persona y conserva la señal ya obtenida.
- Las pistas en primera persona se leen donde ocurrieron. El álbum común conserva los hallazgos, sus autores y los cambios del mundo. Un billete que lees en la Terminal debe sobrevivir a una acción de otra persona en la Playa.
- El Campo debe sugerir el siguiente paso desde la primera aparición y recordar qué se devolvió. La pista del lugar debe caber arriba en la página de la foto, también en un teléfono.

- `fieldSpawn` de 7,75 studs desde el centro de la mesa, a confirmar. La nota queda dentro del radio existente de 8 al llegar. Se mantienen los alcances de la cámara, de Eco y de las demás acciones.
- Las firmas se toman de `Player.Name` en el servidor al cambiar el estado. Solo se conservan en el álbum de la partida. La última foto de una serie se puede firmar junto con el pétalo o la pluma. Volver a jugar no sustituye la firma.

### La foto que cuelgas · a confirmar

Los ocho negativos se ven en Caminos. Tienen la misma miniatura que la copia del cuarto oscuro. Se puede colgar uno al lado de la cámara roja del Campo, cambiarlo o retirarlo. Cada persona ve su propia elección hasta que sale de la partida. No hay que elegir para acabar el capítulo.

Desde la mesa se distinguen dos siluetas recortadas contra el cielo. A la izquierda, la ropa. A la derecha, un reloj parado a las 03:17 sobre la escalera. La cámara y la cuerda dejan libre esa vista. El reloj no anticipa qué sala habrá debajo.

El Campo permite atravesar esa copia hasta un lugar que el grupo ya fotografió. Sirve para reunirse, completar una búsqueda o repetir una prueba después de volver a la mesa. El servidor comprueba la sala, la distancia al tendedero y el hallazgo. La primera versión usaba la entrada próxima. En la prueba social dejaba al jugador a 113 studs del atril. La llegada vuelve al trípode que tomó la foto. El viaje no dibuja pasos que nadie recorrió, no descubre lugares nuevos ni da objetos. `printReach` de 5,5 studs para la copia, a confirmar con el visor contiguo.

### Volver a encontrarse · a confirmar

El punto de llegada está a `printLanding` de 4,1 studs por detrás del control del trípode. En las dos variantes se comprobarán el suelo, el espacio del avatar y la distancia al atril. Los nombres del álbum indican quién encontró la copia. Caminos muestra además quién sigue en cada sala conocida y las copias colgadas cuentan una silueta por acompañante. Son datos efímeros de la partida. Solo se transmite la sala al llegar o salir, nunca la posición exacta.

Al despertar, al volver a la mesa y al entrar en el cuarto, los seis soñadores se distribuyen en arco. Las puertas y los trípodes utilizan dos filas. El servidor escoge un lugar libre cuando termina de cargar el destino, sin mover a los demás. En la Terminal se han apartado un poco los tornos para dejar espacio a ambos lados del primer jugador. La primera llegada conserva la posición central. La formación de bienvenida deja la nota al alcance de los seis.

Ajustes técnicos a confirmar en un grupo real de seis personas. `arrivalAngle` de 0,36 radianes para el arco, `arrivalGap` de 2,22 studs entre posiciones y `arrivalRow` de 2,6 studs entre filas. Si otras personas se han movido y cubren los seis sitios, se elige el más despejado. Los avatares pueden atravesarse.

Cada foto pendiente conserva el letrero local en el álbum, incluso con la llave en la mano o al volver después de los créditos.

### Cuando esperan en el cuarto · a confirmar

El cuarto no tiene un punto en el plano. Las personas que están allí aparecen en la lista de Caminos y junto al botón de la foto familiar se indica cuántas son. Al llegar tarde, si alguien está en el cuarto, la primera frase invita a atravesar la foto. La cuenta excluye al jugador local. Cambia sin reemplazar el botón seleccionado.

Cuando el grupo ha reconstruido la foto familiar y revelado las ocho copias, un negativo marcado con «¿9?» asoma en la esquina de la página. Cada persona que lo mira en el cuarto oscuro conserva la frase en su propio álbum hasta que termina la partida. Se puede abrir la casa sin haberlo visto.

### El hilo de las pantuflas · a confirmar

En un paso entre dos salas cuelga una pantufla de conejo de la costura rosa. Es la pista visible desde los dos lados. La primera vez que lo atraviesas en el sentido de ida, tu figura retrocede hasta el marco. El hilo le tira de una mano. Se reconocen los colores del pijama, las pantuflas y el peinado. La figura dura `threadTime` de 5,6 segundos, es local y se retira al viajar. Si falta el modelo del personaje, quedan la frase y el dibujo en Caminos.

Caminos conserva tres puntadas en el enlace que cruzaste. El recuerdo sigue pidiendo al grupo recorrer ese mismo paso en ambos sentidos. Otra persona puede completar la vuelta. Solo quien regresa ve la vista breve desde la cama y todos pueden revisitarla desde la pestaña Recuerdo. Hay que comprobar en un móvil cuánta gente reconoce la pantufla sin leer una guía.

### Al cruzar el umbral · a confirmar

Al abrir la puerta termina el capítulo para quien usó el pomo. Durante el paso se repite la mesa del Campo y la cámara ya está del otro lado. El negativo colgado reaparece en la mesa. Un nuevo horizonte deja ver por segunda vez la misma casa. Solo quien miró la novena foto reconoce su propia figura dormida. La maqueta se copia del mirador de su cuarto. El original, los demás avatares y la partida del grupo siguen en su sitio. Si falta la figura, se mantiene la cámara.

`shutterAt` de 2,8 s desde el giro del pomo hasta el clic de la cámara. El blanco del paso es el único fundido de luz. Sin interacción adicional. Comprobar la lectura del plano, la mezcla y los tiempos en móvil antes de publicar.

## Dirección de las miradas

Las tres setas del invernadero presentan el mismo detalle anatómico que las dos apariciones. La humedad del borde del párpado, la corona de pigmento, las fibras y las ramificaciones del blanco se ven de cerca. Los números y las luces de la melodía permanecen legibles. Los ojos de flores, nubes, retratos, maniquí y Eco usan versiones más ligeras según la distancia. Los durmientes tienen los párpados cerrados. La mirada es un recurso visual local. Solo el Vigía evalúa el movimiento y lo hace con la regla de la senda. El resto de las miradas no penaliza al grupo.

## Anexo de ajuste · a confirmar

| Valor en Config | Valor inicial | Sentido |
| --- | --- | --- |
| west | −260 | Valla oeste del Campo en studs |
| distance, halfWidth | 92, 9 | Longitud y semiancho de la senda del Vigía |
| walk, warning, watch | 3, 1.25, 2 | Segundos de paso, aviso y vigilancia |
| tolerance | 1.1 | Desplazamiento acumulado admitido desde que el ojo se abre, en studs |
| stepTime | 1.05 | Segundos por nota de la Jardinera |
| melodySize | 4 | Notas a repetir, entre tres setas numeradas |
| tags | 3 | Etiquetas de equipaje que hay que comparar con el resguardo |
| beamRadius | 4 | Radio en studs para detectar los pies sobre una mancha de luz |
| film | `print` | Foto al inicio. El mismo botón recorre Suave, VHS 99 y Apagado. |

Ajustes técnicos a confirmar. `lead` de 0,52 s antes de empezar a cantar para que el cliente reciba el mensaje, `pace` de 28 studs por segundo y `slack` de 4 studs por muestra para tolerar paquetes irregulares al caminar.

En la Terminal, la semilla del plano elige uno de tres resguardos. El mismo número se lee en la sombra y en el álbum hasta encontrar la maleta. El sobre se queda en el asiento del pasajero. En la Playa hay dos paradas antes de la brújula. Las posiciones acompañan la variante de la pista. Alguien puede encender el faro y otra persona seguir la luz. Sin cuenta atrás ni pérdida de progreso. A confirmar en móvil y con varios jugadores.

El descanso de la senda está a mitad del trayecto. Se puede volver a intentar enseguida. Validar los tiempos con mando, teléfono y latencia real antes de publicar.

## Altas luces del día · a confirmar en pantalla

El exceso de brillo se concentra en el cielo, las nubes y las superficies blancas. El Campo conserva la hora, los límites de niebla y la vista de la casa. El color del horizonte se separa del blanco de las nubes. Se reserva el marfil más claro para las pistas y los detalles pequeños. Las sombras de las nubes son frías y los tablones conservan dos tonos.

En el álbum, **Luz de día** empieza en Media. Las opciones Baja y Alta cambian la exposición personal del Campo, la Piscina y la Playa. Se conserva al pasar por una sala oscura. La elección de película es independiente. Apagar el filtro conserva la exposición del mundo. La mezcla de sonido mantiene su propio restablecimiento.

La copia de Studio puede conservar efectos de la plantilla. Durante el día se suspenden en el cliente el halo `Bloom` y los rayos `SunRays` que estaban activos con esos nombres. Al cambiar a las otras salas recuperan su estado. Si hay un cielo propio se conserva su textura y se limita el tamaño del sol, sin agrandar uno que ya fuese pequeño. Si falta, se usa un cielo local solo en las tres salas de día.

En la paleta de prueba, el canal más claro de las superficies grandes seleccionadas no supera 240 de 255. Entre el tono más claro y el más oscuro de cada familia de nubes se busca una diferencia de luma Rec. 709 mayor que 0,15 en una escala de cero a uno. Es una comprobación de los colores de partida. El resultado en pantalla depende del dispositivo y del motor.

### Anexo de luz de día

Los valores de `DREAM_DAYLIGHT` son ajustes de partida para comparar con el mismo encuadre en un móvil y un monitor.

| Propiedad | Valor | Uso |
| --- | ---: | --- |
| sun | 1,65 | Intensidad del sol en el Campo |
| diffuse | 0,22 | Máximo de luz ambiental del cielo de día |
| exposure.Field | −0,50 | Exposición del Campo en EV |
| exposure.Pool | −0,28 | Exposición de la Piscina en EV |
| exposure.Beach | −0,36 | Exposición de la Playa en EV |
| low, high | −0,25 y +0,18 | Cambios de exposición desde Media en EV |
| bloomSize, bloomThreshold | 14 y 1,9 | Radio y umbral del halo de día |
| sunSize | 11 | Tamaño angular máximo del sol de día en grados |
