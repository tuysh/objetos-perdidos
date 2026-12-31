# Dirección de arte: que no parezca Roblox

Este documento cubre los dos places de Roblox. Para modelar el capítulo en Blender sigue la [nueva dirección de los escenarios 3D](direccion-dreamcore-decisiones.md). La historia está en `docs/lore.md` y el loop en `docs/diseno-loop.md`.

**Una foto de infancia de 1999.** Recuerdas el cuarto en bloques de color. Al ampliar la foto descubres que la margarita tiene párpados y te mira. Ese cambio de precisión entre el lugar y lo que vive en él es la identidad de _Objetos Perdidos_.

---

## 1. Pilares

1. **Detalle selectivo.** Conserva las siluetas low-poly en terreno, arquitectura, juguetes y avatares. En el centro de la escena combina facetas con curvas, capas y materiales que reaccionen a la luz. Una forma demasiado real dentro de un recuerdo sencillo es inquietante.
2. **Dreamcore.** Pastel sobresaturado de día, azul casi negro de noche. Objetos fuera de lugar, letreros que casi tienen sentido, luz demasiado blanda.
3. **Lo tierno rebota, lo raro tiembla, lo malo se mueve mal.** Así se anima todo (ver §5).
4. **Todo suena.** Cada acción tiene su sonido; nada usa sonidos de Roblox cuando hay uno propio.
5. **Se juega igual con mando, teclado o pantalla táctil.** Sin cursor, con un botón para cerrar siempre en el mismo sitio (ver §8).

---

## 2. Paleta

Los colores viven en `src/common/shared/Theme.ts` (`Colors`). No escribas `Color3` sueltos en la interfaz: usa el tema.

| Nombre     | RGB           | Uso                                       |
| :--------- | :------------ | :---------------------------------------- |
| `paper`    | 252, 246, 236 | papel de los paneles, notas, globos       |
| `ink`      | 60, 44, 56    | texto sobre papel, contornos              |
| `inkSoft`  | 122, 100, 116 | texto secundario                          |
| `pink`     | 255, 170, 200 | algodón: barras de título, acentos suaves |
| `rose`     | 230, 90, 140  | acento fuerte: botón principal, selección |
| `lavender` | 206, 196, 240 | segundo acento, noche amable              |
| `mint`     | 170, 230, 210 | "sí", comprar, listo                      |
| `butter`   | 255, 222, 130 | Sol, monedas, objetos perdidos            |
| `sky`      | 190, 214, 245 | información, mapa                         |
| `peach`    | 255, 200, 170 | atardecer, avisos                         |
| `night`    | 20, 22, 48    | fondo de pantallas de noche               |
| `plum`     | 44, 30, 54    | sombras de la interfaz                    |
| `blood`    | 190, 20, 30   | el hijo, la muerte, la Luna roja          |

El campo: verde menta intenso en los valles (122, 200, 132) que sube a verde limón pálido en las cimas (196, 236, 156), con manchones rosa y lavanda donde hay flores.

---

## 3. Tipografía

Las fuentes están en `Fonts` (`src/common/shared/Theme.ts`). **Prohibidas:** Gotham, Builder Sans, Fredoka One y Source Sans: son las de la interfaz de Roblox y de mil simuladores.

| Rol                 | Fuente                              | Dónde                                          |
| :------------------ | :---------------------------------- | :--------------------------------------------- |
| `title`             | Josefin Sans Bold                   | títulos, nombres, NOCHE N                      |
| `body` / `bodyBold` | Nunito                              | todo lo que se lee (se lee bien en la tele)    |
| `hand`              | Patrick Hand                        | Sol, Eco, notas, la carta                      |
| `typewriter`        | Special Elite (máquina de escribir) | avisos del sistema, muerte, letreros liminales |
| `pixel`             | Press Start 2P                      | la cinta VHS, contadores                       |

Tamaños mínimos: 16 px en pantalla de PC; en consola todo sube ×1.25 (`GuiService:IsTenFootInterface()`).

---

## 4. Formas y materiales

- **Siluetas exageradas.** Lo tierno es chibi (cabeza grande, extremidades cortas). Lo inquietante es demasiado alto, demasiado flaco o con algo de más.
- **Para el fondo y los objetos pequeños** usa pocos lados. Como orientación, 4–8 para cilindros, 8 o 20 caras para "esferas" (`LowPoly.blob`), cajas con bisel (`LowPoly.bevelBox`).
- **Materiales:** `SmoothPlastic` (base), `Fabric` (telas, ropa), `Wood` (madera clara), `Neon` solo para luces y ojos, `Glass` para vidrio. Nada de `Metal` brillante salvo detalles chicos.
- **Color por cara:** variaciones de ±4 % de brillo entre triángulos vecinos para que se note el facetado.

