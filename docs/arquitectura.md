# Arquitectura (mantenible por humanos)

## Estado

Hecho en el código (el juego se comporta igual; cambió dónde vive cada cosa):

- **Textos** en `src/game/shared/Story/`. Empieza por `init.luau`: ahí está el índice de qué archivo editar.
- **Siluetas y modelos** en `src/game/shared/Appearances/`. Criatura, Eco, maniquí de NPC, Ahogado, corredor, casa lejana, campamento (`Refuge`), objetos (`Items`) y pala/hoyo (`Dig`), todos low-poly con `Common.LowPoly`. La IA y la lógica siguen en `server/`.
- **Esqueletos y animación:** los modelos que se mueven tienen huesos (`Common.Rig`) y el atributo `Rig`; los anima `Common.Animator` en el cliente. El servidor solo mueve la raíz (`PivotTo` / física) y deja pistas en atributos (`DigAt`, el modo de la criatura…). Cambiar cómo camina algo no toca su IA.
- **Estilo, sonido y controles** (ver `docs/direccion-arte.md`): colores y fuentes en `Common.Theme`; paneles, botones y navegación con mando en `Common.Ui`; glifos en `Common.Input`; prompts en `Common.PromptUi`; la UI de Roblox que se quita, en `Common.Shell`; sonidos por nombre con `Common.Sfx` (atlas generados por `tools/gen_audio.py`). El personaje del jugador es `Common.Avatar`.

Pendiente (ver el plan más abajo): partir `Npcs.luau` en un archivo por personaje, y carpetas `ui/` / `fx/` en el cliente. Los puestos del Cartero y la Oculista (buzón, tabla, gorra) siguen junto a la misión, a propósito.

### Dos places: lobby y juego

La experiencia se divide en dos places con un proyecto de Rojo cada uno (`lobby.project.json`, `game.project.json`):

```
src/
  common/   lo que usan los dos places: colección (Catalog, Collection, CollectionUi), Ui, Theme, Sfx, Avatar, Animator, Net, Places
  game/     el juego (todo lo que describe el resto de este documento)
  lobby/    casa con cuartos (1, 2, 4, 6) + una cola por cuarto que teletransporta al juego (Room, Queue, QueueUi)
```

- Cada place mapea su carpeta a `ReplicatedStorage.Shared` y `ServerScriptService.Server`. El código de un place nunca ve al otro, y `common` no depende de ninguno.
- **Las rutas del resto de este documento** (`server/`, `client/`, `shared/Story`, …) son relativas a `src/game/`.
- El lobby sigue las mismas reglas a pequeña escala: números en `Config.luau`, textos en `Story.luau` y lógica sin prosa.

---

# Propuesta original

Este documento revisa la estructura actual del MVP y propone cómo reorganizarla **antes** de cambiar historia/diálogos y modelos de personajes. El objetivo no es “más abstracción”, sino que una persona pueda encontrar, editar y revisar cambios sin leer mil líneas de lógica mezclada.

## Diagnóstico

### Lo que ya funciona

- Separación clara **server / client / shared** vía Rojo (`default.project.json`).
- Servidor autoritativo; cliente solo UI, FX e intenciones.
- `Config.luau` concentra números de diseño.
- Boot explícito en `init.server.luau` / `init.client.luau` (orden conocido).
- `docs/lore.md` existe como biblia editorial.

### Dónde duele (hoy)

| Problema | Evidencia | Impacto al cambiar historia / modelos |
| --- | --- | --- |
| **Textos mezclados con sistemas** | Diálogos en `Npcs.luau` (~1000 líneas), Eco en `Companion.luau`, Sol en `NoteUi`/`SolMessages`, visiones en `VisionUi`, letreros en `Liminal`, etc. | Cambiar tono o trama implica tocar 15+ archivos y riesgo de romper quests. |
| **Apariencia mezclada con IA** | `Creature`, `Companion`, `Npcs` construyen Parts **y** mueven/cazan/dialogan en el mismo módulo. | Sustituir Parts por modelos de Studio obliga a reescribir comportamiento. |
| **Módulos “dios”** | `Npcs` 1003, `Companion` 688, `Sewer` 614, `Liminal` 535, `Creature` 466 líneas. | Difícil de navegar para un humano; PRs grandes e inrevisables. |
| **lore.md no conecta con runtime** | La historia jugable no se carga desde datos; se duplica a mano. | Inconsistencias (p. ej. “doce segundos” en prosa vs `NEST_TIME` en código). |
| **Varias UIs de “voz”** | `DialogueUi` (árbol), billboard de Eco, notas de Sol, visión fullscreen, `Notify`. | Mismo personaje/tono editado con formatos distintos (`%n`, `a\|b`, RichText…). |
| **Carpetas planas** | ~15 scripts server + ~25 client sin subdominios. | No hay mapa mental: “¿dónde está el Cartero?” → hay que buscar. |

