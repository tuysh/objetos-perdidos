# Objetos Perdidos

## Capítulo 1 · Cinco minutos más

A las siete suena la alarma. Cuando te vuelves a dormir, el asfalto está bajo tus pies y las nubes quedan debajo de la carretera. En la parada hay cuatro tornillos, una sombra y ningún lugar donde sentarse.

Abre **`game.rbxlx`** en Roblox Studio y pulsa **Play**. El capítulo se construye durante la partida. También puedes elegir **Capítulo 1** en el vestíbulo de la experiencia publicada. Cada persona conserva su avatar de Roblox y juega en primera persona.

La mirada acompaña las pisadas al caminar y al correr. Para mantener la cámara estable puedes activar **Reducir movimiento** en Roblox. En realidad virtual se omite el balanceo. El color y la luz cambian a lo largo del camino, desde el dormitorio cálido hasta la niebla fría de la persecución.

Para ver el relieve de Blender, la textura del prado vertical, las nubes y los reflejos en la experiencia publicada, habilita **Allow Mesh & Image APIs** en la sección **Security** de la configuración de la experiencia. Los datos viajan dentro de `game.rbxlx`. Sin ese permiso o con memoria escasa, las piezas de Roblox mantienen el recorrido jugable. [Cómo comprobar el detalle en Studio](docs/cinco-minutos-progreso.md).

| Acción | Teclado | Mando | Táctil |
| --- | --- | --- | --- |
| Acción principal | E | X | Primer botón |
| Segunda opción | R | Y | Segundo botón |
| Cerrar los ojos | Mantener F y soltar | Mantener LT y soltar | Mantener y soltar |
| Cierre automático junto a una sombra | C | B | Un toque |
| Reunirse con el grupo | G | Cruceta arriba | Reunirme |

Cierra los ojos durante 1,2 segundos junto a una sombra. Puedes soltar antes para cancelar. Los cambios del camino se comparten durante la sesión. La alarma, la persecución, el ascenso y la puerta final son personales.

Tras la persecución, detente en la curva y elige **Mirar la casa** para ver el prado desde la cámara 34 de Blender. Camina para volver a la vista en primera persona.

Los ocho escenarios se basan en [Cinco minutos más](mapas/capitulo-1/01-cinco-minutos-mas/). La historia de este capítulo termina al tocar la puerta de la casa rosa. **El otro lado** queda reservado.

- [Montaje y decisiones de diseño](docs/cinco-minutos-decisiones.md)
- [Recorrido de prueba en Studio y estado de la validación](docs/cinco-minutos-progreso.md)
- [Configuración de la música por escenario](src/game/shared/road/Music.ts)

**[Abrir el mapa 3D y ver el recorrido](mapas/capitulo-1/README.md)** · [Dirección y decisiones de diseño](docs/direccion-dreamcore-decisiones.md)

En Codex, escribe [`$direccion-dreamcore`](.agents/skills/direccion-dreamcore/SKILL.md) para empezar, [`$modelar-escenarios-blender`](.agents/skills/modelar-escenarios-blender/SKILL.md) para editar el escenario o [`$validar-mapa-blender`](.agents/skills/validar-mapa-blender/SKILL.md) para probarlo. Consulta [todas las skills](.agents/skills/) del repositorio.

El vestíbulo también ofrece [supervivencia normal](docs/diseno-loop.md) y [supervivencia difícil](docs/modo-dificil.md).

## Supervivencia normal

**El ciclo** (~9.5 min): día de 6 min (el primero de 8), 45 s de atardecer, noche de 2 a 4 min y un resumen al amanecer.
- **Día:** cava (tres golpes = algo), recoge, vende en la caja amarilla, compra mejoras y partes del refugio, resuelve el evento del día.
- **Atardecer:** se anuncian las condiciones de la noche. Eco te jala hacia el refugio.
- **Noche:** quédate en el refugio (seguro si está completo) o sal a seguir los destellos (afuera todo paga más).
- **Amanecer:** «NOCHE N», bono por sobrevivir, racha, objetos de Sol y tu récord.

**Lo que no se repite:** cada día sale una carta de un **mazo de 25 eventos** (Día de pago, la Alcantarilla, el Cartero, el Nido, la Llamada de las 3:17, El día que no termina…), con pesos que cambian por noche y sin repetirse hasta que salgan todos. Las condiciones de noche (Roja, Ciega, De Muchos, Silenciosa, De Ecos) se apilan desde la Noche 8 y cada una paga más.

**Los objetos de Sol:** salen de los hoyos y de los puntos brillantes por una **piedad** que nunca se ve (cada día seco hace más probable el siguiente), del lugar que señalan los destellos y de algunos eventos. Se cargan y se **entregan a Sol en la mesa** del refugio: cada entrega paga y deja una nota.

**El refugio** se compra por partes, para todos: Puerta, Cerca, Luces, Paredes, Alarma y Refuerzo. Desde la Noche 3 el hijo puede entrar si faltan partes; desde la 10 intenta romper una.

**Morir duele pero no hunde:** lo que cargabas cae en un **bulto** que puedes recuperar (o rescatar el de otro), una mejora queda **agrietada** y se abre una **grieta**. Con 3 grietas, el hijo te lleva y la partida termina para ti. Lo ya entregado a Sol nunca se pierde.

