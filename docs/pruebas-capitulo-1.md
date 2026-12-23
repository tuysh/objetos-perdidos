# Objetos Perdidos · Prueba del capítulo 1

Abre `game.rbxlx` en Studio y pulsa **Play**. La geometría se crea al arrancar el servidor. El vestíbulo usa otro archivo y los viajes entre ambos places solo funcionan en Roblox publicado.

Para repetir una partida, configura `mapId = 2` y `variant = 0` en `ReplicatedStorage.Shared.Config.DREAM` antes de iniciar Play. En el repositorio están en [Config.luau](../src/game/shared/Config.luau). Para volver al sorteo, deja ambos campos en `nil`.

## Primera vuelta sin soluciones

- Al despertar, comprueba si ves el tendedero, la escalera y la casa. Lee la nota sobre la mesa con E, X en mando o tocando la tarjeta.
- Elige una entrada. Antes de cruzarla, intenta adivinar qué hay detrás. Regresa por el mismo sitio. Comprueba que el álbum dibuje lo recorrido.
- Abre el álbum con C, cruceta arriba o el botón Álbum. La pista de la sala cambia a medida que avanza el grupo.
- Desde el borde de la carretera, salta hacia las nubes. Debes volver a la mesa y conservar los hallazgos.
- Repite en el mapa 119, variante 1, con el sonido apagado. Comprueba si aún puedes orientarte.

<details>
<summary>Ruta de principio a fin para el mapa 002, variante 0. Contiene soluciones.</summary>

1. Cruza las sábanas hasta el Pasillo 204. Abre la puerta que proyecta la sombra de la ropa y despega la esquina de la foto del papel pintado.
2. Atraviesa el armario de toallas. En la Piscina, mira desde la punta del trampolín, baja al fondo y levanta la otra esquina junto a la almohada.
3. Abre la pestaña Foto y selecciona **Atravesar la foto**. Sal por la puerta del cuarto. Devuelve la foto en la mesa. Comprueba que haya una segunda almohada en el tendedero.
4. Vuelve al Pasillo. Pasa el biombo y sigue al Parque. Siéntate en el columpio cuya sombra se mueve. Recoge el reloj junto a la raíz que señala.
5. Por el refugio de madera se llega a la Galería. En la joyería, quédate quieto sobre las huellas algo más de un segundo. Sigue al reflejo hasta el anillo.
6. Sigue hacia la Terminal. Examina la sombra junto al autobús y sube por una de sus puertas. Recoge la medalla en el asiento del sobre.
7. La puerta del fondo del autobús da a la Playa. Acércate al faro, sigue el haz y recoge la brújula en la arena. La aguja señala la salida hacia el Campo.
8. Cruza el cortavientos para llegar al Salón. Siéntate en la silla rosa y recoge la caja de música bajo el mantel.
9. Pasa bajo la mesa gigante rumbo a la Escuela. Pisa el 3, que las huellas evitan, y mira en el pupitre abierto. En la variante 1 la casilla es el 7.
10. Regresa por la puerta de la rayuela y la Piscina o usa la foto y sal del dormitorio. Entrega los objetos en el Campo. Debe haber **7 de 8** en la mesa.
11. Atraviesa la foto y busca la llave en la cama adicional. Explora la abertura de la pared y mira por el cristal. La ventana es opcional.
12. Sal por la puerta de siempre, entrega la llave y sigue la pasarela blanca hasta la casa. Comprueba que la música se apague y se oigan los pasos sobre madera.
13. Abre la puerta. Debes cruzar el umbral, ver luz y luego «Fin del capítulo 1». Elige **Seguir explorando** para volver al Campo con los ocho objetos entregados.

El cruce con hilo rosa varía incluso con el mapa fijo. Atraviésalo en ambos sentidos para abrir la pestaña Recuerdo. El desenlace se puede alcanzar sin hacerlo.

</details>

## En grupo y en dispositivos

- En Studio usa **Server & Clients** con dos clientes. Repartid las dos esquinas. Si alguien sale, la otra persona debe conservar las dos. Pulsar a la vez sobre un objeto cuenta una sola vez.
- Entrad por el mismo paso a la vez. Debéis poder separaros sin empujones. Una vista, un viaje por la foto o los créditos de un jugador dejan a los demás en su propio sitio.
- Comprobad el mapa en móvil y con mando. Cambiad de página con LB y RB, desplazad la lista de objetos y cerrad con B. En un primer plano, probad Volver, B o Espacio.
- En una experiencia de prueba publicada, entrad dos personas al cuarto de seis. Comprobad el número de camas y de soñadores desde la ventana. Al terminar, probad regresar al vestíbulo.
- Con conexión lenta, un destino que tarde demasiado debe devolver el control. Aléjate de la puerta y vuelve a probarla. Revisa movimiento, cámara, sonido y tiempo de carga en dispositivos reales.
