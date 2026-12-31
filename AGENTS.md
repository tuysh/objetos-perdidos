# AGENTS.md

Guía para cualquier agente de IA que trabaje en este repositorio (Claude Code, Gemini, Codex, Grok, Cursor, Vibe Kanban…). `CLAUDE.md` y `GEMINI.md` solo importan archivos: **edita este**, no aquellos.

**Lee primero, en este orden:**
1. `RULES.md`: restricciones duras (lo que nunca se hace y lo que siempre se comprueba).
2. Este archivo: cómo se trabaja y dónde vive cada cosa.
3. `docs/como-pensar.md`: el criterio del proyecto (prioridades, cómo abordar una tarea, cuándo detenerse).
4. La skill de tu tarea (§8) y, si continúas el trabajo de otro agente, su bitácora (§9).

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
npm ci         # instala los tipos, servicios y Biome
git lfs pull   # si los .ogg de assets/audio salen como punteros de texto de LFS
```

`<tipo>` es `feat`, `fix`, `refactor`, `docs` o `chore`; `<tarea>` en minúsculas con guiones (`fix/casa-flotando`).

Reglas:
- **Una tarea, un worktree, una rama.** No toques los worktrees ni las ramas de otros (`git worktree list` te dice cuáles hay), no hagas checkout de sus ramas y no cambies de rama dentro de tu worktree.
- **Puertos de Lunarc y Rojo.** La copia principal usa 34872 (lobby) y 34873 (juego). En un worktree usa otros (`lunarc dev lobby 34880`, `lunarc dev game 34881`…). Mira que estén libres con `ss -ltn`.
- **Commits solo cuando el usuario lo pida**, en tu rama (ver §7). Nada de `git push` salvo que lo pida.
- **Integrar a `main`, solo si el usuario lo pide** (es la única escritura permitida en la copia principal): en tu worktree, `git rebase main` y resuelve ahí los conflictos; compila (§6); luego `git -C /home/tush/Documentos/Roblox/objetos-perdidos merge --ff-only <tipo>/<tarea>`. Si `main` tiene cambios sin commit del usuario, no integres: avisa.
- **Al terminar** (ya integrada o descartada, y con permiso): `git worktree remove ../objetos-perdidos.worktrees/<tarea>` y `git branch -d <tipo>/<tarea>`.
- **Nunca:** `git push --force`, `git reset --hard` o `git clean` en la copia principal, borrar ramas ajenas, ni tocar `stash@{0}` (es del usuario).
- **Archivos generados en conflicto** (`src/common/shared/SoundAtlas.ts`, `assets/audio/*.ogg`): no los mezcles a mano; corre `python3 tools/gen_audio.py` en tu worktree y commitea lo que salga.

---

## 2. El proyecto

**Nueva dirección del capítulo 1 en 3D.** Empieza por [el mapa completo](mapas/capitulo-1/README.md) y las [decisiones de dirección](docs/direccion-dreamcore-decisiones.md). La etiqueta `direccion-dreamcore-v1` identifica el cambio. Si la tarea trata de Blender, el nuevo episodio, la carretera o la pradera, sigue `RULES.md` §F y las tres primeras skills de §8. Si retomas la tarea, lee la [bitácora](docs/direccion-dreamcore-progreso.md).

**Versión que ejecuta Roblox**

Juego de Roblox "Objetos Perdidos". El capítulo 1 se describe en **`docs/mundo-de-los-suenos.md`** y se prueba según `docs/pruebas-capitulo-1.md`. La fuente de verdad del diseño de supervivencia es **`docs/diseno-loop.md`** (loop, mazo de eventos, piedad, dificultad noche por noche, economía, muerte, finales, coop, métricas y su anexo de valores): léelo antes de tocar cualquier sistema. Los números van en `Config.ts` con los mismos nombres del anexo. `Objeto Perdido.md` es el documento original (ya superado donde choquen).

Otros documentos: `docs/direccion-arte.md` (todo lo visual, sonoro y de controles), `docs/lore.md` (la historia), `docs/modo-dificil.md` (el modo difícil; sus decisiones y su avance están en `docs/modo-dificil-decisiones.md` y `docs/modo-dificil-progreso.md`), `docs/arquitectura.md` (dónde vive cada cosa y cómo se conectan los módulos), `assets/audio/README.md` (audio, créditos y moderación de Roblox).

**Filosofía de código (K.I.S.S., estilo Go):** escrito en **TypeScript con Lunarc**. Priorizamos código explícito, descompactado, fácil de leer y mantener durante años sin depender de IA, por encima de micro-optimizaciones o abstracciones ingeniosas.

**MVP de Roblox.** La geometría, la UI y los efectos de los dos places se crean con `new Instance(...)` desde scripts. En cambio, las fuentes editables de los escenarios de Blender viven en `mapas/`, fuera de la sincronización de Rojo.

---

## 3. Comandos

Usa [Lunarc con Sloptor](README.md#instalar-en-linux) y Node.js. El [manifiesto](lunarc.toml) empaqueta `lobby.project.json` y `game.project.json` con Rojo. `default.project.json` sirve al compilador y al análisis de imports.

```bash
npm test                                       # build y pruebas de Lune, incluidos ciclos
npm run build                                  # lunarc build, genera game.rbxlx y lobby.rbxlx
npm run compile                                # lunarc compile, src/ → out/
npm run watch                                  # lunarc watch sin servidores
npm run typecheck                              # lunarc check
npm run check                                  # ciclos en out/ después de compilar
npm run verify                                 # tipos, pruebas, inspección y contratos en copias temporales
npm run format                                 # Biome
lunarc dev lobby 34880 --build                 # un lugar con puerto propio
lunarc dev game 34881 --build                  # alternativa para el juego
python3 tools/gen_audio.py                     # regenerar el audio y SoundAtlas.ts (ver §5)
```

Conecta el plugin de Rojo al puerto elegido y pulsa Play. Para servir el otro lugar a la vez usa `lunarc serve lobby 34880` si ya tienes el compilador del juego activo. Con `dev` o `watch` activo usa `lunarc test --no-compile`. Detén la sesión antes de ejecutar `npm run build` y `npm run check`. Las [instrucciones de MCP](README.md#skills-y-mcp-de-lunarc) explican la conexión de Studio por SSH.

---

## 4. Arquitectura

```
src/common/shared    → ReplicatedStorage.Common       (ambos places) Catalog, Fragments, Daily, Places, Net, CollectionRemotes,
                                                       LowPoly, Theme, Sfx, Sounds, SoundAtlas, Rig, Signal
src/common/client    → StarterPlayerScripts.Common    (ambos places) ui/, CollectionUi, Input, PromptUi, Shell, NameTags, animation/
src/common/server    → ServerScriptService.Common     (ambos places) Avatar, Collection, Records, TemplateCleanup
src/common/first     → ReplicatedFirst.Loading        pantalla de carga propia
src/common/character → Animate / RbxCharacterSounds vacíos (anulan los de Roblox)
src/game/{shared,server,client}  → ReplicatedStorage.Game / ServerScriptService.Game / StarterPlayerScripts.Game
src/lobby/{shared,server,client} → ReplicatedStorage.Lobby / ServerScriptService.Lobby / StarterPlayerScripts.Lobby
```

Reglas de la separación y estilo:
- **Aislamiento entre places:** el juego (`game/*`) y el lobby (`lobby/*`) nunca se importan entre sí; lo que usan los dos va en `src/common`. `src/common` nunca importa de `game/*` ni `lobby/*`.
- **Cero ciclos de imports (DAG estricto):** `TS.import` falla al cargar si hay dependencias circulares en runtime. `npm run check` (`tools/check-imports.mjs`) inspecciona el Luau compilado en `out/` y falla si existe algún ciclo. Los `import type` se borran al compilar y no crean aristas en runtime.
- **Un módulo de servidor = clase + singleton con `start()`:** p. ej. `class SharedRun { ... } export const Run = new SharedRun();`. Nada se ejecuta ni se conecta al importar el archivo (salvo definir constantes); todo arranca explícitamente desde `main.server.ts` o `main.client.ts`.
- **Arranque explícito (`main.server.ts` / `main.client.ts`):** en el servidor cada sistema se inicia en orden secuencial dentro de `pcall`; en el cliente cada módulo (`startHud`, `startMapUi`…) corre en su propio hilo con `task.spawn` + `pcall` para que uno lento o roto no bloquee a los demás. Lo preferido es que cada `startX()` del cliente solo haga `new LaClase().start()` (algunos módulos viejos todavía tienen lógica en `startX`; no los imites): la clase arma su interfaz en el constructor (un método `buildX()` por pieza) y conecta eventos en `start()`.
- **Funciones cortas y con nombre:** ninguna pasa de ~100 líneas; si hace varias cosas, cada una es un método que dice qué hace. Los números con significado van en constantes con nombre (los de diseño, en `Config.ts`). El formato lo pone Biome (`npm run format`).
- **Señales, Remotes y estado replicado tipados:** entre módulos del mismo lado se usa `Signal` (`common/shared/Signal`) en vez de `BindableEvent`. La red se define con `common/shared/Net` en `game/shared/Remotes.ts`, `lobby/shared/Remotes.ts` y `common/shared/CollectionRemotes.ts`. Los atributos replicados de `Workspace`, `Player` y `Character` se leen y escriben con `game/shared/WorldState.ts` (`readWorld`, `writeWorld`, `onWorldChanged`, `readPlayer`…), nunca con `GetAttribute` suelto.
- **Viaje lobby → juego:** `src/lobby/server/Departure.ts` teletransporta a una sola persona con `TeleportService.TeleportAsync` a un servidor reservado. Requiere los IDs en `common/shared/Places.ts` y no funciona en Studio.
- **Personajes:** `common/server/Avatar.ts` pone un `StarterCharacter` propio (R15 low-poly en pijama, sin apariencia de Roblox; esqueleto y ropa en `common/server/avatar/`) y `common/client/animation/Animator.ts` anima **en el cliente**, con `Motor6D.Transform`, todo modelo con el atributo `Rig` (`son`, `eco`, `npc`, `drowned`; los jugadores se animan aparte); los esqueletos se arman con `common/shared/Rig.ts`. El servidor solo mueve la raíz.
- `common/server/TemplateCleanup.ts` borra el `Baseplate` y el `SpawnLocation` de la plantilla de Studio (Rojo no los quita): los spawns propios van dentro de carpetas y se llaman `Spawn`.

Selección del recorrido y capítulo 1 en `src/game/`
- El vestíbulo envía `dream`, `normal` o `hard`. El servidor fija `Mode` una vez. En Studio, `StudioMode` selecciona el recorrido y por defecto se abre el capítulo.
- `shared/dream/` contiene el plano y los datos del álbum. `server/dream/` gestiona el progreso del grupo y los cruces de cada persona. `shared/appearances/dream/` construye los escenarios. `client/dream/` presenta el álbum, las pistas, el audio y el final.
- Los hallazgos del capítulo duran una partida. El archivo persistente de supervivencia conserva sus reglas.

Sistemas de supervivencia (`docs/diseno-loop.md` → `src/game/`):
- `server/run/Run.ts` es **la partida compartida** (una por servidor): objetos entregados a Sol, dónde está cada objeto perdido, piedad, medidor Verdad/Víctima (oculto: nunca se publica), modificadores (llegan en TeleportData desde el lobby), semilla del día (`Run.rng(propósito, n)`), bote del refugio y banderas tipadas del día/noche que dejan los eventos (`Run.dayFlags` / `Run.nightFlags`). Lo de cada jugador (dinero, bolsa, mejoras, grietas, racha) está en `server/run/PlayerData.ts`; usa `PlayerData.level(p, id)` (nivel efectivo: una mejora agrietada vale uno menos).
- `server/cycle/DayNight.ts`: día 1 más largo, atardecer (`duskStarted`), noche N de `Config.nightLength`, reloj 21:00–6:00 con `callTime` a las 3:17; los eventos pueden acelerar el tiempo, adelantar la noche o quitarla.
- `server/cycle/Deck.ts` roba una carta al amanecer (escuchando `Nights.dawnSettled`, después de pagar bonos) y a veces otra de noche al atardecer; cada carta es `server/cycle/events/<Id>.ts` registrada explícitamente en `server/cycle/events/registry.ts` con `start/stop/dusk/eligible` y sus números en `Config.EVENT[id]`. En Studio: `_G.forceEvent(id)`.
- `server/cycle/Nights.ts`: condiciones (se apilan, se anuncian al atardecer) y el amanecer (bono, racha, récords). `server/run/Death.ts` y `Bundle.ts`: bulto, mejora agrietada, grietas y cuándo vuelve cada uno — **los personajes no aparecen solos** (`CharacterAutoLoads = false` en `game.project.json`), los carga `Death`. `server/run/Endings.ts`: los tres finales, fin de partida, "El bucle sigue" y volver al lobby.
- `server/world/World.ts` (+ `refuge/*`) es el refugio por partes (compartidas) y la mesa de Sol (entregar, álbum, bote, teléfono). `server/npcs/` tiene la caja genérica `Dialogue.ts`, las ayudas `NpcKit.ts` y un archivo por personaje (`Cartero.ts`, `Oculista.ts`, `Visitor.ts`, `Others.ts`, `Nest.ts`). Decisiones de grupo: `server/run/Vote.ts`. El mapa y el minimapa están en `client/menus/map/` (`MapUi.ts`, `Minimap.ts`, `MapCanvas.ts`, `MapMarkers.ts`, `MapHelpers.ts`): las marcas de todos (`server/world/Markers.ts`), los hoyos de hoy (`Remotes.MapDug`) y los lugares que el servidor etiqueta con `MapIcons.add(parte, clave)`.
- Fragmentos de historia (27): `common/shared/Fragments.ts`; se dan con `Run.fragment(id)` (a todos los presentes). Lo persistente está en `common/server/Collection.ts` (logros, coleccionables, fragmentos, cosméticos, peticiones, contadores, récords) y la tabla diaria en `common/server/Records.ts`.

**Modo difícil (`docs/modo-dificil.md`):** mismo place, otro modo, fijo por servidor. El modo llega en el TeleportData (`common/shared/GameMode.ts`, lista blanca) y `Run.mode()` / `Run.isHard()` / `Run.rules()` lo exponen; en Studio se prueba con `workspace:SetAttribute("StudioMode", "hard")`. La ramificación ocurre **una sola vez**, en `main.server.ts` y `main.client.ts`. Lo exclusivo vive en `src/game/server/hard/`, `src/game/client/hard/`, `src/game/shared/story/hard/` y `src/game/shared/appearances/Hard*.ts`; nada fuera de `hard/` lo importa salvo esos dos `main`. Los números van en `Config.HardMode` y lo que cambia por modo, en `game/shared/Rules.ts`. Donde un sistema normal tenga que avisar al modo difícil, expone un gancho tipado (`Signal` o función asignable) y `HardServer` lo conecta. En Studio, además de `_G.forceEvent` y `_G.jumpTo`: `_G.hardNotes`, `_G.hardInvariants`, `_G.hardCold`, `_G.hardAfk`.

El Workspace no define geometría. En el juego, el terreno (zona jugable de `Config.MAP_SIZE` (768) con muros invisibles + anillo decorativo inalcanzable hasta `Config.WORLD_RADIUS`, plano en el refugio) lo genera `src/game/server/world/TerrainGen.ts` al arrancar: facetas low-poly (WedgeParts en `workspace.Ground`, alturas en `src/game/shared/Ground.ts`), y el anillo lejano y la decoración los pone el cliente (`client/world/FarRing.ts`, `Scenery.ts`) con la semilla `GroundSeed`; en el lobby, `src/lobby/server/Room.ts` construye la [parada 07](docs/lobby-individual-decisiones.md) con una cama y salidas individuales.

El servidor es autoritativo (dinero, inventario, excavación, daño); el cliente solo envía intenciones vía RemoteEvents y valida sus entradas en el servidor con `typeIs`. **La partida no se guarda**: cada partida empieza de cero. Entre partidas persiste solo la meta en `common/server/Collection.ts` (`award`, `giveCollectible`, `rollCollectible`, `giveFragment`, `giveSkin`, `completeRequest`, `addCounter`, `submitRecord`…).

**Mantenibilidad / refactors creativos:** antes de mover diálogos o modelos de personajes, lee `docs/arquitectura.md`. Copy en `src/game/shared/story/` (el lobby usa `src/lobby/shared/Story.ts`), apariencia en `src/game/shared/appearances/` (criaturas, Eco, NPCs, el visitante de la manta, campamento `Refuge`, objetos `Items`, pala/hoyo `Dig`, corredor, casa lejana, accesorios de eventos `EventProps`) y `src/lobby/shared/appearances/` (`Road`, `Stop`, `Bed`, `Morning` y `Timetable`). Lógica de IA/quests sin prosa ni `new Instance("Part")` de siluetas.

---

## 5. Dirección creativa, interfaz y audio

En los escenarios de Blender, la [guía de dirección](docs/direccion-dreamcore-decisiones.md) rige la luz, los materiales, la escala y el orden de las revelaciones.

En Roblox, sigue `docs/direccion-arte.md` para el aspecto, el audio y los controles.
- **Historia:** a Sol siempre se le trata como una cosa (nunca él/ella). Los textos nuevos, coherentes con `docs/lore.md`, y en `story/`, no en la lógica.
- **Estilo visual.** Dreamcore con arquitectura low-poly y detalle selectivo en las apariciones. Combina las primitivas de `common/shared/LowPoly.ts` con superficies curvas, capas de tela y ojos articulados según `docs/direccion-arte.md` (apartado 4). Las figuras fijas del capítulo usan pivotes locales y se retiran al salir de la sala. Lo que se mueve con física o con `PivotTo` desde el servidor se construye anclado y se suelda a una sola Part con `LowPoly.attach`.
- **Interfaz:** colores y fuentes solo de `common/shared/Theme.ts`; paneles y botones con `common/client/ui/` (modales: B cierra, LB/RB pestañas, el stick derecho desplaza la lista, eligen solo su primer botón con mando; las filas de `Ui.row` sin botón se recorren con la cruceta). Prompts con `KeyboardKeyCode` E/R/F (el mando se pone solo: X/Y/B, `common/client/PromptUi.ts`).
- **Iconos:** con `Ui.icon`, **nunca símbolos de texto** (✦ ♥ ⌂ ✕ ▲ ✉ →…): no están en las fuentes del tema y en consola salen como `[]`. En los textos, solo letras, números y puntuación (— “ ” … • ·).
- **Texto que crece solo** (AutomaticSize) en algo que aparece de golpe: llama `Ui.waitForFonts()` antes de mostrarlo, o se mide con la fuente de respaldo y se sale de su tarjeta.
- **Audio:** `tools/gen_audio.py` genera los atlas de efectos (sonidos hechos por código), descarga y trata la música (solo dominio público o CC0 de Wikimedia Commons, lista `TRACKS`; lo muy famoso se toca desde la partitura, `SCORES`) y escribe `src/common/shared/SoundAtlas.ts` (no se edita a mano). El código pide sonidos por nombre con `common/shared/Sfx.ts` (`play`/`at`/`loop`/`make`/`piece`; `nombre` sin número elige una variante `nombre.N` al azar).
- **Moderación de audio de Roblox** (ya nos moderó tres archivos; cada uno cuenta en contra de la cuenta del usuario): nada de grabaciones famosas (el filtro de copyright las reconoce aunque sean de dominio público), nada de ruido largo (lo confunde con "brown noise" y "rain sounds" registrados: viento, lluvia y fuego salen de la biblioteca con licencia de Roblox, `ROBLOX_LIBRARY` en `common/shared/Sfx.ts`) y nada de murmullos con vocales. Detalles en `assets/audio/README.md`.
- **IDs subidos:** `src/common/shared/Sounds.ts` tiene los IDs que el usuario subió a mano. No los borres ni los cambies salvo que te lo pida. El generador es determinista: si cambias un sonido, solo cambia su archivo; dile al usuario qué `.ogg` tiene que volver a subir.

---

## 6. Antes de entregar

1. `npm run build` (`lunarc build` de `game.rbxlx` y `lobby.rbxlx`) sin errores en tu worktree.
2. `npm run check` (`node tools/check-imports.mjs`) sin ciclos de imports.
3. Si cambiaste el audio: `python3 tools/gen_audio.py` y revisa con `git status` qué `.ogg` cambiaron.
4. Di qué probaste y qué no (casi nada se puede probar fuera de Studio).
5. Para `mapas/`, corre también `blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/blender-capitulo.py` desde la raíz. El detalle de las pruebas visuales está en `validar-mapa-blender`.

---

## 7. Commits

- Solo cuando el usuario lo pida, en la rama de tu worktree. Sigue la [lista para commits](.agents/skills/probar-y-entregar/references/committer.md). Si se solicita delegar el commit, está disponible el [agente de Codex `committer`](.codex/agents/committer.toml).
- Mensajes en español, `tipo: descripción` (≤ ~70 caracteres) y un cuerpo breve en viñetas.
- Los binarios de audio, imágenes y mapas van por Git LFS (`.gitattributes`). Revisa los punteros antes de entregar.
- Sin `git push` salvo que el usuario lo pida.

---

## 8. Skills: recetas para tareas frecuentes

Las guías del repositorio viven en [`.agents/skills/`](.agents/skills/). Codex lee cada `SKILL.md` directamente y usa `agents/openai.yaml` para el nombre, la descripción breve y el ejemplo del selector. En Codex puedes invocar una guía escribiendo `$` y su nombre. Por ejemplo, `$direccion-dreamcore` orienta el trabajo en el nuevo mapa.

Las 20 guías adicionales de Lunarc incluyen `lunarc-dev`, `lunarc-studio` y `lunarc-review`. Usa `lunarc skills search "tema"` para elegir una.

Lee la guía de la tarea antes de empezar. Las rutas de los comandos parten de la raíz del worktree. Grok usa el enlace `.grok/skills`. Los demás agentes pueden seguir los enlaces de la tabla.

| Skill | Cuándo leerla |
|---|---|
| [`direccion-dreamcore`](.agents/skills/direccion-dreamcore/SKILL.md) | Retomar la nueva dirección, diseñar un lugar, decidir qué se ve desde cada punto o revisar la continuidad del capítulo |
| [`modelar-escenarios-blender`](.agents/skills/modelar-escenarios-blender/SKILL.md) | Editar relieve, arquitectura, vallas, vegetación, cielo, iluminación o instancias en los archivos de `mapas/` |
| [`validar-mapa-blender`](.agents/skills/validar-mapa-blender/SKILL.md) | Comprobar recursos, cámaras, trayecto y escalas, renderizar una vista de prueba o revisar LFS |
| [`modo-dificil-implementar`](.agents/skills/modo-dificil-implementar/SKILL.md) | Consultar el plan, retomar una etapa y comprobar el modo difícil sin alterar el normal |
| [`sistema-servidor`](.agents/skills/sistema-servidor/SKILL.md) | Agregar un sistema nuevo del servidor (clase + `start()`, `main.server.ts`, señales, `Run.restarted`, sin ciclos) |
| [`remote-y-estado`](.agents/skills/remote-y-estado/SKILL.md) | Agregar un RemoteEvent tipado con validación, o estado replicado con `WorldState` |
| [`carta-del-mazo`](.agents/skills/carta-del-mazo/SKILL.md) | Agregar una carta o evento al mazo (`events/`, `registry.ts`, `Config`, `EventCopy`, `_G.forceEvent`) |
| [`pantalla-cliente`](.agents/skills/pantalla-cliente/SKILL.md) | Agregar UI o un módulo de cliente (`Ui`, `Theme`, mando, prompts, `waitForFonts`) |
| [`apariencia-y-animacion`](.agents/skills/apariencia-y-animacion/SKILL.md) | Crear o cambiar un modelo, una aparición, un rig o una animación de Roblox |
| [`sonido-nuevo`](.agents/skills/sonido-nuevo/SKILL.md) | Agregar o cambiar un sonido (`gen_audio.py`, `Sfx`, moderación de Roblox) |
| [`texto-e-historia`](.agents/skills/texto-e-historia/SKILL.md) | Escribir texto jugable (dónde va cada texto, reglas del lore) |
| [`probar-y-entregar`](.agents/skills/probar-y-entregar/SKILL.md) | Formatear, compilar, revisar ciclos, probar en Studio y preparar un commit autorizado |
| [`revisar-cambios`](.agents/skills/revisar-cambios/SKILL.md) | Revisar tu propio diff antes de entregar (bugs típicos, llamadores, modo normal intacto) |
| [`retomar-trabajo`](.agents/skills/retomar-trabajo/SKILL.md) | Continuar una tarea larga que dejó otro agente o una sesión cortada |

Si una skill dice algo distinto de lo que hace el código, manda el código: corrige la skill en tu worktree como parte de tu tarea.

---

## 9. Trabajo largo y relevos entre agentes

Las tareas grandes (como el modo difícil) se cortan: se acaba el uso, se cae la conexión o entra otro agente. Para que nadie empiece desde cero:

- **Bitácora:** cada tarea larga tiene `docs/<tarea>-progreso.md` en **su** worktree, con la lista de pasos (`[ ]`/`[x]`), 2 a 6 viñetas por paso hecho (qué, archivos, pendiente, cómo probar en Studio) y la sección "Cómo retomar".
- **Decisiones:** `docs/<tarea>-decisiones.md` guarda lo que se decidió donde el diseño era ambiguo. **Manda sobre cualquier plan.** Lo "a confirmar" es un valor por defecto que el usuario puede cambiar.
- **Plan:** si hay `docs/<tarea>-plan.json` o `.md`, es una guía, no una verdad. Si choca con el código o con las decisiones, gana el código o las decisiones.
- **Protocolo por paso**, sin importar quién lo haga:
  1. Leer la bitácora, las decisiones y el paso del plan, y comprobar el estado real (`git status`, `npm run build`, `npm run check`).
  2. Implementar solo ese paso.
  3. `npm run format`, `npm run build` y luego `npm run check` en verde. Revisar `git status` por si cambió algo que no tocaste.
  4. Revisar el propio diff con la skill `revisar-cambios`.
  5. Corregir y volver al punto 3.
  6. Marcar `[x]` y escribir las viñetas. No commitear salvo que el usuario lo pida.
- **Al retomar el trabajo de otro agente**, no te fíes de su resumen: lee su código y prueba sus afirmaciones (skill `retomar-trabajo`).
