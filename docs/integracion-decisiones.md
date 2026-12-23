# Integración de Objetos Perdidos

## Origen del contenido

- La etiqueta `v1.0.0` apunta a `0254b5b`, la versión de Luau antes de la separación. Se conserva tal cual.
- `v2.0.0` y la base de GitLab coinciden en `1006a3c`. Esta es la base de TypeScript para ambos places, con los modos normal y difícil.
- El capítulo de exploración tiene su propio historial a partir de `0254b5b`. La referencia de esta integración es `feat/mundo-de-suenos` en `c2ae6e7`. La etiqueta antigua por sí sola no contiene el capítulo.

## Criterios

- Un único proyecto roblox-ts, con el mismo vestíbulo y el mismo place de juego. El grupo elige el recorrido al salir del vestíbulo. La elección se fija al entrar en el servidor reservado.
- El capítulo 1 usa el álbum compartido de la partida y termina al abrir la casa. Normal conserva sus tres finales y difícil su ciclo de caza y reintento. Los hallazgos del capítulo no otorgan recompensas de supervivencia ni cambian los requisitos del archivo persistente.
- Los nombres y descripciones de objetos, Eco, los pijamas, el mobiliario, los controles y el audio se comparten. Se conservan los identificadores de Roblox, los atlas, los 27 fragmentos y las claves de guardado.
- Los valores de exploración proceden del capítulo de Luau en `c2ae6e7`. La referencia para las pistas de la casa y las 3:17 es el apartado 16 de [diseño](diseno-loop.md).
- El capítulo se ofrece primero en el vestíbulo y en Studio. El atributo `StudioMode` permite elegir `normal` o `hard` antes de jugar. Se conserva el inicio en normal de un acceso directo publicado sin datos de viaje. Esta elección sustituye el respaldo anterior de Studio.
- A confirmar en Studio, Eco habla a 60 studs de la puerta para dar tiempo a leer su frase al subir por la pasarela.
- Las ocho notas del álbum proceden de `common/shared/Fragments.ts`. Mantienen su orden incluso con entregas en grupo. La advertencia sobre la novena cosa, la placa 204, la piscina cerrada en 1996 y la voz de Eco enlazan el recorrido con los textos de supervivencia.
- El cierre es individual. La música se desvanece al acercarse a la casa. El efecto de la puerta respeta el volumen de efectos y los tres niveles permanecen al seguir explorando. La página Audio y sus subtítulos son locales a cada jugador.