### Cómo componer el capítulo 1

- **Desde la entrada.** Se tiene que poder dibujar la escena de memoria. Una silueta dominante, una segunda ruta visible y aire entre ambas. El Campo se reconoce por el tejado rojo y la línea de la valla. Una abertura con luz lateral invita a entrar. La costura blanca sigue reservada para los cambios de lugar.
- **A media distancia.** Usa un objeto cotidiano en serie y rompe una regla. Una fila de taquillas idénticas deja escapar hierba por una rendija. Los fluorescentes continúan donde se acaba el techo. Deja espacio para que dos personas pasen a la vez. Amplía lo que se puede pisar sin estirar los muebles ni el alcance de las manos.
- **De cerca.** Gasta detalle donde se detiene la mirada. Porcelana fría, tela mate, pliegues superpuestos, costuras, fibras, el brillo húmedo de una córnea. Se admiten elipsoides y cilindros lisos para volumen orgánico, óptica y piezas torneadas. Alterna bordes duros y blandos. Guarda las imperfecciones para la parte que cuenta algo.
- **Color y luz.** El cielo azul intenso y el verde fresco deben seguir pareciendo amables. Repite el marfil de la casa en ambas apariciones. Reserva el rojo de amapola para algo que devuelve la mirada o captura la tuya. Mantén el texto, los objetos de misión y los umbrales legibles con gráficos bajos.
- **Movimiento.** El detalle anticipa la regla. Las alas se tensan antes de que la mirada detecte pasos. La pupila busca la seta que va a cantar. Combina reposo prolongado con movimientos pequeños que llegan a destiempo. Evita sobresaltos de pantalla, destellos rápidos y ruido permanente.
- **Coste.** Las figuras fijas se montan en el cliente de la sala activa. Articula conjuntos anclados por pivotes locales, sin colisiones, consultas ni toques. Reduce la frecuencia a distancia y destruye el conjunto al salir. La geometría de juego, el reloj y las recompensas permanecen en el servidor.

Revisa la escena desde la entrada, a la altura de los ojos y junto al detalle. Repite la lectura con sonido y filtro apagados, en móvil y con mando. Comprueba que las alas se distinguen contra el cielo y que los párpados no tapan la pista. Una captura bonita que esconde la salida requiere otra composición.

### Personajes

| Quién                        | Silueta                                  | Detalles que lo cuentan                                                                                                                                     |
| :--------------------------- | :--------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **El Vigía** | silueta marfil suspendida ante una estrella oscura | plumas escalonadas, costuras doradas, dedos largos y una abertura donde debería haber una cara |
| **La Jardinera** | falda de campana y margarita de dos coronas | manos juntas, puños de encaje, ojo húmedo y setas que repiten su mirada |
| **El soñador** (jugador)     | chibi en pijama, 5 studs                 | pijama pastel con estrellas, pantuflas de conejo, cabello y color propios por jugador (`common/server/Avatar`)                                              |
| **El hijo de Sol y la Luna** | 11 studs, jorobado, brazos que arrastran | máscara de porcelana con rayos de sol demasiado chica, mandíbula colgando con dientes de leche, babero rosa roto, medialunas en la espalda, lágrimas negras |
| **Eco**                      | bajito, pálido, cabeza grande            | sin boca, rubor, una costura en el cuello ("le prestaron la forma"); las deformidades de la alcantarilla                                                    |
| **El Cartero**               | anciano encorvado                        | abrigo azul gris, gorra, bigote blanco, bolsa                                                                                                               |
| **La Oculista**              | alta y rígida                            | bata blanca, ojos enormes sin parpadear, lentes                                                                                                             |
| **Los Otros**                | demasiado altos, sin cara                | ropa desteñida, brazos un poco largos                                                                                                                       |
| **El Ahogado**               | piernas larguísimas                      | cabeza colgando, boca vertical, brazos que arrastran                                                                                                        |

### El lugar

