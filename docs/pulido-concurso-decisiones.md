# Pulido de Objetos Perdidos

## Recorrido y recuperación

El capítulo sigue las [decisiones de Cinco minutos más](cinco-minutos-decisiones.md) y la [dirección de los escenarios](direccion-dreamcore-decisiones.md). El billete de la parada conserva los tres destinos y la salida individual.

El punto de control pertenece a la partida. La confirmación de que el cliente terminó de cargar pertenece a la visita. El avatar puede cambiar varias veces durante esa visita sin reiniciar el cliente. Al volver a conectar se conserva el punto de control en el mismo servidor y se espera la confirmación de la nueva visita. Se mantienen los dos segundos entre intentos de cargar el personaje.

## Récords

La semana empieza el lunes a las 00:00 UTC. La clave conserva el formato y los prefijos anteriores. Cada amanecer usa la misma fecha para todas sus tablas aunque una escritura se demore. Se conservan los máximos históricos. Las claves semanales antiguas no incluyen la fecha de la partida, por lo que no se puede redistribuir lo ya grabado por día.

## Guardado

Se mantiene `ObjetosPerdidos_Coleccion_v1`, sin migración. Se conservan campos de primer nivel de otras versiones. Los cosméticos válidos pertenecen al jugador y a la ranura indicada. Las preferencias solo se escriben cuando cambian. Quitar un objeto elimina la entrada de esa ranura.

A confirmar, las escrituras usan el mismo máximo de tres intentos que las lecturas, con esperas de dos y cuatro segundos. Si fallan los tres se conserva el cambio en memoria para volver a intentarlo al siguiente cambio, salida o cierre. Una lectura fallida deja el perfil sin permisos de escritura. No se garantiza la persistencia ante una caída prolongada del servicio.

## Portada

ReplicatedFirst conserva la excepción de colores y fuentes locales porque arranca antes que los módulos del tema. Se usa Josefin Sans, Special Elite y la paleta del juego. La pista sobre Eco depende del viaje. Los tiempos de espera y el momento de entregar el control se mantienen.

A confirmar, la composición de 420 por 338 unidades ocupa como máximo el 94 por ciento del ancho y el 92 por ciento del alto, con un aumento máximo de 1,25. Las orillas se ajustan aparte para que el centro quede libre.

## Acciones del capítulo

Los márgenes y tamaños son ajustes visuales a confirmar en dispositivo. Los controles miden como mínimo 48 píxeles de alto con una separación de 10. En móvil apaisado se apartan de los extremos y en vertical se reserva la franja inferior. La barra del parpadeo representa los 1,2 segundos del gesto local. La del tropiezo refleja las pulsaciones aceptadas por el servidor. Se conservan los requisitos, la pulsación automática y los atajos existentes.

## Viajes individuales

La pantalla de cierre conserva los tres segundos hasta el título y los cinco hasta habilitar la salida. Tras un error, el aviso ocupa el sitio del botón durante los tres segundos de espera que ya usaba el servidor. Solo un nuevo gesto del jugador inicia otro viaje.

A confirmar, si Roblox acepta la solicitud y pasan 30 segundos sin salida ni notificación de fallo, `SoloTravel` permite intentarlo otra vez. Los temporizadores se asocian al intento concreto y se descartan al salir. La regla solo cubre el billete individual y el final del capítulo.

## Navegación con mando

Solo el panel superior puede elegir un botón. Si se actualizan los datos de una ventana cubierta, la selección se restaura por nombre al volver. Al cambiar a ratón o pantalla táctil se descarta el marco de selección del mando. La prueba de rendimiento cuenta búsquedas en el árbol de interfaz. No mide FPS de un dispositivo.

## Ventanas y fuentes

A confirmar, las ventanas conservan el 92 por ciento de ancho y el 86 de alto hasta el límite de cada panel. La reducción de sus controles se detiene en 0,88. Se conserva la escala habitual para las tarjetas sueltas. Las aperturas esperan hasta tres segundos desde el comienzo de la precarga de fuentes. Si la descarga tarda más, Roblox sigue usando su fuente de respaldo mientras termina.

## Controles de panel

