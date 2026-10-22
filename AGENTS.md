# AGENTS.md

Guía para cualquier agente de IA que trabaje en este repositorio (Claude Code, Codex, Cursor, Vibe Kanban…). `CLAUDE.md` solo importa este archivo: **edita este**, no aquel.

---

## 1. Trabaja siempre en un git worktree (obligatorio)

Varios agentes trabajan a la vez sobre este repo. La copia principal (`/home/tush/Documentos/Roblox/objetos-perdidos`, rama `main`) es del usuario: **nunca edites, compiles ni hagas commit ahí**. Cada tarea va en su propio worktree con su propia rama.

**¿Ya estás en un worktree?** Compruébalo antes de tocar nada:

```bash
[ "$(git rev-parse --git-dir)" != "$(git rev-parse --git-common-dir)" ] && echo "worktree: trabaja aquí" || echo "copia principal: crea un worktree"
```

- Si te lanzaron dentro de uno (por ejemplo Vibe Kanban, en `/var/tmp/vibe-kanban/worktrees/…`), trabaja ahí y no crees otro.
- Si estás en la copia principal, crea uno junto al repo (no dentro):

```bash
git worktree add ../objetos-perdidos.worktrees/<tarea> -b <tipo>/<tarea> main
cd ../objetos-perdidos.worktrees/<tarea>
git lfs pull   # si los .ogg de assets/audio salen como punteros de texto de LFS
```

`<tipo>` es `feat`, `fix`, `refactor`, `docs` o `chore`; `<tarea>` en minúsculas con guiones (`fix/casa-flotando`).

Reglas:
- **Una tarea, un worktree, una rama.** No toques los worktrees ni las ramas de otros (`git worktree list` te dice cuáles hay), no hagas checkout de sus ramas y no cambies de rama dentro de tu worktree.
- **`rojo serve` con puertos propios:** la copia principal usa 34872 (lobby) y 34873 (juego). En un worktree usa otros (`--port 34880`, `34881`…); mira que estén libres con `ss -ltn`.
- **Commits solo cuando el usuario lo pida**, en tu rama (ver §7). Nada de `git push` salvo que lo pida.
- **Integrar a `main`, solo si el usuario lo pide:** en tu worktree, `git rebase main` y resuelve ahí los conflictos; compila (§6); luego `git -C /home/tush/Documentos/Roblox/objetos-perdidos merge --ff-only <tipo>/<tarea>`. Si `main` tiene cambios sin commit del usuario, no integres: avisa.
- **Al terminar** (ya integrada o descartada, y con permiso): `git worktree remove ../objetos-perdidos.worktrees/<tarea>` y `git branch -d <tipo>/<tarea>`.
- **Nunca:** `git push --force`, `git reset --hard` o `git clean` en la copia principal, borrar ramas ajenas, ni tocar `stash@{0}` (es del usuario).
- **Archivos generados en conflicto** (`src/common/shared/SoundAtlas.luau`, `assets/audio/*.ogg`): no los mezcles a mano; corre `python3 tools/gen_audio.py` en tu worktree y commitea lo que salga.

---

## 2. El proyecto

Juego de Roblox "Cazadores de Objetos Perdidos". La fuente de verdad del diseño es **`docs/diseno-loop.md`** (loop, mazo de eventos, piedad, dificultad noche por noche, economía, muerte, finales, coop, métricas y su anexo de valores): léelo antes de tocar cualquier sistema. Los números van en `Config.luau` con los mismos nombres del anexo. `Objeto Perdido.md` es el documento original (ya superado donde choquen).

Otros documentos: `docs/direccion-arte.md` (todo lo visual, sonoro y de controles), `docs/lore.md` (la historia), `docs/arquitectura.md` (dónde vive cada cosa), `assets/audio/README.md` (audio, créditos y moderación de Roblox).

