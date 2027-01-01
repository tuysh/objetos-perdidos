# Objetos Perdidos

## Capítulo 1 · Cinco minutos más

A las siete suena la alarma. Cuando te vuelves a dormir, el asfalto está bajo tus pies y las nubes quedan debajo de la carretera. Si la carretera te devuelve a la parada, siéntate a esperar el autobús.

**[Guía de primera partida y ensayo en Studio](docs/ensayo-capitulo-1.md)** · Controles, diez accesos de escena y soluciones desplegables.

Para preparar la presentación con Lunarc y Python 3, ejecuta `npm run package:chapter` después de instalar las dependencias. Extrae `dist/Capitulo-1-Studio.zip` y abre **Guia.html** para copiar el comando de cualquier escena. El paquete incluye el juego compilado y funciona sin un servidor web.

[Compila el proyecto](#desarrollo), abre **`game.rbxlx`** en Roblox Studio y pulsa **Play**. El capítulo se construye durante la partida. En la experiencia publicada, **Capítulo 1** aparece seleccionado al abrir el [billete de la parada 07](#vestíbulo--parada-07). Cada persona conserva su avatar de Roblox. El recorrido se juega en primera persona y la cámara se separa del personaje en la pradera y el mirador.

**Para ensayar una escena en Studio**, detén Play y pega [probar-final.luau](tools/probar-final.luau) en la barra de comandos. Cambia `local inicio = "pradera"`, ejecuta el script y pulsa **Play**. La selección solo tiene efecto en Studio. Las escenas avanzadas empiezan con los tramos anteriores ya abiertos.

| Inicio | Primer momento jugable |
| --- | --- |
| `nil` | El capítulo completo desde la alarma. Usa este valor sin comillas para retirar el atajo. |
| `"carro"` o `"parada"` | Junto a la puerta del conductor o a la banca. |
| `"mesa"` o `"espejo"` | Al entrar en el área de descanso o al salir de ella. |
| `"puente"` o `"carrera"` | Antes de la primera junta o al oír el aviso de la persecución. |
| `"escalera"` o `"rotura"` | Desde el pie del muro o desde el primer descanso. En el descanso pulsa **Continuar**. |
| `"pradera"` o `"mirador"` | Al coronar el muro o al principio de la última cuesta. |

La mirada acompaña las pisadas al caminar y al correr. Para mantener la cámara estable puedes activar **Reducir movimiento** en Roblox. En realidad virtual se omite el balanceo. El color y la luz cambian a lo largo del camino, desde el dormitorio cálido hasta la niebla fría de la persecución.

El dormitorio, el sedán y la calzada usan las mallas importadas de Blender. [ChapterFBX.rbxmx](assets/ChapterFBX.rbxmx) conserva las referencias a las mallas y texturas de Roblox. Lunarc las incluye en `ServerStorage.ChapterFBX` al compilar el juego. Mantén este archivo junto con [el montaje de las escenas](src/game/shared/appearances/road/Imported.ts) al sincronizar Studio.

Los materiales de primer plano se exportan desde Blender con Lunarc. Acércate a la mesa tres, al sedán o a la escalera de fresno para ver las vetas y los cantos. La neblina se abre al salir de la nube para que puedas distinguir la casa desde la curva.

Para ver estos materiales, el relieve de Blender, la textura del prado vertical, las nubes y los reflejos en la experiencia publicada, habilita **Allow Mesh & Image APIs** en la sección **Security** de la configuración de la experiencia. Los mapas de detalle viajan en `game.rbxlx`. Las mallas FBX se cargan mediante sus identificadores de Roblox. Sin ese permiso o con memoria escasa, las piezas de Roblox mantienen el recorrido jugable. [Cómo comprobar el detalle en Studio](docs/cinco-minutos-progreso.md).

| Acción | Teclado | Mando | Táctil |
| --- | --- | --- | --- |
| Acción principal | E | X | Primer botón |
| Segunda opción | R | Y | Segundo botón |
| Cerrar los ojos | Mantener F y soltar | Mantener LT y soltar | Mantener y soltar |
| Cierre automático junto a una sombra | C | B | Un toque |
| Correr durante la persecución | E o Mayús izquierda | X | Correr |
| Levantarse durante la persecución | Pulsar E varias veces | Pulsar X varias veces | Tocar varias veces «¡Levántate!» |

Cierra los ojos durante 1,2 segundos junto a una sombra. Puedes soltar antes para cancelar. Los cambios del camino duran toda la sesión.

En la parada, espera sentado hasta que aparezca **Cerrar los ojos**. Pulsa F, LT o el botón táctil una vez. Cuando aparezca **Avanzar**, usa W, el stick izquierdo hacia delante o la acción principal. Los ojos se abren solos al recibir el golpe. Recuperas el control cuando vuelves a estar de pie.

Durante la carrera, fíjate en el carril que deja libre cada obstáculo. Cuando falte el asfalto, cierra los ojos sin dejar de correr. Si tropiezas, pulsa cinco veces para levantarte y sigue corriendo durante el impulso. Después de dos fallos, puedes elegir **Más distancia** durante el aviso inicial y levantarte con tres pulsaciones.

Al salir de la persecución, la cámara sigue la carretera hasta la casa rosa y vuelve a primera persona. Durante el ascenso la mirada sigue la escalera, incluso al parar. Si se rompe la madera, alterna **E y R**, **X e Y** en mando o los botones **Izquierda y Derecha** en pantalla. Empieza por la izquierda. Si caes, pulsa **Continuar** desde el primer descanso. Al coronar el muro, el personaje toma aire, se fija en el porche y compara las dos vallas antes de seguir.

A media escalera, [Cinco minutos más](mapas/capitulo-1/01-cinco-minutos-mas/) da paso a [El otro lado](mapas/capitulo-1/02-el-otro-lado/). Desde arriba se ve cuánto falta para llegar a la casa. Busca las primeras pisadas en el fondo de la vaguada. Al cruzar la valla rota, sigue el rastro hasta la última loma. En el mirador se ve a Vigilia abrirse camino entre miles de casas. El plano final muestra la ropa y los accesorios del avatar que llegó al borde.

- [Montaje y decisiones de diseño](docs/cinco-minutos-decisiones.md)
- [Recorrido de prueba en Studio y estado de la validación](docs/cinco-minutos-progreso.md)
- [Configuración de la música por escenario](src/game/shared/road/Music.ts)

**[Abrir el mapa 3D y ver el recorrido](mapas/capitulo-1/README.md)** · [Comprobar las animaciones con Blender](mapas/capitulo-1/README.md#comprobar-el-recorrido-y-las-animaciones) · [Dirección y decisiones de diseño](docs/direccion-dreamcore-decisiones.md)

En Codex, escribe [`$direccion-dreamcore`](.agents/skills/direccion-dreamcore/SKILL.md) para empezar, [`$modelar-escenarios-blender`](.agents/skills/modelar-escenarios-blender/SKILL.md) para editar el escenario o [`$validar-mapa-blender`](.agents/skills/validar-mapa-blender/SKILL.md) para probarlo. Consulta [todas las skills](.agents/skills/) del repositorio.

## Vestíbulo · Parada 07

Cruza el paso de peatones hasta la cama. Para **Elegir destino**, pulsa **E**, usa **X** en el mando o toca la tarjeta. Puedes cerrar el billete sin salir. El viaje empieza al confirmar **Jugar en solitario**. Aunque haya más personas en la parada, cada partida tiene un solo jugador.

El billete abre **Cinco minutos más** por defecto. Las otras pestañas permiten elegir [supervivencia normal](docs/diseno-loop.md) o [difícil](docs/modo-dificil.md) y sus modificadores. Las vitrinas de la derecha muestran los récords. [Decisiones del vestíbulo](docs/lobby-individual-decisiones.md) · [Pruebas](docs/lobby-individual-progreso.md)

## Supervivencia normal

**El ciclo** (~9.5 min): día de 6 min (el primero de 8), 45 s de atardecer, noche de 2 a 4 min y un resumen al amanecer.
- **Día:** cava (tres golpes = algo), recoge, vende en la caja amarilla, compra mejoras y partes del refugio, resuelve el evento del día.
- **Atardecer:** se anuncian las condiciones de la noche. Eco te jala hacia el refugio.
- **Noche:** quédate en el refugio (seguro si está completo) o sal a seguir los destellos (afuera todo paga más).
- **Amanecer:** «NOCHE N», bono por sobrevivir, racha, objetos de Sol y tu récord.

**Lo que no se repite:** cada día sale una carta de un **mazo de 25 eventos** (Día de pago, la Alcantarilla, el Cartero, el Nido, la Llamada de las 3:17, El día que no termina…), con pesos que cambian por noche y sin repetirse hasta que salgan todos. Las condiciones de noche (Roja, Ciega, De Muchos, Silenciosa, De Ecos) se apilan desde la Noche 8 y cada una paga más.

**Los objetos de Sol:** salen de los hoyos y de los puntos brillantes por una **piedad** que nunca se ve (cada día seco hace más probable el siguiente), del lugar que señalan los destellos y de algunos eventos. Se cargan y se **entregan a Sol en la mesa** del refugio: cada entrega paga y deja una nota.

**El refugio** se compra por partes. Puedes añadir Puerta, Cerca, Luces, Paredes, Alarma y Refuerzo. Desde la Noche 3 el hijo puede entrar si faltan partes; desde la 10 intenta romper una.

**Morir duele pero no hunde:** lo que cargabas cae en un **bulto** que puedes recuperar, una mejora queda **agrietada** y se abre una **grieta**. Con 3 grietas, el hijo te lleva y la partida termina para ti. Lo ya entregado a Sol nunca se pierde.

**Entre partidas se guarda:** récords (mejor, semanal y con modificadores), una tabla diaria (todos juegan el mismo campo ese día), logros, coleccionables, cosméticos y los **27 fragmentos de historia**, que abren los tres finales en cualquier orden. Los modificadores (Una grieta, Siempre Roja, Sin Eco, Noches largas, Sin piedad) se eligen en el lobby y multiplican el récord.

El vestíbulo solo inicia partidas individuales. La lógica cooperativa de supervivencia sigue disponible para pruebas en Studio.

### Controles de supervivencia

| Acción                                | PC                            | Mando (Xbox)                            | Móvil            |
| ------------------------------------- | ----------------------------- | --------------------------------------- | ---------------- |
| Cambiar herramienta                   | `1` `2` `3`                   | LB / RB                                 | Toca la ranura   |
| Usar herramienta (cavar, vela, venda) | Clic o `E`                    | RT                                      | Botón de usar    |
| Hablar, abrir, recoger, comprar       | `E` (cuando aparece el globo) | X                                       | Toca el globo    |
| Que Eco traiga un objeto suelto       | `R`                           | Y                                       | Toca el globo    |
| Pedir a Eco que olfatee               | `F`                           | B                                       | Toca el globo    |
| Colección / álbum                     | `C`                           | ↑ en la cruceta                         | Botón            |
| Mapa (y marcar en él)                 | `M` (clic para marcar)        | ↓ en la cruceta (stick + A para marcar) | Toca el minimapa |
| Votar                                 | `1` `2` `3`                   | ← / → en la cruceta                     | Toca la opción   |
| Cerrar un panel                       | `X` / Retroceso               | B                                       | X                |
| Pestañas de un panel                  | Clic                          | LB / RB                                 | Toca             |

Con mando nada necesita cursor: los paneles eligen solo su primer botón y B siempre cierra. La tabla completa está en [`docs/direccion-arte.md`](docs/direccion-arte.md#controles).

## Desarrollo

[Lunarc](https://github.com/tuysh/lunarc) compila TypeScript con Sloptor y empaqueta los dos lugares con Rojo. [lunarc.toml](lunarc.toml) conserva los proyectos y puertos que utiliza Studio. Las fuentes de Blender quedan fuera de Rojo. El juego incluye los datos exportados para construir los escenarios durante la partida.

| Lugar | Proyecto de Rojo | Archivo de Studio | Puerto local |
| --- | --- | --- | --- |
| Vestíbulo | `lobby.project.json` | `lobby.rbxlx` | 34872 |
| Juego | `game.project.json` | `game.rbxlx` | 34873 |

### Instalar en Linux

Usa la edición completa de Lunarc para TypeScript. La versión probada es [v0.32.0](https://github.com/tuysh/lunarc/tree/v0.32.0). Necesitas Node.js, npm y los [requisitos de compilación](https://github.com/tuysh/lunarc/blob/v0.32.0/docs/lunarc.md#preparar-el-entorno), incluidos Rust 1.100 o posterior y CMake. Si ya tienes Lunarc con Sloptor en tu PATH, pasa al segundo bloque.

```bash
git clone --branch v0.32.0 --depth 1 https://github.com/tuysh/lunarc.git "$HOME/.local/share/lunarc"
"$HOME/.local/share/lunarc/lunarc" setup --check
"$HOME/.local/share/lunarc/lunarc" setup --link
export PATH="$HOME/.local/bin:$PATH"
```

Desde la raíz del juego ejecuta lo siguiente. El lanzador incluye Rojo y Lune.

```bash
npm ci
lunarc doctor
npm test
```

`npm test` genera ambos archivos de Studio, comprueba ciclos de imports y ejecuta las pruebas de [tests/](tests/). `lunarc verify` también comprueba los tipos, la sintaxis de los scripts empaquetados y las reglas de aislamiento. Usa lugares temporales y deja intactos los archivos de Studio.

| Tarea | Comando |
| --- | --- |
| Compilar y sincronizar ambos lugares con un solo compilador | `lunarc dev --build` |
| Sincronizar solo el juego en un puerto libre del worktree | `lunarc dev game 34881 --build` |
| Generar ambos lugares o solo uno | `npm run build` o `lunarc build lobby` |
| Compilar a Luau una vez o al guardar | `npm run compile` o `npm run watch` |
| Revisar tipos y revisar ciclos después de compilar | `npm run typecheck` y `npm run check` |
| Probar los mapas o el capítulo | `npm run test:world` o `npm run test:chapter` |
| Probar el capítulo al guardar con dev activo | `lunarc test --no-compile --watch --filter road` |
| Localizar una línea de Output en TypeScript | `lunarc trace 'ServerScriptService.Game.main:14' --place game` |

Conecta el plugin de Rojo al puerto que indica la terminal. Detén `dev` o `watch` con Ctrl+C antes de arrancar otra compilación sobre `out/`. Puedes comprobar tipos y ejecutar `lunarc test --no-compile` durante una sesión.

### Skills y MCP de Lunarc

Las [20 guías](.agents/skills/) del paquete completo conviven con las del juego. Las copias de Lunarc conservan su [licencia MIT](.agents/skills/LICENSE-lunarc). Revisa su estado con `lunarc skills status --pack all` y actualiza las copias intactas con `lunarc skills install --pack all --update`.

Para usar **Studio en Windows por SSH**, configura en Linux un alias de OpenSSH con acceso por clave a la cuenta que abre Studio. En Studio activa **Assistant → Manage MCP Servers → Enable Studio as MCP server**. En la raíz del juego, después del build, sustituye `ALIAS_SSH` por tu alias local.

```bash
npm run mcp:setup -- ALIAS_SSH
npm run mcp:status
lunarc mcp test --require-tool list_roblox_studios
npm run dev:remote
```

La configuración de Codex se genera por worktree en `.codex/config.toml`, fuera de Git. Si el archivo ya existe, el asistente imprime las entradas para integrarlas sin sobrescribirlo. Recarga Codex tras configurar el cliente. El perfil SSH queda en la configuración privada de Lunarc.

- `lunarc` consulta el proyecto y las guías. `lunarc-scene` y `lunarc-scene-lobby` leen las copias locales del juego y el vestíbulo. La geometría generada durante Play solo aparece en Studio.
- `roblox-studio` usa SSH y puede modificar el lugar abierto. Confirma la ventana con `list_roblox_studios` antes de editar.
- `dev:remote` abre el túnel de Rojo. En Windows conecta el plugin a `127.0.0.1` y al puerto del lugar. El túnel no transfiere los archivos de Studio. Para un solo lugar usa `lunarc dev game 34881 --build --tunnel`.

Consulta las guías de [Studio remoto](https://github.com/tuysh/lunarc/blob/v0.32.0/docs/studio.md) y [otros clientes MCP](https://github.com/tuysh/lunarc/blob/v0.32.0/docs/agentes.md).

### Probar en Studio

Al pulsar Play en el juego, Output muestra `[main] Servidor iniciado en modo DREAM`. La primera escena empieza a oscuras. La alarma suena cuatro segundos después de la carga. La mano la apaga automáticamente. Al cerrar los ojos cambia el escenario. A los 17 segundos recuperas el control frente al sedán. Acércate a la puerta del conductor para ver **Subirme al carro**. Para probar otro recorrido, detén Play y escribe una de estas órdenes en la barra de comandos de Studio, en modo edición.

```lua
workspace:SetAttribute("StudioMode", "normal")
workspace:SetAttribute("StudioMode", "hard")
workspace:SetAttribute("StudioMode", "dream")
```

Abre **`lobby.rbxlx`** y pulsa **Play** para probar la parada y el selector individual. Rojo permite sincronizar cambios durante el desarrollo. El viaje entre lugares requiere que ambos estén publicados en la misma experiencia. Los identificadores se encuentran en [Places.ts](src/common/shared/Places.ts).

El [recorrido de comprobación](docs/cinco-minutos-progreso.md) cubre el capítulo actual. Las pruebas de Vigilia conservan los recorridos del álbum anterior. Consulta la [dirección de arte](docs/direccion-arte.md) para revisar imagen, sonido y controles.

### Historial

El código original en Luau queda en [v1.0.0](https://github.com/tuysh/objetos-perdidos/tree/v1.0.0). La base TypeScript de GitLab queda en [v2.0.0](https://github.com/tuysh/objetos-perdidos/tree/v2.0.0). El prototipo de Vigilia procede de [mundo de sueños](https://github.com/tuysh/objetos-perdidos/tree/feat/mundo-de-suenos). Consulta las [decisiones de integración](docs/integracion-decisiones.md) para conocer el origen de cada sistema.

### Estructura

```
src/
  common/        código que usan los dos places
    shared/      → ReplicatedStorage.Common       Catalog, Fragments (los 27), Daily (semilla del día), Places, Net,
                                                  CollectionRemotes, Theme (colores y fuentes), Sfx + Sounds +
                                                  SoundAtlas (audio), LowPoly, Rig (esqueletos), Signal, GameMode, appearances/Furniture
    client/      → StarterPlayerScripts.Common    ui/ (paneles, botones, mando), CollectionUi (álbum y colección),
                                                  Input (glifos), PromptUi, Shell (quita la UI de Roblox), NameTags, Animator
    server/      → ServerScriptService.Common     Avatar (miniaturas del álbum anterior), Collection (lo que se guarda),
                                                  Records (tabla diaria), TemplateCleanup
    first/       → ReplicatedFirst                Loading: la pantalla de carga
    character/   → anulan Animate y los sonidos de personaje de Roblox
  game/          el juego
    shared/road, server/road y client/road         Cinco minutos más, recorrido, progreso, cámara y audio
    shared/appearances/road                       carretera, escenarios, nubes y objetos restaurables
    shared/dream, server/dream y client/dream      prototipo anterior de Vigilia y álbum
    shared/      → ReplicatedStorage.Game         Config, Remotes, WorldState (atributos replicados), Ground (alturas del
                                                  terreno), MapIcons, story/ (textos), appearances/ (modelos low-poly)
    server/      → ServerScriptService.Game       main.server.ts; run/ (Run, PlayerData, Death, Bundle, Endings, Vote, Metrics);
                                                  cycle/ (DayNight, Nights, RedMoonPillar, Deck + events/);
                                                  world/ (TerrainGen, World + refuge/, Markers, Mines, Liminal);
                                                  economy/ (Shop, Consumables, Digging + digging/);
                                                  creatures/ (Creature, Son, Companion, Eco, EcoBillboards, Sewer);
                                                  npcs/ (Dialogue, NpcKit, Cartero, Oculista, Visitor, Others, Nest, Npcs)
    client/      → StarterPlayerScripts.Game      main.client.ts; hud/ (Hud, Hotbar, DigInput, EventCardUi, DawnUi, Alarm,
                                                  SolMessages, Speech); menus/ (ShopUi, NoteUi, Album, DialogueUi, VoteUi,
                                                  FinalUi, DeathScreen, SpectateUi, VisionUi, map/); world/ (Moon, Clouds,
                                                  NightSky, FarRing, Scenery, DistantHouse, Border, Beacons, Runner, Ambience);
                                                  fx/ (Eye, EyeTransition, Hallucination, Vhs, Glitches, SewerFx, CreatureFx)
  lobby/         parada 07
    shared/      → ReplicatedStorage.Lobby        Config, Remotes, Story, appearances/ (carretera, parada, cama y vitrinas)
    server/      → ServerScriptService.Lobby      main.server.ts, Room, Boards, Departure (viaje individual)
    client/      → StarterPlayerScripts.Lobby     main.client.ts, Morning, TicketUi, RoomAudio, TravelUi, HardBoardUi
tools/           gen_audio.py (genera los sonidos y SoundAtlas.ts), check-imports.mjs (detector de ciclos de imports)
assets/audio/    los 8 atlas de sonido y las 6 piezas de música (.ogg), listos para subir a Roblox
docs/            diseño de juego (diseno-loop.md), lore (lore.md), dirección de arte (direccion-arte.md) y
                 arquitectura (arquitectura.md)
```

Cada place mapea su propia carpeta (`Game` o `Lobby`) en `ReplicatedStorage`, `ServerScriptService` y `StarterPlayerScripts`, así que el código de un place nunca ve el del otro. Lo compartido vive solo en `Common`.

### Audio

Los dos lugares conservan los 13 identificadores de audio publicados. Para activar las 63 tomas nuevas, importa [paisaje.ogg](assets/audio/paisaje.ogg), da acceso a la experiencia, completa `paisaje` en [Sounds.ts](src/common/shared/Sounds.ts) y recompila. Mientras carga o si falta el ID se usan los efectos anteriores. Consulta la [guía de audio](assets/audio/README.md) y las [pruebas de escucha](docs/paisaje-sonoro-progreso.md).

### Guardado

El progreso de Cinco minutos más dura lo que dura el servidor. En supervivencia se guardan récords, logros, coleccionables, fragmentos, cosméticos, las peticiones del visitante y algunos contadores, en el DataStore `Catalog.COLLECTION_DATASTORE` (`src/common/server/Collection.ts`; al guardar se une con lo que había, nunca se pierde nada). La tabla diaria usa un OrderedDataStore por fecha (`src/common/server/Records.ts`). Los dos places lo comparten porque están en la misma experiencia. Para probarlo en Studio activa _Game Settings → Security → Enable Studio Access to API Services_.

### Probar eventos de supervivencia en Studio

En la consola del servidor (Studio → _View → Command Bar_, modo servidor): `_G.forceEvent("Nido")` fuerza una carta del mazo ahora mismo (cualquier id de `Config.CARDS`).
