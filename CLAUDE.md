# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Proyecto

Juego de Roblox "Cazadores de Objetos Perdidos". La fuente de verdad del diseño es **`docs/diseno-loop.md`** (loop, mazo de eventos, piedad, dificultad noche por noche, economía, muerte, finales, coop, métricas y su anexo de valores): léelo antes de tocar cualquier sistema. Los números van en `Config.luau` con los mismos nombres del anexo. `Objeto Perdido.md` es el documento original (ya superado donde choquen).

**Restricción MVP: ~90% código, lo mínimo visual.** Nada de modelos, assets ni trabajo en Studio. Todo (geometría, UI, efectos) se crea con `Instance.new` desde scripts: Parts de colores sólidos, `BillboardGui` para nombres, UI con Frames/TextLabels básicos. Prioriza mecánicas sobre apariencia.

## Comandos

Proyecto gestionado con [Rojo](https://rojo.space) 7.7.1 (no hay linter, formatter ni tests configurados). La experiencia tiene **dos places**, cada uno con su proyecto:

```bash
rojo build lobby.project.json -o lobby.rbxlx   # construir el lobby
rojo build game.project.json -o game.rbxlx     # construir el juego
rojo serve lobby.project.json                  # sincronizar con Studio (puerto 34872)
rojo serve game.project.json --port 34873      # el otro place a la vez, en otro puerto
```

Para probar: abrir el `.rbxlx` en Studio, conectar el plugin de Rojo y usar Play. Los `.rbxlx` y `sourcemap.json` están en `.gitignore`. Tras cualquier cambio, compila **ambos** proyectos: `src/common` entra en los dos.

## Arquitectura

```
src/common/shared → ReplicatedStorage.Common     (ambos places) Boot, Catalog, Places, Net, CollectionRemotes, Ui, CollectionUi, LowPoly,
                                                 Theme, Input, Sfx, Sounds, SoundAtlas, PromptUi, Shell, NameTags, Rig, Animator
src/common/server → ServerScriptService.Common   (ambos places) Avatar, Collection, Records, TemplateCleanup
src/common/first  → ReplicatedFirst.Loading      pantalla de carga propia
src/common/character → Animate / RbxCharacterSounds vacíos (anulan los de Roblox)
src/game/{shared,server,client}  → ReplicatedStorage.Shared / ServerScriptService.Server / StarterPlayerScripts.Client
src/lobby/{shared,server,client} → mismos destinos, pero en el place del lobby
```

Reglas de la separación:
- Cada place mapea **su** carpeta a `Shared`/`Server`/`Client`, así que `ReplicatedStorage.Shared.Config` es el Config del place actual. El juego y el lobby nunca se requieren entre sí; lo que usan los dos va en `src/common`.
- `src/common` no puede depender de `Shared` (no sabe en qué place está). Por eso `Collection` usa `Common.Catalog` y `Common.CollectionRemotes`, no `Config` ni `Remotes`.
- Remotes: cada place define su carpeta con `Common.Net.define(nombre, {...})`. Los de la colección (`Award`, `Collection`, `ClientEvent`) están en `Common.CollectionRemotes`.
- Viaje lobby → juego: `src/lobby/server/Queue.luau` teletransporta el grupo con `TeleportService:TeleportAsync` a un servidor reservado. Requiere los IDs en `Common.Places` y no funciona en Studio.
- Cada `init.server.luau`/`init.client.luau` arranca primero los módulos comunes y después los del place con `Common.Boot`: en el servidor `Boot.inOrder` (secuencial, el orden de `ORDER` importa); en el cliente `Boot.independent` (cada módulo en su hilo, para que uno lento o roto, p. ej. las mallas de `NubeConOjos`, no bloquee a `DialogueUi` y al resto). Un módulo que falla deja un `[Boot] ... falló al arrancar` en Output y los demás siguen.
- Personajes: `Common.Avatar` pone un `StarterCharacter` propio (R15 low-poly en pijama, sin apariencia de Roblox; `Avatar.ENABLED = false` lo apaga) y `Common.Animator` anima **en el cliente**, con `Motor6D.Transform`, todo modelo con el atributo `Rig` (`humanoid`, `son`, `eco`, `npc`, `drowned`); los esqueletos se arman con `Common.Rig`. El servidor solo mueve la raíz.
- `Common.TemplateCleanup` borra el `Baseplate` y el `SpawnLocation` de la plantilla de Studio (Rojo no los quita): los spawns propios van dentro de carpetas y se llaman `Spawn`.

Sistemas del juego (docs/diseno-loop.md → código):
- `server/Run.luau` es **la partida compartida** (una por servidor): objetos entregados a Sol, dónde está cada objeto perdido, piedad (D), medidor Verdad/Víctima (oculto: nunca se publica), modificadores (llegan en TeleportData desde el lobby), semilla del día (`Run.rng(propósito, n)`), bote del refugio y banderas del día/noche que dejan los eventos (`Run.dayFlag` / `Run.nightFlag`). Lo de cada jugador (dinero, bolsa, mejoras, grietas, racha) está en `PlayerData`; usa `PlayerData.level(p, id)` (nivel efectivo: una mejora agrietada vale uno menos).
- `server/DayNight.luau`: día 1 más largo, atardecer (`DuskStarted`), noche N de `Config.nightLength`, reloj 21:00–6:00 con `CallTime` a las 3:17; los eventos pueden acelerar el tiempo, adelantar la noche o quitarla.
- `server/Deck.luau` roba una carta al amanecer (y a veces otra de noche al atardecer); cada carta es `server/Events/<id>.luau` con `start/stop/dusk/eligible` y sus números en `Config.EVENT[id]`. En Studio: `_G.forceEvent(id)`.
- `server/Nights.luau`: condiciones (se apilan, se anuncian al atardecer) y el amanecer (bono, racha, récords). `server/Death.luau`: bulto, mejora agrietada, grietas y cuándo vuelve cada uno — **los personajes no aparecen solos** (`CharacterAutoLoads = false` en `game.project.json`), los carga `Death`. `server/Endings.luau`: los tres finales, fin de partida, "El bucle sigue" y volver al lobby.
- `server/World.luau` es el refugio por partes (compartidas) y la mesa de Sol (entregar, álbum, bote, teléfono). `server/Npcs/` tiene un archivo por personaje; cualquier sistema puede usar la caja de diálogo con `Npcs.define(id, def)`. Decisiones de grupo: `server/Vote.luau`. El mapa y el minimapa son `client/MapUi.luau`: las marcas de todos (`server/Markers.luau`), los hoyos de hoy (`Remotes.MapDug`) y los lugares que el servidor etiqueta con `Shared.MapIcons.add(parte, clave)`.
- Fragmentos de historia (27): `Common.Fragments`; se dan con `Run.fragment(id)` (a todos los presentes). Lo persistente está en `Common.Collection` (logros, coleccionables, fragmentos, cosméticos, peticiones, contadores, récords) y la tabla diaria en `Common.Records`.

Convenciones de Rojo para nombres de archivo (Luau):
- `init.server.luau` / `init.client.luau` convierten la carpeta en un Script/LocalScript; los demás `.luau` de esa carpeta son ModuleScripts hijos.
- `*.server.luau` → Script, `*.client.luau` → LocalScript, `*.luau` → ModuleScript.

El Workspace no define geometría. En el juego, el terreno (zona jugable de `Config.MAP_SIZE` (768) con muros invisibles + anillo decorativo inalcanzable hasta `Config.WORLD_RADIUS`, plano en el refugio) lo genera `src/game/server/TerrainGen.luau` al arrancar: facetas low-poly (WedgeParts en `workspace.Ground`, alturas en `shared/Ground.luau`; `Config.LOWPOLY_GROUND = false` vuelve al Terrain de vóxeles), y el anillo lejano y la decoración los pone el cliente (`FarRing`, `Scenery`) con la semilla `GroundSeed`; en el lobby, `src/lobby/server/Room.luau` construye la casa (pasillo + un cuarto con camas por tamaño de grupo, `Config.BEDROOMS`). Cualquier geometría adicional debe crearse desde código del servidor o declararse en el `*.project.json`, porque los places se reconstruyen desde el repo.

El servidor es autoritativo (dinero, inventario, excavación, daño); el cliente solo envía intenciones vía RemoteEvents/RemoteFunctions. **La partida no se guarda**: cada partida empieza de cero. Entre partidas persiste solo la meta (sin poder de combate): logros, coleccionables, fragmentos, cosméticos, peticiones del visitante, contadores y récords (`src/common/server/Collection.luau`, catálogos en `src/common/shared/Catalog.luau` y `Fragments.luau`), compartidos por ambos places. Los módulos del juego requieren `ServerScriptService.Common.Collection` al inicio del archivo (`award`, `give`, `rollCollectible`, `fragment`, `skin`, `request`, `addCounter`, `record`…).

Dirección creativa: espacio liminal / dreamcore, incómodo y sin sentido pero jugable. **Todo lo visual, sonoro y de controles sigue `docs/direccion-arte.md`** (paleta, fuentes, animación, mando de Xbox, qué se quitó de Roblox, cómo agregar cosas): colores y fuentes solo de `Common.Theme`, paneles y botones con `Common.Ui` (modales: B cierra, LB/RB pestañas, eligen solo su primer botón con mando), prompts con `KeyboardKeyCode` E/R/F (el mando se pone solo: X/Y/B, `Common.PromptUi`); iconos con `Ui.icon`, nunca símbolos de texto (✦ ♥ ⌂ ✕: en consola salen como `[]`). A Sol siempre se le trata como una cosa (nunca él/ella). La historia de referencia está en `docs/lore.md`: mantén los textos nuevos coherentes con ella. Audio: `tools/gen_audio.py` genera los atlas de efectos, descarga y trata la música (solo dominio público o CC0 de Wikimedia Commons, lista `TRACKS`; lo muy famoso se toca desde la partitura, `SCORES`, porque el filtro de copyright de Roblox reconoce las grabaciones; nada de ruido largo en lo que se sube (el filtro lo confunde con "brown noise" registrado): viento, lluvia y fuego vienen de la biblioteca con licencia de Roblox, `LIBRARY` en `Common.Sfx`; un `mus_*.ogg` por pieza; créditos y qué hacer si Roblox modera un audio en `assets/audio/README.md`) y escribe `Common.SoundAtlas` (dónde está cada sonido; no se edita a mano). El código pide sonidos por nombre con `Common.Sfx` (`play`/`at`/`loop`/`make`/`piece`; `nombre` sin número elige una variante `nombre.N` al azar). Los IDs de los archivos subidos van en `Common.Sounds` (basta el número; vacío = mudo, salvo los ambientes con respaldo en `Sfx`). Un sonido nuevo = una función en `gen_audio.py` y volver a subir ese atlas.

**Mantenibilidad / refactors creativos:** antes de mover diálogos o modelos de personajes, lee `docs/arquitectura.md`. Objetivo: copy en `src/game/shared/Story` (el lobby usa `src/lobby/shared/Story.luau`), apariencia en `src/game/shared/Appearances` (criaturas, Eco, NPCs, campamento `Refuge`, objetos `Items`, pala/hoyo `Dig`, corredor, casa lejana) y `src/lobby/shared/Appearances` (muebles y un tema de estética de internet por cuarto en `Themes`). Estilo visual: low-poly + dreamcore, con las primitivas de `Common.LowPoly` (triángulos de WedgeParts, sólidos facetados, prismas, cajas biseladas). Lo que se mueve con física o con `PivotTo` desde el servidor se construye anclado y se suelda a una sola Part con `LowPoly.attach`. Lógica de IA/quests sin prosa ni `Instance.new` de siluetas. No mezclar extracción de Story y Appearances en el mismo PR gigante.