### Mapa rápido: quién habla y dónde está el texto

```
lore.md ──(solo humanos)──► coherencia manual
                              │
Npcs.luau          ──Dialogue──► DialogueUi
Companion.luau     ──Billboard─► Eco
NoteUi / SolMessages ──────────► Sol (cliente)
VisionUi / Border / Hud / … ───► set-pieces
Liminal / Sewer / Creature ────► mundo / muerte / notify
```

### Mapa rápido: quién se ve y dónde se construye

| Entidad | Apariencia | Comportamiento |
| --- | --- | --- |
| Cartero / Oculista / Otros / Visitante | `Npcs.luau` (`figure`, builders) | mismo archivo (quests, sway) |
| Eco | `Companion.luau` (`build`, `deformModel`) | mismo archivo (follow, sniff) |
| Criatura / hijo | `Creature.luau` (`shape`, `buildModel`) | mismo archivo (chase, breach) |
| Ahogado | `Sewer.luau` | mismo archivo |
| Alucinación / Runner | cliente | solo FX local |
| Sol | sin modelo 3D (texto/UI) | — |

No hay `Config.MODELS` ni placeholders de `rbxassetid` para personajes (solo el patrón de `Config.SOUNDS` para audio).

---

## Principios (para humanos y para IAs)

1. **Datos vs código.** Textos, árboles de diálogo y definiciones de apariencia viven en módulos de *datos*. La lógica solo lee claves y ejecuta handlers.
2. **Un sitio por preocupación.** “Cambiar lo que dice el Cartero” → una carpeta. “Cambiar cómo se ve Eco” → otra. “Cambiar cómo persigue la criatura” → otra.
3. **Contratos estables, implementaciones intercambiables.** Un modelo nuevo debe cumplir PrimaryPart / Head / tags; el AI no debe conocer tamaños de Parts.
4. **Migración incremental.** No reescribir el juego de golpe. Extraer primero Story y Appearances; luego partir módulos dios.
5. **lore.md sigue siendo la biblia**, pero el *runtime* lee `src/shared/Story/*`. Si divergen, gana el código jugable y se actualiza el lore.

---

## Estructura objetivo

Rojo admite subcarpetas como ModuleScripts hijos. Propuesta:

```
src/
  shared/
    Config.luau              # números, ids, posiciones (sin prosa larga)
    Remotes.luau
    Story/                   # ★ TODO el copy jugable
      Characters.luau        # nombres en pantalla + regla Sol-como-cosa
      SolNotes.luau          # notas día 1..N
      SolAmbient.luau        # EARLY/MID/LATE + reacciones al encontrar
      EcoLines.luau          # pools ambient + situacionales (claves)
      NpcDialogues.luau      # árboles Cartero/Oculista/Otros/Visitante
      Visions.luau           # visión luna roja + carta
      WorldCopy.luau         # Border, letreros, Nivel 0, TV, Pasillo
      SystemLines.luau       # muerte, alcantarilla, night mods, notify por id
    Appearances/             # ★ fábricas de modelo (Parts hoy, assets mañana)
      Creature.luau
      Companion.luau
      Npc.luau               # Cartero, Oculista, Otros, Visitante
      SewerChaser.luau
      init.luau              # API: create(id, opts) + fallback Parts

  server/
    init.server.luau
    systems/                 # (fase 2) DayNight, Digging, Shop, …
    characters/              # (fase 2) Creature, Companion, Npcs — solo lógica
    world/                   # (fase 2) TerrainGen, World, Liminal, Sewer
    # Mientras tanto: los .luau actuales se adelgazan in-place

  client/
    init.client.luau
    ui/                      # (fase 2) Hud, ShopUi, MapUi, DialogueUi, NoteUi…
    fx/                      # (fase 2) Vhs, CreatureFx, Hallucination…
    # Renderers de historia solo consumen Shared.Story
```

### Forma de los diálogos (datos)

```lua
-- shared/Story/NpcDialogues.luau (idea)
Cartero = {
	speaker = "El Cartero",
	states = {
		none = {
			lines = { "…", "…" },
			options = {
				{ id = "need", label = "¿Qué necesitas?" },
				{ id = "bye", label = "Hasta luego." },
			},
		},
		active = { lines = { "…" }, options = { … } },
		hasItem = { … },
		done = { … },
	},
}
```

En `Npcs.luau` quedan solo: leer estado del quest → elegir `states[phase]` → `FireClient` → en `choose`, `if option == "need" then …` (handlers, sin prosa).

### Forma de apariencias (contrato)