A confirmar en pantalla pequeña, la cabecera mide 56 unidades y el aspa usa una superficie de 50 por 46. Las pestañas miden 50 de alto, se separan por 8 y, si hay más de tres, se reparten en dos filas cuando quedan menos de 88 píxeles por opción. Cada glifo reserva 34 unidades. Los botones de fila ocupan el 26 por ciento del ancho y dejan margen a cada lado del texto.

## Billete de la parada

Se repiten el 07 y las 06:59 de [la parada](lobby-individual-decisiones.md). El color de la impresión acompaña al nombre de cada modo. El botón de salida conserva el foco inicial, se alcanza desde la última fila y solo responde en la ventana superior.

A confirmar en dispositivo, el billete mide hasta 520 por 348 unidades en el capítulo y 520 por 564 al elegir modificadores. Se reservan 64 para la salida. El talón se adapta entre 68 y 140 de alto con 8 de separación entre filas.

## Avisos de interacción

Se conserva la tecla que cada objeto presenta a Roblox. El contacto táctil usa dos círculos de tinta en un marco de 29 unidades, a confirmar en teléfono. La opción `ClickablePrompt` limita los clics de ratón. El gesto táctil sigue disponible como en la presentación nativa de Roblox. El progreso de mantener la pulsación sigue visible en movimiento reducido.

## Fantasma de la mejor partida

La [sección 11](modo-dificil.md) vincula la ruta con el récord personal. Esa marca sube al amanecer, antes del resumen final. Se archiva al superarla, sin reemplazarla al empatar. El filtro de partidas de las tablas públicas sigue en vigor. Se conserva el formato establecido en la decisión 35 del modo difícil, con un máximo de 60 000 bytes y sin partes de noches antiguas cortadas por la mitad.

El día y el reinicio usan una lista vacía para retirar la silueta. La noche cero sigue indicando que la persona apagó el fantasma. Un recorrido dañado o de un récord anterior no se reproduce.

## Reproducción de la ruta

Las muestras antiguas solo contienen X y Z. La silueta sigue la altura del terreno de esta partida y mantiene el último punto hasta que vuelve a empezar. La ruta no guarda la altura de saltos, torres o escaleras. El movimiento entre posiciones es una aproximación local y no interviene en el cálculo de ruido o de las capturas.

## Barra de herramientas

A confirmar, en táctil cada ranura reserva como mínimo 48 píxeles y los extremos libres llegan a 96 por lado para dirección y salto. Se usa desplazamiento horizontal si no caben todas. Las teclas, el orden, el coste y los usos de cada objeto permanecen en su catálogo. El botón redondo mide 60 en el formato pequeño y 84 en el grande. La velocidad de giro reproduce los 0,02 radianes por cuadro originales a 60 Hz y se mantiene al cambiar la frecuencia.

## Acciones de noche en móvil

A confirmar en teléfono. Reservé 46 píxeles de alto para cada acción y dos filas cuando las cuatro no caben a lo ancho. Correr y agacharse se alternan en móvil. Al mandar a Eco se mantiene pulsado medio segundo y el objetivo está en el centro de la vista, igual que en mando. Se conservan los tiempos y las reglas del servidor.

## Ladrido de Eco

El servidor aplica a la altura el mismo límite que a los otros dos ejes del punto de destino. Es un margen técnico para descartar coordenadas inválidas (no está en el anexo). El tiempo de desplazamiento de Eco, los 60 s entre órdenes y los 8 s del señuelo se conservan.

## Sustitución de señuelos

A confirmar en el campo. El tope de un señuelo por jugador del §13 de modo difícil se aplica al efecto completo. Una radio deja de llamar al cazador y una bengala se apaga al reemplazarlas. Se mantiene el límite de tres bengalas en la bolsa. El lanzamiento usa la misma velocidad y gravedad, con la posición calculada desde el inicio de la trayectoria.

## Esquina de la vida y el mapa

A confirmar en un teléfono. En el campo, el reloj puede ocupar una fila independiente. Si falta altura, el libro y la silueta sustituyen a los textos de los dos accesos con botones de 46 píxeles. En la sala se conserva la ubicación del botón de colección. Los márgenes, los anchos mínimos y la reserva del salto son medidas de interfaz (no están en el anexo).

## Pistas y avisos del campo

A confirmar con mando. El teclado muestra Ctrl y Mayús, con una pista para mantener la tecla de Eco cuando está disponible. La franja se centra encima de las herramientas en pantallas estrechas. El límite de avisos simultáneos baja de cuatro a uno según el espacio libre para evitar cubrir los controles (no está en el anexo).