- **Terreno facetado** (`server/world/TerrainGen.ts` + `shared/Ground.ts`): triángulos de 16 studs con los vértices movidos al azar, colores por altura. El anillo de colinas del horizonte, los pilares y la colina de la casa los dibuja el cliente (`client/world/FarRing.ts`).
- **Escenografía** (`client/world/Scenery.ts`): tulipanes, margaritas, matas de pasto, árboles de algodón de azúcar. Pocos y repartidos: el campo tiene que sentirse vacío.
- **Lo que no debería estar ahí** (`server/world/Liminal.ts`): marcos de puerta, escaleras al aire, la piscina vacía, televisores, letreros. Siguen siendo la marca del juego.

---

## 5. Animación

Todo es procedural y se calcula **en cada cliente** (`common/client/animation/Animator.ts`) escribiendo `Motor6D.Transform`; el servidor solo mueve la raíz. Los modelos animables llevan el atributo `Rig` y un esqueleto de `Motor6D` (`common/shared/Rig.ts`).

| Rig                            | Caminar                                                  | Quieto                                           | Especial                                                                                                                    |
| :----------------------------- | :------------------------------------------------------- | :----------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------- |
| Jugador (`humanoid`, R15 o R6) | pasitos rápidos con rebote, brazos opuestos, inclinación | respira, mira alrededor, a veces ladea la cabeza | salto encogido, caída "flotando" con los brazos abiertos, aterrizaje aplastado, cavar (golpe de pala), sostener herramienta |
| Hijo (`son`)                   | zancada lenta que cojea; los brazos arrastran            | tics bruscos                                     | **persigue a cuatro patas**; **se queda mirando** con el cuello torcido 80° y la mandíbula abierta                          |
| Eco (`eco`)                    | saltitos de muñeco                                       | quieto de más                                    | aletea los bracitos al hablar                                                                                               |
| NPC (`npc`)                    | piernas y brazos rígidos                                 | respira, cabeza que sigue al jugador             | Cartero cuenta sobres, Oculista tiembla, el Visitante solloza                                                               |
| Ahogado (`drowned`)            | zancadas largas, la cabeza se bambolea                   | —                                                | brazos que arrastran                                                                                                        |

Reglas: los pasos suenan cuando el pie toca el suelo (el sonido depende del suelo: pasto, madera, alfombra, azulejo). Lo que está lejos (>250 studs) no se anima.

**Ojos en pantalla** (`client/fx/Eye.ts`): el ojo del amanecer y los de la visión de la Luna roja. Párpados curvos en forma de almendra (dos círculos que se cruzan), mirada a sacudidas como un ojo de verdad (salta y se queda quieto, con un temblor chiquito), parpadeo rápido y pupila que se dilata con rebote. Nada aparece ni se va de golpe: fundidos, aperturas con `Sine`/`Back` y cierres lentos. La pantalla de carga (la nube con ojos) se anima en cada fotograma: entra con rebote, flota, mira, parpadea aplastándose y al irse cierra los ojos.

---

## 6. Luz por fase

| Fase      | Luz                                                            | Efectos                                         |
| :-------- | :------------------------------------------------------------- | :---------------------------------------------- |
| Día       | brillante pero legible (nunca quemado), pastel, neblina rosada | bloom, rayos de sol suaves, desenfoque de lejos |
| Atardecer | rosa y naranja, sombras largas                                 | suena la _Gnossienne_ lenta                     |
| Noche     | azul casi negro, solo la Luna, la fogata y los fluorescentes   | desenfoque más fuerte de lejos                  |
| Luna roja | tinte rojo, la Luna gotea                                      | —                                               |

En supervivencia se conserva el filtro VHS (`client/fx/Vhs.ts`). En el capítulo de sueños, `client/dream/Film.ts` trata cada espacio como una foto impresa. En el Campo hay que distinguir hierba y horizonte. Los verdes no deben comerse la casa. En la Piscina y la Playa el blanco tira a cian. En el Parque, el Salón y la Terminal se levantan las sombras para leer una mirada en la oscuridad. En interiores cálidos, el papel de una nota y la piel de un muñeco comparten el mismo marfil.

Al mediodía debe verse dónde termina una nube y empieza la siguiente. Las sombras bajas tienden al azul y los pliegues de arriba, al malva. El esmalte de la Piscina y el yeso de la Playa dejan resaltar los detalles de papel. En la subida a la casa, la baranda y la madera del camino se distinguen a contraluz. Reserva el blanco más intenso para un detalle pequeño o para el final.