```lua
-- shared/Appearances (idea)
-- Config.MODELS = { Creature = "", Eco = "", Cartero = "", … }  -- vacío = Parts

Appearances.create("Creature", { silentNight = false })
-- Devuelve Model con:
--   PrimaryPart / HumanoidRootPart
--   Attachment o Part "Head" (billboards / prompts)
--   CollectionService tag "Creature" (FX deja de usar Name == "Criatura")
--   Opcional: Humanoid + HipHeight acordado
```

Mismo patrón que audio: ID vacío → builder procedural actual; ID lleno → clonar desde `ReplicatedStorage.Assets` o `InsertService` / asset id.

---

## Plan de migración (fases)

### Fase 0 — Documentar

- Este documento + actualización breve de `README` / `CLAUDE.md`. Hecho.

### Fase 1 y 2 — hechas en lo esencial

- `src/shared/Story/` ya alimenta notas, diálogos, Eco, visiones, letreros y avisos de sistema.
- `src/shared/Appearances/` ya construye criatura, Eco, maniquí de NPC y Ahogado.
- Los puestos (buzón, tabla optométrica) y la manta del visitante siguen en `server/Npcs.luau`, junto a la misión.

### Fase 1 — Extraer Story (prioridad alta)

**Por qué primero:** es el cambio de contenido más inminente y el de menor riesgo si se hace mecánico.

1. Crear `src/shared/Story/` y mover strings **sin** cambiar comportamiento.
2. Orden sugerido (de más fácil a más delicado):
   1. `SolNotes`, `SolAmbient`, `Visions`, `WorldCopy` / Border
   2. `EcoLines`
   3. `NpcDialogues` (mantener ids de opción `need`/`give`/…)
   4. `SystemLines` (notifies / muerte / night mods)
3. Regla: ningún literal de diálogo nuevo fuera de `Story/`.
4. Checklist humana: al editar copy, abrir `docs/lore.md` + el archivo Story del personaje.

**Criterio de hecho:** se puede reescribir el Cartero y las notas de Sol sin abrir `Npcs.luau` ni `NoteUi.luau` más allá de un `require`.

### Fase 2 — Extraer Appearances (prioridad alta)

1. Crear `src/shared/Appearances/` (o `server/Appearances` si debe ser solo servidor; lo compartido ayuda a FX cliente coherentes).
2. Mover `figure` / `build` / `shape` / `buildChaser` a fábricas.
3. Añadir `Config.MODELS` + tags CollectionService.
4. Actualizar `CreatureFx` para buscar por tag, no por nombre.
5. Dejar deform de Eco como `Appearances.create("Eco", { deform = n })` regenerable.

**Criterio de hecho:** se puede pegar un modelo de Studio en `assets/models` (o ReplicatedStorage vía Rojo) y activarlo con un asset id, sin tocar la IA.

### Fase 3 — Partir módulos dios y carpetas por dominio

1. `Npcs.luau` → `Npcs/Cartero.luau`, `Oculista.luau`, `Others.luau`, `Visitor.luau` + `init` orquestador.
2. Carpetas `server/characters`, `server/world`, `client/ui`, `client/fx` cuando el diff sea mecánico.
3. `init.*.luau` importa por dominio, no una lista plana de 25 nombres.

### Fase 4 — Higiene (opcional)

- Script en `tools/` que liste claves de `Story/` y avise motifs de lore duplicados (fuera de Roblox).
- Comentario de cabecera en cada módulo: *qué hace / qué no hace / dependencias*.
- Evitar números en prosa: referenciar `Config` o constantes con nombre (`NEST_TIME`) desde el texto generado, o comentar “mantener en sync con Config.X”.

---

## Qué no hacer

- No meter markdown de `lore.md` en el runtime de Roblox.
- No crear un framework de diálogos genérico tipo RPG completo: el juego tiene ~4 árboles y pools; tablas + handlers bastan.
- No mover números de balance fuera de `Config` “por capas”.
- No reorganizar carpetas y textos en el mismo PR gigante: diffs imposibles de revisar.

---

## Guía rápida: “quiero cambiar X”

| Quiero… | Hoy | Después (objetivo) |
| --- | --- | --- |
| Reescribir notas de Sol | `client/NoteUi.luau` | `shared/Story/SolNotes.luau` |
| Cambiar diálogo del Cartero | `server/Npcs.luau` (enterrado) | `shared/Story/NpcDialogues.luau` |
| Añadir frase de Eco | `server/Companion.luau` | `shared/Story/EcoLines.luau` |
| Cambiar modelo de la criatura | `server/Creature.luau` `shape` | `Appearances` + `Config.MODELS.Creature` |
| Cambiar look de Eco / deform | `Companion.build` / `deformModel` | `Appearances.create("Eco", …)` |
| Cambiar velocidad de la criatura | `Config.CREATURE_SPEED` | igual (bien ahí) |
| Entender la trama | `docs/lore.md` | igual + Story alineado |