## Lista del mapa

A confirmar en mando y móvil. El stick izquierdo controla la mira y el derecho desplaza la lista cuando no cabe. Antes los dos intentaban mover la mira y el derecho también intentaba desplazar el panel. Se mantiene el cursor virtual. En 320 × 568 simulados, el lado del mapa pasa de unos 60 a 269 píxeles al situar la leyenda debajo. Las medidas mínimas son de interfaz (no están en el anexo).

## Colección de la partida

La pestaña de récords muestra el modo difícil desde la primera noche superada. Las advertencias describen el estado de la sesión y no se guardan en el perfil. Con una lectura fallida se sigue protegiendo lo que había en el almacén. Con una escritura pendiente se conserva el régimen de reintentos anterior.

## Capítulo 1 · Pisadas sobre el relieve

Se conservan las coordenadas de Blender, los 36 m de alcance y el centímetro de altura de referencia. Cada sección de la suela mide el terreno a ambos lados y a lo largo de la marcha. En la prueba anterior 741 esquinas superaban los 0,06 studs sobre el suelo. Las 6 252 quedan ahora entre 0,023 y 0,049. **A confirmar** en pantalla la lectura de las estrías al bajar la vaguada.

## Capítulo 1 · Recursos por escena

Los índices de Blender guardan el módulo de origen y el nombre local de cada sección. Los datos comprimidos siguen en el mismo lugar. El importador los abre al construir el recurso. La prueba descarta dependencias dentro de las páginas y descomprime los bloques completos. Las cuatro páginas de pavimento ya estaban fuera del arranque habitual. **A confirmar** en Roblox el tiempo de entrada y el uso de memoria. La prueba mide módulos ejecutados, sin inferir una reducción de descarga.

## Capítulo 1 · El apoyo de Vigilia

La muñeca salía por la derecha al plantar la mano en el segundo diez. La cámara sigue el descenso hasta la calle y deja que sean los dedos los que terminen el paso. Al regresar al borde sube lo suficiente para reunir el avatar, las ocho muñecas y el pozo. En vertical se amplía el encuadre hasta una proporción de 2 a 5. Los cinco cortes y la duración se mantienen. **A confirmar** en Studio las distancias, el ángulo de campo y la lectura de los dedos con los dos niveles de detalle. Los renders locales se hicieron con cámara, mallas y huesos del juego en Cycles, con iluminación de prueba.

## Capítulo 1 · Ciudad de piezas nativas

Se mantiene la ciudad de veinte anillos sin mallas editables. La superficie del pavimento coincide con la de apoyo de las manos. A 86 studs del primer apoyo derecho o menos se detallan las caras visibles desde la calle con los colores de la fuente. El total pasa de 4 595 a 4 951 piezas. **A confirmar** el coste en móvil del radio y del reparto en tandas de unos 3 ms (no están en el anexo).

## Capítulo 1 · Atlas de Vigilia

El segundo nivel de detalle conserva los 42 huesos y las coordenadas UV del FBX como puntos de muestreo. Solo se emplea si la API de mallas funciona y falla la reserva o escritura de la imagen. El recorrido y el montaje permanecen iguales. **A confirmar** en hardware la transición de color entre la dentadura y la encía.

## Capítulo 1 · Carga de la ciudad

La carga detallada empieza en la misma posición de la pradera. Si tarda más de dos segundos y el viajero ya pasa por x = 255, se prepara también la alternativa. Desde x = 300 se permite siempre ese respaldo. Al completarse una se descarta la otra, incluso cuando llega tarde la respuesta de la API. Se conserva el umbral de revelado después de x = 308. **A confirmar** los márgenes de precarga en un móvil de gama baja (no están en el anexo).

## Capítulo 1 · Créditos

Al recibir el estado final se conserva el último fotograma. Solo después de que el fundido alcance negro se retiran la ciudad, Vigilia, las capas locales y el cielo. El texto, los tiempos del título y la opción de regreso conservan su secuencia. **A confirmar** en Studio que el perfilador muestre la liberación de la memoria gráfica durante los créditos.

## Capítulo 1 · Pistas en la carretera

