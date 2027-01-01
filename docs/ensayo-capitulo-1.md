# Cinco minutos más · Capítulo 1

**Primera partida.** Abre `game.rbxlx` en Roblox Studio y pulsa **Play**. Si partes del código, [compila el juego](../README.md#desarrollo) primero. El escenario aparece al iniciar la partida. La alarma y la mano se mueven solas. Al cabo de 17 segundos recuperas el control frente al sedán.

El capítulo incluye un atropello en primera persona, una persecución y cambios rápidos de luz. Para suavizar el movimiento, activa **Reducir movimiento** en Roblox. El ajuste estabiliza la marcha y ralentiza el cambio de luz. Las escenas narrativas siguen presentes.

## Jugar sin conocer las soluciones

Camina con **WASD**, con el stick izquierdo o con el control táctil. Para mirar, mueve el ratón, usa el stick derecho o arrastra sobre el escenario. Acércate a las cosas que reconoces y fíjate en lo que falta en cada sombra.

| Acción | Teclado | Mando | Pantalla |
| --- | --- | --- | --- |
| Interactuar | E | X | Tocar la acción |
| Segunda opción | R | Y | Tocar la segunda acción |
| Cerrar los ojos | Mantener F | Mantener LT | Mantener el botón |
| Completar el gesto automáticamente | C | B | Un toque |
| Correr | E o Mayús izquierda | X | Correr |

Al recuperar un objeto, espera a que aparezca **Soltar**. La barra tarda 1,2 segundos en llenarse. Si dice **Fuera de alcance**, vuelve a la sombra. **Un toque** completa el gesto por ti y también requiere permanecer en la zona.

## Preparar una demostración

Si tienes el paquete de Studio, extrae el ZIP y abre **Guia.html** en tu navegador. En **Ensaya una escena**, elige el punto y pulsa **Copiar comando**. Si el navegador bloquea el portapapeles, copia el texto seleccionado. La guía se abre sin conexión. Roblox puede necesitar internet para cargar los recursos del juego.

Para conservar la sorpresa, empieza en el dormitorio. Si necesitas enseñar el juego en poco tiempo, muestra el despertar y el carro, salta a **carrera** y termina en **pradera**. La pradera permite descubrir el final a pie.

1. Detén **Play**. Abre la barra de comandos de Studio.
2. Copia [probar-final.luau](../tools/probar-final.luau) y sustituye la línea `local inicio = "pradera"` por la entrada que quieras.
3. Ejecuta el bloque completo y pulsa **Play**. Para cambiar de escena, vuelve a detener la partida.

| Línea de selección | Qué comprobar |
| --- | --- |
| `local inicio = nil` | Retira el atajo. La partida vuelve a empezar en el dormitorio. |
| `local inicio = "carro"` | El alcance de la manija, la búsqueda y el contacto con las llaves. |
| `local inicio = "parada"` | La banca, el claxon y la recuperación del control. |
| `local inicio = "mesa"` | La cabina, las pistas y el sello. |
| `local inicio = "espejo"` | El reflejo y la curva del accidente. |
| `local inicio = "puente"` | Los dos tramos de asfalto. |
| `local inicio = "carrera"` | Las esquivas, el parpadeo en marcha y el tropiezo. |
| `local inicio = "escalera"` | La subida desde el pie del muro y la pausa. |
| `local inicio = "rotura"` | Pulsa **Continuar** en el primer descanso para probar el agarre. |
| `local inicio = "pradera"` | La casa, las huellas y la valla. |
| `local inicio = "mirador"` | La última cuesta, el encuadre y los créditos. |

La selección solo se usa en Studio. Los accesos reconstruyen el progreso necesario para continuar. Antes de guardar la copia que vas a presentar, quita el atajo con `nil` sin comillas. En Studio, el viaje de vuelta al vestíbulo muestra el aviso de reintento. El traslado real requiere ambos lugares publicados.

<details>
<summary><strong>Resolver un punto concreto del recorrido</strong> · Contiene pistas del final</summary>

1. **Sedán.** Acércate a la puerta del conductor. Sube, espera a que termine la búsqueda y cierra los ojos. Sigue por la carretera cuando el motor falle.
2. **Parada.** Siéntate. Cuando aparezca el aviso, pulsa una vez para cerrar los ojos. Avanza al aparecer la acción. Tras recuperar el equilibrio, toma el desvío de la izquierda.
3. **Descanso.** Contesta la llamada o lee el recibo. Recupera el barco en la mesa 3 y entrégalo en Objetos Perdidos. Espera a que suba la pluma.
4. **Curva y puente.** Puedes recuperar el espejo y girarlo para encontrar el paso a la izquierda. En el puente, detente en la primera junta y luego junto a los remaches de la derecha. Recupera cada tramo por separado.
5. **Carrera.** Pulsa **Correr** una vez y dirige al personaje. Esquiva el carro. Cuando recibas la señal, cierra los ojos sin dejar de correr. La barrera deja libre el carril opuesto. Si tropiezas, pulsa la acción principal cinco veces. Tras dos fallos, **Más distancia** concede ventaja y reduce la cuenta a tres.
6. **Escalera.** En la rotura espera a que aparezcan los botones. Alterna ocho apoyos, primero el izquierdo. Usa **E y R**, **X e Y** o los dos botones en pantalla. Si caes, elige **Continuar** en el descanso.
7. **El otro lado.** Baja hacia las pisadas, cruza la abertura de la valla derecha y retoma el rastro. Sigue hasta el borde y deja que termine la última toma.

</details>

## Antes de presentar

- Haz una pasada con el avatar elegido y comprueba las manos, la ropa y los accesorios. Ensaya el cambio de orientación del teléfono durante el parpadeo.
- Comprueba la carga del sedán, el relieve y las nubes con la cuenta que usará la presentación. Las mallas y los audios de Roblox dependen de los permisos de los recursos.
- Consulta las [pruebas en Studio](cinco-minutos-progreso.md#recorrido-para-validar-en-studio), la [comparación con Blender](../mapas/capitulo-1/README.md#comprobar-el-recorrido-y-las-animaciones) y la [bitácora de validación](pulido-concurso-progreso.md).