**Entre partidas se guarda:** récords (mejor, semanal y con modificadores), una tabla diaria (todos juegan el mismo campo ese día), logros, coleccionables, cosméticos y los **27 fragmentos de historia**, que abren los tres finales en cualquier orden. Los modificadores (Una grieta, Siempre Roja, Sin Eco, Noches largas, Sin piedad) se eligen en el lobby y multiplican el récord.

**Coop de 1 a 6:** una partida por servidor, refugio y objetos compartidos, bote en la mesa para pagar partes entre todos, más hijos con más jugadores y votos para las decisiones de historia.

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

Proyecto escrito en **TypeScript con [roblox-ts](https://roblox-ts.com/) 3.0.0** y empaquetado con [Rojo](https://rojo.space) 7.7.1. El código monta los escenarios a partir de datos exportados de Blender y genera la interfaz y los efectos. El estilo (dreamcore con escenarios low-poly y apariciones de detalle selectivo, paleta, fuentes, animación, sonido, mando) está en [`docs/direccion-arte.md`](docs/direccion-arte.md).

La experiencia se divide en dos lugares de Roblox.

| Lugar | Proyecto | Contenido |
| --- | --- | --- |
| Vestíbulo | `lobby.project.json` | Tableros y dormitorios para grupos de 1, 2, 4 o 6 personas. |
| Juego | `game.project.json` | Un servidor reservado ejecuta el recorrido que eligió el grupo. |

```bash
npm ci                                         # instala roblox-ts y dependencias
npm run build                                  # compila TypeScript (out/) y construye game.rbxlx y lobby.rbxlx
npm run watch                                  # recompila en vivo al guardar archivos .ts
npm run check                                  # comprueba que no haya ciclos de imports en out/

rojo serve lobby.project.json                  # sincroniza el lobby con Studio (puerto 34872)
rojo serve game.project.json --port 34873      # sincroniza el juego a la vez, en otro puerto
```

### Probar en Studio

Al pulsar Play en el juego, Output muestra `[main] Servidor iniciado en modo DREAM`. La primera escena empieza a oscuras. La alarma suena cuatro segundos después de la carga. Para probar otro recorrido, detén Play y escribe una de estas órdenes en la barra de comandos de Studio, en modo edición.

```lua
workspace:SetAttribute("StudioMode", "normal")
workspace:SetAttribute("StudioMode", "hard")
workspace:SetAttribute("StudioMode", "dream")
```

Abre **`lobby.rbxlx`** para probar los cuatro cuartos y el selector. Rojo permite sincronizar cambios durante el desarrollo. El viaje entre lugares requiere que ambos estén publicados en la misma experiencia. Los identificadores se encuentran en [Places.ts](src/common/shared/Places.ts).

Con [Lune](https://lune-org.github.io/docs) 0.11.2 en el PATH, **`npm test`** compila ambos lugares, revisa los ciclos de imports y ejecuta las pruebas de mapas, modos, cooperación, álbum y audio. El [recorrido de comprobación](docs/cinco-minutos-progreso.md) cubre el nuevo capítulo. Las pruebas del álbum de Vigilia se mantienen por separado.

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
  lobby/         la casa de los cuartos
    shared/      → ReplicatedStorage.Lobby        Config, Remotes, Story, appearances/ (Themes low-poly)
    server/      → ServerScriptService.Lobby      main.server.ts, Room (la casa), Boards (recorrido, récords y modificadores), Queue
    client/      → StarterPlayerScripts.Lobby     main.client.ts, QueueUi, ModsUi
tools/           gen_audio.py (genera los sonidos y SoundAtlas.ts), check-imports.mjs (detector de ciclos de imports)
assets/audio/    los 7 atlas de sonido y las 6 piezas de música (.ogg), listos para subir a Roblox
docs/            diseño de juego (diseno-loop.md), lore (lore.md), dirección de arte (direccion-arte.md) y
                 arquitectura (arquitectura.md)
```

Cada place mapea su propia carpeta (`Game` o `Lobby`) en `ReplicatedStorage`, `ServerScriptService` y `StarterPlayerScripts`, así que el código de un place nunca ve el del otro. Lo compartido vive solo en `Common`.

### Audio

Los dos lugares comparten siete atlas de efectos y seis archivos de música. Los 13 identificadores ya están configurados en [Sounds.ts](src/common/shared/Sounds.ts). La experiencia necesita permiso para reproducirlos. Consulta los [créditos y la guía de audio](assets/audio/README.md) antes de regenerarlos.

### Guardado

El progreso de Cinco minutos más dura lo que dura el servidor. En supervivencia se guardan récords, logros, coleccionables, fragmentos, cosméticos, las peticiones del visitante y algunos contadores, en el DataStore `Catalog.COLLECTION_DATASTORE` (`src/common/server/Collection.ts`; al guardar se une con lo que había, nunca se pierde nada). La tabla diaria usa un OrderedDataStore por fecha (`src/common/server/Records.ts`). Los dos places lo comparten porque están en la misma experiencia. Para probarlo en Studio activa _Game Settings → Security → Enable Studio Access to API Services_.

### Probar eventos de supervivencia en Studio

En la consola del servidor (Studio → _View → Command Bar_, modo servidor): `_G.forceEvent("Nido")` fuerza una carta del mazo ahora mismo (cualquier id de `Config.CARDS`).