**Restricción MVP: ~90% código, lo mínimo visual.** Nada de modelos, assets ni trabajo en Studio. Todo (geometría, UI, efectos) se crea con `Instance.new` desde scripts. Prioriza mecánicas sobre apariencia.

---

## 3. Comandos

Proyecto gestionado con [Rojo](https://rojo.space) 7.7.1 (no hay linter, formatter ni tests configurados). La experiencia tiene **dos places**, cada uno con su proyecto:

```bash
rojo build lobby.project.json -o lobby.rbxlx   # construir el lobby
rojo build game.project.json -o game.rbxlx     # construir el juego
rojo serve lobby.project.json                  # sincronizar con Studio (puerto 34872; en un worktree, otro)
rojo serve game.project.json --port 34873      # el otro place a la vez, en otro puerto
python3 tools/gen_audio.py                     # regenerar el audio (ver §5)
```

Para probar: abrir el `.rbxlx` en Studio, conectar el plugin de Rojo y usar Play. Los `.rbxlx` y `sourcemap.json` están en `.gitignore`. Tras cualquier cambio, compila **ambos** proyectos: `src/common` entra en los dos.

---

## 4. Arquitectura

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
- Cada `init.server.luau`/`init.client.luau` arranca primero los módulos comunes y después los del place con `Common.Boot`: en el servidor `Boot.inOrder` (secuencial, el orden de `ORDER` importa); en el cliente `Boot.independent` (cada módulo en su hilo, para que uno lento o roto no bloquee al resto). Un módulo que falla deja un `[Boot] ... falló al arrancar` en Output y los demás siguen. Los módulos de ayuda que no arrancan solos (p. ej. `client/Eye.luau`) no van en la lista.
- Personajes: `Common.Avatar` pone un `StarterCharacter` propio (R15 low-poly en pijama, sin apariencia de Roblox; `Avatar.ENABLED = false` lo apaga) y `Common.Animator` anima **en el cliente**, con `Motor6D.Transform`, todo modelo con el atributo `Rig` (`humanoid`, `son`, `eco`, `npc`, `drowned`); los esqueletos se arman con `Common.Rig`. El servidor solo mueve la raíz.
- `Common.TemplateCleanup` borra el `Baseplate` y el `SpawnLocation` de la plantilla de Studio (Rojo no los quita): los spawns propios van dentro de carpetas y se llaman `Spawn`.

Sistemas del juego (`docs/diseno-loop.md` → código):
- `server/Run.luau` es **la partida compartida** (una por servidor): objetos entregados a Sol, dónde está cada objeto perdido, piedad, medidor Verdad/Víctima (oculto: nunca se publica), modificadores (llegan en TeleportData desde el lobby), semilla del día (`Run.rng(propósito, n)`), bote del refugio y banderas del día/noche que dejan los eventos (`Run.dayFlag` / `Run.nightFlag`). Lo de cada jugador (dinero, bolsa, mejoras, grietas, racha) está en `PlayerData`; usa `PlayerData.level(p, id)` (nivel efectivo: una mejora agrietada vale uno menos).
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

**Mantenibilidad / refactors creativos:** antes de mover diálogos o modelos de personajes, lee `docs/arquitectura.md`. Copy en `src/game/shared/Story` (el lobby usa `src/lobby/shared/Story.luau`), apariencia en `src/game/shared/Appearances` (criaturas, Eco, NPCs, campamento `Refuge`, objetos `Items`, pala/hoyo `Dig`, corredor, casa lejana) y `src/lobby/shared/Appearances` (muebles y un tema de estética de internet por cuarto en `Themes`). Lógica de IA/quests sin prosa ni `Instance.new` de siluetas. No mezclar extracción de Story y Appearances en el mismo PR gigante.

---

## 5. Dirección creativa, interfaz y audio

Espacio liminal / dreamcore, incómodo y sin sentido pero jugable. **Todo lo visual, sonoro y de controles sigue `docs/direccion-arte.md`** (paleta, fuentes, animación, mando de Xbox, qué se quitó de Roblox, cómo agregar cosas).

- **Historia:** a Sol siempre se le trata como una cosa (nunca él/ella). Los textos nuevos, coherentes con `docs/lore.md`, y en `Story`, no en la lógica.
- **Estilo visual:** low-poly + dreamcore con las primitivas de `Common.LowPoly` (triángulos de WedgeParts, sólidos facetados, prismas, cajas biseladas). Lo que se mueve con física o con `PivotTo` desde el servidor se construye anclado y se suelda a una sola Part con `LowPoly.attach`.
- **Interfaz:** colores y fuentes solo de `Common.Theme`; paneles y botones con `Common.Ui` (modales: B cierra, LB/RB pestañas, el stick derecho desplaza la lista, eligen solo su primer botón con mando; las filas de `Ui.row` sin botón se recorren con la cruceta). Prompts con `KeyboardKeyCode` E/R/F (el mando se pone solo: X/Y/B, `Common.PromptUi`).
- **Iconos:** con `Ui.icon`, **nunca símbolos de texto** (✦ ♥ ⌂ ✕ ▲ ✉ →…): no están en las fuentes del tema y en consola salen como `[]`. En los textos, solo letras, números y puntuación (— “ ” … • ·).
- **Texto que crece solo** (AutomaticSize) en algo que aparece de golpe: llama `Ui.fontsReady()` antes de mostrarlo, o se mide con la fuente de respaldo y se sale de su tarjeta.
- **Audio:** `tools/gen_audio.py` genera los atlas de efectos (sonidos hechos por código), descarga y trata la música (solo dominio público o CC0 de Wikimedia Commons, lista `TRACKS`; lo muy famoso se toca desde la partitura, `SCORES`) y escribe `Common.SoundAtlas` (no se edita a mano). El código pide sonidos por nombre con `Common.Sfx` (`play`/`at`/`loop`/`make`/`piece`; `nombre` sin número elige una variante `nombre.N` al azar).
- **Moderación de audio de Roblox** (ya nos moderó tres archivos; cada uno cuenta en contra de la cuenta del usuario): nada de grabaciones famosas (el filtro de copyright las reconoce aunque sean de dominio público), nada de ruido largo (lo confunde con "brown noise" y "rain sounds" registrados: viento, lluvia y fuego salen de la biblioteca con licencia de Roblox, `LIBRARY` en `Common.Sfx`) y nada de murmullos con vocales. Detalles en `assets/audio/README.md`.
- **IDs subidos:** `src/common/shared/Sounds.luau` tiene los IDs que el usuario subió a mano. No los borres ni los cambies salvo que te lo pida. El generador es determinista: si cambias un sonido, solo cambia su archivo; dile al usuario qué `.ogg` tiene que volver a subir.

---

## 6. Antes de entregar

1. `rojo build lobby.project.json -o lobby.rbxlx` y `rojo build game.project.json -o game.rbxlx` sin errores (en tu worktree; los `.rbxlx` están ignorados).
2. Si en la máquina existen las herramientas de Luau en `~/.cache/claude-luau/` (`luau-compile`, `luau-lsp`), `~/.cache/claude-luau/check.sh` compila todo y compara los avisos de tipos con los de antes (trabaja sobre el repo o worktree donde lo corras).
3. Si cambiaste el audio: `python3 tools/gen_audio.py` y revisa con `git status` qué `.ogg` cambiaron.
4. Di qué probaste y qué no (casi nada se puede probar fuera de Studio).

---

## 7. Commits

- Solo cuando el usuario lo pida, en la rama de tu worktree. En Claude Code, con el agente `committer` (`.claude/agents/`).
- Mensajes en español, `tipo: descripción` (≤ ~70 caracteres) y un cuerpo breve en viñetas.
- Los `.ogg` van por Git LFS (`.gitattributes`); nada de binarios grandes fuera de LFS.
- Sin `git push` salvo que el usuario lo pida.