En el eje de la calzada, a la velocidad normal, el segundo punto del puente queda al alcance menos de un segundo. Los ojos deben permanecer cerrados al menos 1,2 s. Se anticipa la indicación de parar junto a los remaches por dos cierres de ojos (no está en el anexo). Se mantiene la validación de posición al principio y al final. El aviso de la banca puede repetirse si se pierde la salida. **A confirmar** el texto en la segunda vuelta, la lectura del teléfono sin sonido y el margen al caminar por el carril izquierdo.

## Capítulo 1 · Contraste de los subtítulos

La tinta de los controles se prolonga detrás del texto con 21 % de transparencia. El tamaño sigue `TextBounds` para dejar visible el resto de la escena. En Lune las medidas se inyectan durante la prueba. **A confirmar** en Roblox la composición real de la tipografía en móvil y televisión.

## Capítulo 1 · Pérdida de alcance

Se conserva la validación del servidor en los dos extremos del gesto. Al alejarse se retira la barra de progreso. Si se vuelve a tiempo, la barra recupera el tiempo transcurrido. Desconectar el mando que sostiene el cierre o abrir el chat cancela el gesto voluntario. El embarque conserva los ojos cerrados. **A confirmar** el umbral de retorno del stick a 0,4 (no está en el anexo).

## Capítulo 1 · Despertador y sedán

Con la óptica anterior, al pulsar el despertador una esquina de su pantalla quedaba por debajo del cuadro horizontal. En vertical muy estrecha quedaban fuera el extremo del llavero en la toma fija y el centro de la mano izquierda en el segundo arranque. Se ajustan el punto de atención y la lente del dormitorio y se amplía la óptica del sedán solo por debajo de 0,65 de proporción. **A confirmar** los márgenes sobre los paquetes de avatar y las fuentes de Blender en Studio. Se mantienen la duración y los contactos.

## Capítulo 1 · Paso por la valla

Al salir por la abertura derecha puede faltar la muestra contigua a la valla. El servidor une dos posiciones válidas a una distancia horizontal de hasta dos segundos de marcha y comprueba dónde cruzan el plano de los postes. Nunca amplía la abertura por ese cálculo. **A confirmar** el margen de distancia con replicación lenta (no está en el anexo).

## Capítulo 1 · Atajos de ensayo

La selección de escena existe solo en el servidor de Studio y se lee al montar el mapa. Se conservan los cuatro inicios finales y se añaden carro, parada, mesa, espejo, puente y carrera. Cada acceso reconstruye los hitos obligatorios anteriores. El espejo es opcional y queda por recuperar. **A confirmar** en Studio el primer plano al aparecer junto a la manija o la banca. La llegada jugable desde el dormitorio no ha cambiado de lugar.

## Capítulo 1 · Parpadeo durante la carrera

El aviso y la zona de reparación conservan su posición. Una pulsación que comenzó antes del aviso puede seguir sin levantar el dedo. Tanto el indicador como la orden al servidor empiezan al entrar en la zona. Se mantiene el requisito de 1,2 segundos y la validación de la posición al soltar. **A confirmar** en teléfono con latencia el margen para completar el gesto tras esquivar el vehículo.

## Capítulo 1 · Pistas del descanso

Se conserva la primera llamada. El segundo timbre sigue disponible para quien aún puede contestar. Si ya contestó, se menciona la sombra de la mesa 3. Si ya apareció el barco, se usa el nombre del letrero de la ventanilla. El regreso por la nube también orienta al jugador. **A confirmar** la lectura de las pistas con el sonido apagado y el tiempo que se tarda en ubicar la caseta desde la carretera.

## Capítulo 1 · El agarre

La rotura conserva las ocho pulsaciones, los seis segundos y el orden original. El cambio de color se acompaña del nombre de la mano y de la cuenta de apoyos confirmados. El tiempo redondea hacia arriba para no mostrar cero mientras se puede actuar. **A confirmar** la lectura del indicador en pantalla pequeña mientras se usan ambos pulgares.

## Capítulo 1 · Copia para Studio

La entrega local separa el juego de los originales de Blender. El HTML incluye el código del selector y su propia ilustración de la ruta 07. Los acertijos se despliegan a petición de quien presenta. El comando usa Python 3 sin paquetes adicionales y comprueba el archivo antes de sustituir una entrega anterior. El ZIP se queda en `dist/` fuera de Git. Las texturas y los sonidos identificados por Roblox conservan sus permisos y sus requisitos de conexión.