`client/dream/Daylight.ts` ajusta la luz del Campo, la Piscina y la Playa antes de aplicar la película. Compara la misma vista con **Luz de día** en Media y en Baja. Al pasar al Parque o a la Terminal, las sombras mantienen el nivel previsto para las pistas. Los valores iniciales están en el [anexo de luz de día](vigilia-decisiones.md#anexo-de-luz-de-día).

**VHS 99** comparte contraste, desaturación y tinte con la cinta original de supervivencia. Sus líneas se quedan quietas. La viñeta es más tenue y el desenfoque empieza en el fondo, para poder leer un número en una maleta. Se prescinde de los avisos de criatura, los cortes y la vibración de cámara de supervivencia. La interfaz permanece nítida. El filtro es personal y se puede apagar desde el álbum. Una pista debe poder entenderse sin posprocesado.

En **Foto** y **Suave**, el latón y el vidrio reciben un reflejo ambiental discreto. La intensidad cambia con la luz de la sala. **VHS 99** y **Apagado** devuelven los reflejos al nivel de la experiencia. La cámara fija conserva el foco en el sujeto de la toma y las miradas lo siguen desde el lugar en que está el objetivo. En la puerta 204 el color dura hasta que la pantalla se llena de luz. Así se evita un salto al tocar el pomo.

---

## 7. Sonido

### Paleta

Caja de música desafinada, pads lo-fi con la cinta que se estira (wow/flutter), campanitas de vidrio, voces de juguete que balbucean, ruido de VHS. Para el miedo: graves saturados, llantos de bebé filtrados y risas de niño frías y lejanas.

**Música:** Satie en caja de música, piano de Satie y Chopin _slowed + reverb_ (más lento, más grave, la cinta que se estira, sin agudos), una cajita de música y, para lo liminal, gramófonos de 1913–1915 que suenan en otro cuarto. Son grabaciones en dominio público o CC0 (créditos en `assets/audio/README.md`). La música no es un bucle eterno: de día suenan piezas sueltas con silencios largos entre ellas (`Sfx.piece`).

### Atlas

El generador `tools/gen_audio.py` reúne los efectos en **ocho atlas** y guarda cada pieza de música en su propio archivo (`mus_*`).

| Atlas      | Qué tiene                                                                                                                                                           |
| :--------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `interfaz` | clic, pasar el cursor, abrir/cerrar, pestaña, error, monedas, comprar, máquina de escribir, logro, **fragmento**, amanecer, atardecer, noche, muerte                |
| `voces`    | balbuceo de cada personaje (Cartero, Oculista, Otros, Visitante, Eco), **llantos** (bebé, la Luna, sollozo) y **risas** (niño lejano, Eco, risa rota)               |
| `mundo`    | pasos (pasto, madera, tela, azulejo), saltar, caer, cavar, sacar algo, recoger, mochila llena, minas, puertas, teléfono, alarma, interruptor, vela, venda, estática |
| `paisaje`  | pasos de asfalto, hierba, grava, metal, baldosa, madera, tela y agua, reloj, sedán, aves, vegetación, papel, puente y escalera |
| `criatura` | el hijo (gruñido, grito, respiración, llanto, risa, pasos, mandíbula, balbuceo) y el Ahogado                                                                        |
| `ambiente` | dron, zumbido, alcantarilla, noche, día (sin ruido largo: el viento, la lluvia y la fogata son de la biblioteca de Roblox, ver `assets/audio/README.md`)            |
| `lejanos`  | gente que tararea lejos (sin palabras)                                                                                                                              |
| `musica`   | la caja de música del día y la nana del lobby (hechas aquí)                                                                                                         |
| `mus_*`    | Gymnopédie en caja de música (hecha aquí desde la partitura), Gnossienne, Nocturno, cajita de música, vals de 1913, nana de 1915                                    |

El generador escribe las regiones en `SoundAtlas.ts` y `PaisajeAtlas.ts`. Los 13 IDs anteriores siguen en `src/common/shared/Sounds.ts`. El atlas `paisaje` se activa al cargar su ID adicional. Hasta entonces, las pisadas y las interacciones usan los recursos publicados. El cliente pide los sonidos por nombre a `common/shared/Sfx`. El viento, la lluvia y el fuego vienen de la biblioteca de Roblox. Consulta la [guía de audio](../assets/audio/README.md).

### Qué suena

| Momento            | Sonido                                                                                                                                                                                                                                                                                                                                                  |
| :----------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Interfaz           | pasar/seleccionar, clic, abrir/cerrar panel, pestaña, error                                                                                                                                                                                                                                                                                             |
| Hablar con alguien | balbuceo con la voz de cada personaje, sincronizado con la máquina de escribir                                                                                                                                                                                                                                                                          |
| Eco                | balbuceo de juguete cuando habla, risita, pasos de muñeco, olfatear                                                                                                                                                                                                                                                                                     |
| Cavar              | golpe de pala por golpe; sale algo (brillo), sale una cosa de Sol (caja de música), nada (golpe sordo)                                                                                                                                                                                                                                                  |
| Dinero             | monedas al vender, campanita al comprar                                                                                                                                                                                                                                                                                                                 |
| El hijo            | gruñido, grito al verte, llanto de bebé cuando camina solo, risita cuando te mira, pasos pesados, mandíbula                                                                                                                                                                                                                                             |
| El campo de día    | risas de niño lejos, campanitas                                                                                                                                                                                                                                                                                                                         |
| La noche           | la Luna llora (más cerca con la Luna roja), crujidos                                                                                                                                                                                                                                                                                                    |
| Ciclo              | campanada al atardecer, golpe grave al anochecer, acorde al amanecer                                                                                                                                                                                                                                                                                    |
| Música             | de día, la Gymnopédie en caja de música, el Nocturno o la caja de música del día, con silencios entre una y otra; al atardecer, la Gnossienne; de noche no hay música, salvo un gramófono lejano muy de vez en cuando; en la Habitación amarilla y el Pasillo, un vals de 1913; en el lobby, la cajita de música y la nana; en los finales, el Nocturno |

---

## 8. Interfaz

**Concepto:** un sistema operativo de un sueño de 1999 hecho con papelería de niño. Ventanas de papel crema con una barra de título rosa→lavanda, contorno de tinta, sombra corrida y esquinas redondas. Botones gorditos que se hunden al apretarlos. Pestañas como separadores de carpeta.
- Todo se arma con `common/client/ui` (botones, paneles, pestañas, filas, avisos) y el tema. Los botones ya traen sonido, estados (normal, encima, apretado, seleccionado con mando, desactivado) y el marco de selección propio.
- Los paneles son **modales**: al abrirse se elige solo el primer botón (con mando), se apagan los prompts del mundo, se libera el ratón y **B / Retroceso cierra**.
- HUD mínimo de tarjetas de papel: fase y reloj arriba al centro; dinero, mochila y cosas de Sol arriba a la izquierda; vida, grietas y racha arriba a la derecha y, debajo, el minimapa redondo; la barra de herramientas abajo al centro.
- **El mapa** (`client/menus/map/MapUi.ts`): el minimapa gira con la cámara y deja en el borde, como flechas, el refugio, al equipo, tus marcas y los bultos; con la Estática, la Noche Ciega o fuera del campo dice «sin señal». El mapa grande dibuja el campo en casillas A–H × 1–8 con el equipo (casilla y distancia de cada quien), las marcas de todos con el color de su dueño, los hoyos ya cavados hoy, los destellos que viste, los bultos y los lugares del día. Las marcas también se ven en el mundo como banderitas con la distancia. Un lugar nuevo en el mapa: `MapIcons.add(parte, clave)` en el servidor y su símbolo en `shared/MapIcons.ts`.
- Prompts propios (`common/client/PromptUi.ts`): un globo con la tecla o el botón del mando que corresponde.

### Controles

| Acción                                  | Teclado y ratón  | Mando (Xbox)                | Táctil               |
| :-------------------------------------- | :--------------- | :-------------------------- | :------------------- |
| Moverse / cámara                        | WASD / ratón     | stick izquierdo / derecho   | joystick / arrastrar |
| Saltar                                  | Espacio          | A                           | botón                |
| Interactuar (principal)                 | E                | X                           | tocar el globo       |
| Interactuar 2 (mandar a Eco, donar 100) | R                | Y                           | tocar el globo       |
| Interactuar 3 (olfatear con Eco)        | F                | B                           | tocar el globo       |
| Usar herramienta (cavar, vela, venda)   | clic o E         | RT                          | botón                |
| Cambiar herramienta                     | 1 · 2 · 3        | LB / RB                     | tocar la ranura      |
| Colección / álbum                       | C                | ↑ (cruceta)                 | botón                |
| Mapa                                    | M                | ↓ (cruceta)                 | tocar el minimapa    |
| Votar                                   | 1 · 2 · 3        | ← / → (cruceta)             | tocar                |
| Ver a otro (esperando)                  | Q / E            | LB / RB                     | botón                |
| **En un panel:** moverse                | ratón            | cruceta o stick             | tocar                |
| **En un panel:** aceptar                | clic / Enter     | A                           | tocar                |
| **En un panel:** cerrar                 | X / Retroceso    | **B**                       | X                    |
| **En un panel:** pestañas               | clic             | LB / RB                     | tocar                |
| Pasar el diálogo                        | E / Enter / clic | A                           | tocar                |
| Mapa: marcar / borrar la tuya           | clic             | A (con el cursor del stick) | tocar                |
| Agacharse (modo difícil, alterna)       | LeftControl      | R3                          | —                    |
| Correr (modo difícil)                   | LeftShift        | L3 (alterna)                | —                    |
| Lámpara encendida / apagada (difícil)   | L                | Select                      | —                    |

Reglas de consola: nada necesita cursor; B siempre cierra; los paneles eligen solo su primer botón; fuera de los menús nunca se roba el stick; los glifos siguen al último dispositivo que se tocó; todo dentro de la zona segura de la tele.

---

## 9. Lo que se quitó de Roblox

| Antes                                                         | Ahora                                                                                                                                    |
| :------------------------------------------------------------ | :--------------------------------------------------------------------------------------------------------------------------------------- |
| Avatar de Roblox y sus animaciones                            | el soñador low-poly y animación propia (`common/server/Avatar.ts`, `common/client/animation/Animator.ts`); se apaga con `Avatar.ENABLED` |
| Pasos de plástico y el "oof"                                  | pasos propios según el suelo, sin sonido de muerte de Roblox                                                                             |
| Tabla de jugadores, mochila, barra de vida, emotes, reiniciar | apagados; HUD y barra de herramientas propios (`common/client/Shell.ts`, `client/hud/Hotbar.ts`)                                         |
| Nombres de Roblox sobre las cabezas                           | etiquetas propias que se ven de cerca (`common/client/NameTags.ts`)                                                                      |
| Globo negro de los ProximityPrompt                            | `common/client/PromptUi.ts`                                                                                                              |
| Gotham / Fredoka One                                          | Josefin Sans, Nunito, Patrick Hand, Special Elite                                                                                        |
| Pasto de vóxeles                                              | terreno facetado                                                                                                                         |
| Pantalla de carga y de viaje de Roblox                        | propias (`src/common/first/Loading.client.ts`, `TeleportGui` en el lobby)                                                                |
| Chat gris                                                     | chat y burbujas con los colores y fuentes del tema                                                                                       |
| Personaje que se despedaza al morir                           | se desploma                                                                                                                              |

Queda de Roblox, a propósito: el botón del menú (no se puede quitar) y el cursor del ratón / VirtualCursor del mando.

---

## 10. Cómo agregar algo sin romper el estilo

- **Un panel nuevo:** `Ui.panel(gui, título, tamaño)` y un `UIListLayout` en el cuerpo. Ya es modal y se cierra con B.
- **Un botón:** `Ui.button(texto, props, padre, alHacerClic)`. No cambies su fuente ni le quites el sonido.
- **Un icono:** `Ui.icon(tipo, tamaño, color, padre)` (destello, rombo, punto, corazón, casa, flecha, bolsa, cerrar). Nunca símbolos de texto (✦ ♥ ⌂ ✕ ▲ ✉…): no están en las fuentes del tema y en consola salen como `[]`. En los textos, solo letras, números y puntuación (— “ ” … • ·).
- **Una lista con mando:** las filas de `Ui.row` sin botón se eligen con la cruceta (así se recorre y se desplaza) y el stick derecho desplaza la lista de cualquier panel abierto.
- **Texto que crece solo** (AutomaticSize) en algo que aparece de golpe: llama `Ui.waitForFonts()` antes de mostrarlo, o se mide con la fuente de respaldo y se sale.
- **Un sonido nuevo:** agrégalo a `tools/gen_audio.py` (en su atlas), corre el generador y vuelve a subir ese atlas.
- **Una figura fija del capítulo** se compone en `shared/appearances/dream` y se anima localmente en `client/dream`.
- **Un personaje móvil nuevo:** su apariencia en `shared/appearances`, con un esqueleto de `common/shared/Rig` y el atributo `Rig`; su animación, en `common/client/animation`.
- **Un prompt:** `KeyboardKeyCode` E, R o F; el botón del mando se pone solo (X, Y, B).