---

## Decisión pendiente (producto)

Antes de Fase 2 conviene acordar:

1. **¿Sol tendrá modelo 3D algún día?** Hoy es solo texto; si no, no inventar apariencia.
2. **¿Los modelos viven en el repo (Rojo → ReplicatedStorage.Assets) o solo asset ids de Creator Hub?** Recomendación: repo + Rojo para versionar; ids solo si el asset es externo.
3. **¿Animaciones R15 o Parts “raros” liminales?** Afecta el contrato (Animator vs Twitch welds).

---

## Resumen

El MVP creció por features en módulos monolíticos: eso está bien para prototipar, mal para editar historia y modelos. La inversión con mejor retorno es:

1. **`shared/Story`** — desacoplar copy  
2. **`shared/Appearances` + `Config.MODELS`** — desacoplar look  
3. **Partir `Npcs` / carpetas por dominio** — navegabilidad  

Con eso, una persona (o una IA) puede cambiar core creativo sin reaprender todo el servidor.

---

*Documento de propuesta. No cambia el comportamiento del juego hasta que se ejecuten las fases.*

---

## Del documento de diseño al código

`docs/diseno-loop.md` es el plan final del loop. Dónde vive cada parte (los números, en `src/game/shared/Config.luau` con los nombres del anexo; los textos, en `src/game/shared/Story/`):

| Sección | Qué | Código |
| :-- | :-- | :-- |
| 2, 4 | Ciclo: día 1 de 8 min, atardecer, noche N, reloj 21:00–6:00, las 3:17 | `server/DayNight.luau` |
| 4, 5 | Condiciones apiladas, bono del amanecer, racha, récords | `server/Nights.luau`, `client/DawnUi.luau` |
| 5 | El hijo noche por noche (velocidad, detección, interés, entrar, romper, predecir) | `server/Creature.luau`, `Config.sonStats` |
| 5 | Destellos (cada / error) | `server/Digging.luau` (`beaconLoop`, `beaconError`), `client/Beacons.luau` |
| 6 | Mazo (pesos, bolsa, enfriamiento, fuertes, piedad) | `server/Deck.luau`, `Config.CARDS` |
| 6.1, 6.2 | Los 25 eventos | `server/Events/<id>.luau`, modelos en `shared/Appearances/EventProps.luau` |
| 6.3 | Medidor Verdad/Víctima (oculto) | `server/Run.luau` (`addMeter`, `isTruth`, `isVictim`) |
| 7 | Piedad de los objetos perdidos | `server/Run.luau` (`pityHole`, `pityFlash`, `dawnPity`), `server/Digging.luau` (`resolve`) |
| 8 | Economía, mejoras, consumibles | `server/Shop.luau`, `server/Consumables.luau`, `client/ShopUi.luau` |
| 8 | Refugio por partes, robo, reparar, bote | `server/World.luau`, `shared/Appearances/Refuge.luau` |
| 9 | Bulto, mejora agrietada, grietas, regreso, rescate | `server/Death.luau`, `client/SpectateUi.luau` |
| 10 | Fragmentos, álbum, finales, peticiones del visitante | `common/shared/Fragments.luau`, `common/shared/CollectionUi.luau`, `server/Endings.luau`, `server/Npcs/Visitor.luau` |
| 11 | Récords, tabla diaria, logros, cosméticos, modificadores, semilla del día | `common/server/Collection.luau`, `common/server/Records.luau`, `common/shared/Catalog.luau`, `common/shared/Daily.luau`, `lobby/server/Boards.luau`, `lobby/client/ModsUi.luau` |
| 12 | Coop: partida compartida, votos, más hijos, rescates | `server/Run.luau`, `server/Vote.luau`, `client/VoteUi.luau`, `Creature.count` |
| 14 | Métricas (AnalyticsService) | `server/Metrics.luau` |
| 16 | Textos de Paco: objetos, fragmentos, etapas de Eco | `common/shared/Fragments.luau`, `shared/Story/SolNotes.luau`, `shared/Story/EcoLines.luau` |

Reglas para crecer sin romper:
- **Una carta nueva** = una fila en `Config.CARDS` (+ sus números en `Config.EVENT`), su nombre y rumor en `Story/EventCopy.luau` y un archivo `server/Events/<id>.luau`. El mazo la recoge sola.
- **Un fragmento nuevo** = una fila en `Common.Fragments` (texto y pista) y un `Run.fragment(id)` donde se gane.
- Lo que cambia entre partidas (récord, fragmentos…) solo se escribe con `Common.Collection`; lo de esta partida, en `Run` (compartido) o `PlayerData` (de cada quien).
- Un evento que afecta a otro sistema deja una bandera (`Run.dayFlag` / `Run.nightFlag`) o llama una función pública del sistema; nunca toca su estado por dentro.
