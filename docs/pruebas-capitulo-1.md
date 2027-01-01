# Objetos Perdidos · Pruebas del recorrido anterior

> Para jugar o mostrar el capítulo actual, abre la [guía de Cinco minutos más](ensayo-capitulo-1.md). Este documento corresponde a las pruebas del álbum y los mapas de Vigilia.

Con [Lunarc](../README.md#instalar-en-linux) instalado, ejecuta `npm ci` y `npm run build`. Abre `game.rbxlx` en Studio y pulsa **Play**. Si habías seleccionado supervivencia, antes de Play escribe `workspace:SetAttribute("StudioMode", "dream")` en la barra de comandos. La geometría se crea al arrancar el servidor. El vestíbulo usa otro archivo y los viajes entre ambos places solo funcionan en Roblox publicado.

Para repetir un recorrido, asigna `mapId: 2` y `variant: 0` en el bloque `DREAM` de [Config.ts](../src/game/shared/Config.ts). Compila de nuevo y abre el archivo generado. Con Rojo también puedes sincronizar el place antes de pulsar Play. Para volver al sorteo, restablece las dos líneas originales con `undefined`. El plano que eligió el servidor aparece en **Output**. En esta rama, el ejemplo debe mostrar `[Dream] Mapa 002 · Vigilia`.

## Elección en el vestíbulo

En `lobby.rbxlx`, pulsa **Play** y cruza hasta la cama de la parada 07. Abre **Elegir destino** y prueba las tres pestañas. Comprueba que solo las de supervivencia muestran modificadores y que puedes cerrar el billete sin viajar. En Studio, **Jugar en solitario** debe mostrar el aviso de publicación. [Prueba del vestíbulo](lobby-individual-progreso.md).

En `game.rbxlx`, el atributo `StudioMode` admite también `normal` y `hard`. Detén Play antes de cambiarlo. En supervivencia, C debe abrir la colección y deben aparecer las herramientas. En el capítulo, C debe abrir el álbum de exploración.

## Primera vuelta sin soluciones

Si invitas a alguien a jugar por primera vez, deja que elija su ruta antes de enseñarle esta lista. La [prueba desde seis perspectivas](prueba-jugadores-vigilia.md) propone qué observar y cómo preguntar qué recuerda al día siguiente.

- Al despertar, comprueba si ves el tendedero, la escalera y la casa. Lee la nota sobre la mesa con E, X en mando o tocando la tarjeta.
- A la derecha de la mesa, usa la cámara roja de **PRUEBA**. Acércate y sal del visor dos veces. Debes conservar la posición, el control de la cámara y el contador de fotos de las dos series.
- Elige una entrada. Antes de cruzarla, intenta adivinar qué hay detrás. Regresa por el mismo sitio. Comprueba que el álbum dibuje lo recorrido.
- Abre el álbum con C, cruceta arriba o el botón Álbum. La pista de la sala cambia a medida que avanza el grupo.
- Busca una de las cámaras de los desvíos. En Caminos, intenta regresar allí cuando vuelvas al Campo. Comprueba si distingues la foto familiar de la copia que colgaste.
- Desde el borde de la carretera, salta hacia las nubes. Debes volver a la mesa y conservar los hallazgos.
- Repite en el mapa 119, variante 1, con el sonido apagado. Comprueba si aún puedes orientarte.

## Comparar el estilo y la visibilidad

Prueba primero con **Álbum → Ajustes → Luz de día** en Media. Mantén fijo el brillo de la pantalla.

1. Desde la mesa, encuadra a Eco a contraluz. En **Álbum → Ajustes → Filtro de sueño**, compara Foto, Suave, VHS 99 y Apagado. Cierra el álbum entre cambios. Comprueba las costuras de Eco, el cielo, los negros y los brillos del visor. Las líneas de la cinta deben quedar detrás del texto.
2. Repite con gráficos bajos y altos. Al cambiar de sala debe conservarse el filtro elegido. Comprueba los blancos junto a la Piscina y los párpados de las setas en el invernadero. Los avisos y los números deben seguir legibles.
3. Mira hacia el horizonte desde el acantilado y desde la casa. No deben verse otros escenarios, carteles o luces. Cruza una puerta de ida y vuelta. Las cosas que estaban allí deben seguir en su sitio. En dos clientes, comprobad que uno pueda seguir viendo el Campo mientras el otro mira el Parque.
4. Si las mallas editables están disponibles, compara la silueta al llegar y tras unos segundos. Las alas, la ropa y las facciones deben mantenerse en su sitio. Si el dispositivo usa la versión de piezas, comprueba que los ojos sigan al visor y que las dos pruebas se puedan terminar.
5. En el letrero de la carretera, compara Media, Baja y Alta sin girar la cámara. Deben distinguirse el horizonte, las sombras entre las nubes y la malla de la valla. En la casa, comprueba que se vean las franjas de madera de la pasarela. En la Piscina, busca las juntas junto a las ventanas. En la Playa, sigue el haz del faro contra el techo.
6. Con dos clientes, elige Baja y Apagado solo en uno. Pasa por el Parque y la Terminal. Allí debe conservarse la luz propia de cada sala. Al volver al Campo, también después de los créditos, el primer cliente debe mantener Baja y el segundo, Media. Prueba con móvil y monitor.

<details>
<summary>Ruta de principio a fin para el mapa 002, variante 0. Contiene soluciones.</summary>

1. Cruza las sábanas hasta el Pasillo 204. Abre la puerta que proyecta la sombra de la ropa y despega la esquina de la foto del papel pintado.
2. Atraviesa el armario de toallas. En la Piscina, mira desde la punta del trampolín, baja al fondo y levanta la otra esquina junto a la almohada.
3. Abre la pestaña Foto y selecciona **Atravesar la foto**. Sal por la puerta del cuarto. Devuelve la foto en la mesa. Comprueba que haya una segunda almohada en el tendedero. A la izquierda de la mesa, pasa por el arco de la pradera. Camina cuando el Vigía pliegue las alas y detente en cuanto empiecen a abrirse. Comprueba que al terminar aparezca la pluma en la tira de prueba de la cámara.
4. Vuelve al Pasillo. Pasa el biombo y sigue al Parque. Siéntate en el columpio cuya sombra se mueve. Recoge el reloj junto a la raíz que señala. Entra en el invernadero, pide la canción en el atril y espera las cuatro notas. Repítelas con las setas numeradas y comprueba que obtienes el pétalo.
5. Por el refugio de madera se llega a la Galería. En la joyería, quédate quieto sobre las huellas algo más de un segundo. Sigue al reflejo hasta el anillo.
6. Cruza los espejos del probador hacia la Terminal. Examina la sombra junto al autobús. Lee el número del billete y abre la maleta con la misma etiqueta en la cinta de equipajes. Sube al autobús y recoge la medalla en el asiento del sobre.
7. La puerta del fondo del autobús da a la Playa. Activa el faro, pisa las dos manchas de luz por orden y recoge la brújula en la tercera parada. La aguja señala la salida hacia el Campo.
8. Cruza el cortavientos para llegar al Salón. Siéntate en la silla rosa y recoge la caja de música bajo el mantel.
9. Pasa bajo la mesa gigante rumbo a la Escuela. Pisa el 3, que las huellas evitan, y mira en el pupitre abierto. En la variante 1 la casilla es el 7.
10. Regresa por la puerta de la rayuela y la Piscina o usa la foto y sal del dormitorio. Entrega los objetos en el Campo. Debe haber **7 de 8** en la mesa. En Objetos lee las siete notas y la advertencia sobre la novena cosa.
11. Atraviesa la foto y busca la llave en la cama adicional. Explora la abertura de la pared y mira por el cristal. La ventana es opcional.
12. Sal por la puerta de siempre, entrega la llave y sigue la pasarela blanca hasta la casa. Comprueba que se apaguen el viento y la música. Escucha los pasos sobre madera, lee la frase de Eco y busca el 204 en la casa.
13. Abre la puerta. Debes cruzar el umbral, ver luz y luego «Fin del capítulo 1». Elige **Seguir explorando** para volver al Campo con los ocho objetos entregados.

**Ruta con cámara.** En otra partida, omite la pradera y la canción. Visita los ocho desvíos y vuelve a mirar la escena tras cada foto. Repite una cámara para comprobar que el contador solo sube una vez. Las fotos del Pasillo, Escuela, Galería y Terminal dan la pluma. Las de Piscina, Parque, Salón y Playa dan el pétalo. Deja una cámara para después de la séptima entrega. Con una sola señal la cama sigue sin llave y el álbum te orienta hacia lo que falta. Saca la última foto y vuelve al cuarto. Busca la llave y cuenta las copias en el cuarto oscuro. También puedes combinar una serie completa con el encuentro de la otra señal.

**La costura** cambia incluso con el mapa fijo. Localiza una pantufla que cuelga de un hilo rosa. Cruza y mira hacia atrás. Comprueba que tu doble lleva tu pijama, que el hilo llega hasta la puerta y que sigues controlando la cámara. En Caminos debe quedar cosido solo ese enlace. Si otra persona cruza de vuelta, la vista breve le corresponde a ella y el Recuerdo queda para todos. Se puede llegar al desenlace sin hacerlo.

**La última cámara** se puede reservar hasta que la casa esté abierta. Comprueba que su letrero persiste en Foto. Completa las dos series, cuelga una copia y mira la novena foto en el cuarto oscuro. Prueba también sin mirarla. Al abrir la casa, compara la mesa, la silueta y la foto en ambos casos. Al volver a explorar, los controles y el filtro deben recuperarse.

</details>

## Prueba de escucha

Usa el mapa 002 y la variante 0. Haz una pasada con auriculares y otra con el altavoz de un móvil. En **Álbum → Ajustes**, los botones cambian el nivel de cada canal en pasos de 25 %. **Restablecer** devuelve los tres al 100 %.

1. Acércate al tendedero. El vals debe llegar desde las sábanas una sola vez. Quédate quieto diez segundos, aléjate unos 30 studs y regresa. Debe volver a sonar. Al cruzar, escucha si distingues el vals sobre el zumbido y si la puerta de llegada guarda silencio.
2. Pasa del Pasillo a la Piscina. Debe quedar el goteo, sin vals. Vuelve por el mismo armario y comprueba que la melodía continúe. Repite deprisa para descartar dos valses superpuestos.
3. En el Parque busca los dos clics que acompañan a los latidos del reloj. Al recogerlo, la raíz debe quedar en silencio. En la Galería detente en las huellas y cuenta cinco pasos más. En la Playa compara la arena con el agua.
4. Silencia **Efectos y pistas** y activa **Subtítulos de pistas**. Al girar con el marco a un lado, el texto debe cambiar de dirección sin bajar la música. Cambia de sala y comprueba que los ajustes se conserven. Restablece el volumen.
5. Pide a otra persona que recoja un objeto lejos de ti. La novedad llega al álbum sin que suene una recogida junto a tu oído. Comparad los niveles de ambos clientes después de cambiar solo uno.
6. En la subida final, vuelve a bajar antes de llegar a la casa. Deben regresar el viento y la música. Sube de nuevo. Escucha los pasos sobre madera, el giro de la puerta y el silencio de los créditos. **Seguir explorando** recupera el ambiente del Campo con tus ajustes.

Haz una pasada por la pradera y el invernadero sin sonido. El aviso de las alas y los cuatro números deben bastar para completar ambas pruebas. Al recuperar el sonido, compara cada número con la nota que suena.

Si falta un sonido, busca `[Dream/Audio]` en **Output**. El aviso indica el nombre, el ID y el estado que devolvió Roblox al precargarlo. Comprueba el permiso del recurso para la experiencia de prueba y repite con buena conexión. El cruce funciona aunque falle la descarga. Los [archivos e IDs del proyecto](../assets/audio/README.md) se conservan.

Para comprobar las órdenes de reproducción fuera de Studio, ejecuta `lunarc test --filter audio`. La prueba simula el reloj y la carga de recursos. Los permisos, la acústica y la posición que se oye en cada dispositivo requieren una prueba en Roblox.

## En grupo y en dispositivos

- En Studio usa **Server & Clients** con dos clientes. Repartid las dos esquinas. Si alguien sale, la otra persona debe conservar las dos. Pulsar a la vez sobre un objeto cuenta una sola vez.
- Entrad por el mismo paso a la vez. Debéis poder separaros sin empujones. Una vista, un viaje por la foto o los créditos de un jugador dejan a los demás en su propio sitio.
- Jugad una canción mientras alguien completa las fotos del pétalo. El intento que ya estaba en marcha debe poder terminar. Repetid en silencio, abriendo el álbum durante la segunda nota. Al cerrarlo, hay que poder ver la secuencia completa.
- Dejad a una persona en el invernadero. Desde el Campo, comprobad su nombre en Caminos y su silueta en la copia del Parque. Cruzad juntos. Debéis aparecer junto al trípode. Si quien hizo la foto se va, comprobad que su firma persiste y su silueta desaparece.
- Dejad a cinco en el dormitorio y entrad con la última persona sin audio. Debe leer la invitación, encontrar cinco nombres en Caminos y ver la cuenta junto al botón de la foto familiar. Si alguien sale, debe cambiar el número sin perder la selección en mando.
- Si hay seis clientes, comprobad las seis posiciones al despertar, tras la foto familiar, al regresar y al compartir un negativo. Nadie debería tener que mover a otro para leer la nota.
- Comprobad el mapa en móvil y con mando. Cambiad de página con LB y RB, desplazad la lista de objetos y cerrad con B. En un primer plano, probad Volver, B o Espacio.
- En una experiencia de prueba publicada, abrid dos billetes en la misma cama y elegid distintos destinos. Comprobad que cada persona viaja a su propio servidor y que puede volver al vestíbulo por separado.
- Con conexión lenta, un destino que tarde demasiado debe devolver el control. Aléjate de la puerta y vuelve a probarla. Revisa movimiento, cámara, sonido y tiempo de carga en dispositivos reales.
