# Arquitectura (mantenible por humanos)

El proyecto está escrito en **TypeScript con [Lunarc](../lunarc.toml) y Sloptor**, siguiendo una filosofía **K.I.S.S. de estilo Go**: código explícito, descompactado, sin magia al importar y pensado para que cualquier persona pueda leerlo, editarlo y mantenerlo durante años sin depender de IA.

---

## 1. Principios de diseño del código

1. **Datos vs. código.**
   - Los números de balance viven en `src/game/shared/Config.ts` (con los mismos nombres del anexo de `docs/diseno-loop.md`) y `src/lobby/shared/Config.ts`.
   - Toda la prosa jugable (notas de Sol, diálogos de NPCs, frases de Eco, visiones, letreros, avisos de sistema y cartas del mazo) vive en `src/game/shared/story/` y `src/lobby/shared/Story.ts`.
   - Todas las siluetas y modelos procedurales viven en `src/game/shared/appearances/` y `src/lobby/shared/appearances/`, con una base de piezas de `common/shared/LowPoly.ts`. Las [figuras del capítulo](figuras-de-vigilia.md) añaden superficies opcionales desde `appearances/dream/sculpt/`. La IA y las misiones no construyen geometría de personajes.
2. **Un sitio por preocupación.**
   - Cambiar lo que dice el Cartero → `src/game/shared/story/NpcDialogues.ts`.
   - Cambiar cómo se ve Eco → `src/game/shared/appearances/Companion.ts` en supervivencia y `src/game/shared/appearances/dream/Patchwork.ts` en los sueños.
   - Cambiar cómo persigue el hijo → `src/game/server/creatures/Son.ts` y `Creature.ts`.
3. **Sin efectos secundarios al importar.**
   - En el servidor, cada sistema es una clase con nombre descriptivo y un singleton exportado (`class SharedRun { ... } export const Run = new SharedRun();`) con un método explícito `start()`.
   - En el cliente, cada módulo exporta una función `startX()` (por ejemplo `startHud`, `startMapUi`) que solo hace `new LaClase().start()`. La clase construye su interfaz en el constructor, con un método `buildX()` por pieza, y conecta eventos en `start()`. El estado (lo que se muestra, temporizadores, "tokens" para cancelar animaciones viejas) son campos de la clase, no variables sueltas dentro de una función gigante.
   - Si una pantalla tiene varias partes independientes, cada parte es su propia clase en una subcarpeta (por ejemplo `client/hud/cards/` para las tarjetas del HUD o `client/world/moon/` para el modelo y el efecto de la Luna).
   - Nada se conecta a eventos de Roblox ni crea instancias en el `Workspace` al cargar el archivo: todo ocurre dentro de `start()`, invocado desde `main.server.ts` o `main.client.ts`.
4. **Cero ciclos de imports (DAG estricto).**
   - `TS.import` falla en tiempo de ejecución si dos módulos se importan mutuamente.
   - `npm run check` (`tools/check-imports.mjs`) analiza el Luau generado en `out/` y verifica que el grafo de dependencias sea un DAG sin ciclos.
   - Los `import type` desaparecen al compilar y no cuentan como dependencia en runtime.
5. **Contratos de red y estado explícitos.**
   - Los RemoteEvents están tipados y documentados en `src/game/shared/Remotes.ts`, `src/lobby/shared/Remotes.ts` y `src/common/shared/CollectionRemotes.ts`. Como el cliente no es confiable, el servidor valida con `typeIs` todo lo que recibe en `onServer`.
   - Los atributos replicados (`Workspace`, `Player`, `Character`) están centralizados y tipados en `src/game/shared/WorldState.ts` (`readWorld`, `writeWorld`, `onWorldChanged`, `readPlayer`, `writePlayer`, `readCharacter`, `writeCharacter`).
   - Entre módulos del mismo lado (servidor↔servidor o cliente↔cliente) se usan señales tipadas `Signal` (`src/common/shared/Signal.ts`) en lugar de `BindableEvent`.

6. **Funciones cortas con nombre.**
   - Ninguna función pasa de ~100 líneas; la mayoría tiene menos de 40. Si una función hace varias cosas, cada cosa es un método con un nombre que dice qué hace (`buildHealthBar`, `updateWind`, `playCaught`).
   - Los números que significan algo van en una constante con nombre al principio del archivo (`LETTER_DELAY`, `MAX_DISTANCE`); los de diseño, en `Config.ts`.
   - El formato lo pone Biome (`npm run format`, `biome.json`): 110 columnas y objetos cortos en una línea.

---

## 2. Compilación de ambos lugares con Lunarc

Sloptor compila `src/` a `out/` una vez con `tsconfig.json`. Usa `default.project.json` para resolver las importaciones de ambos lugares. El análisis de ciclos lee ese mismo árbol. Rojo empaqueta por separado `lobby.project.json` y `game.project.json`. Las reglas de `lunarc.toml` comprueban los puntos de entrada de cliente y servidor, los módulos comunes y el aislamiento entre lugares.

Las pruebas de `tests/world/` y `tests/chapter/` comparten los simuladores de `tests/support/`. `npm test` prueba los archivos recién construidos. Con `lunarc test` o `lunarc verify`, el cargador empaqueta la salida actual en un archivo temporal por lugar y proceso. Cada partida deserializa instancias independientes.

```
src/
  common/        lo que usan los dos places (nunca importa de game/ ni de lobby/)
    shared/      → ReplicatedStorage.Common
    client/      → StarterPlayerScripts.Common
    server/      → ServerScriptService.Common
    first/       → ReplicatedFirst.Loading
    character/   → StarterCharacterScripts.Animate / StarterPlayerScripts.RbxCharacterSounds
  game/          el juego (nunca importa de lobby/)
    shared/      → ReplicatedStorage.Game
    server/      → ServerScriptService.Game
    client/      → StarterPlayerScripts.Game
  lobby/         la parada 07 con salidas individuales (nunca importa de game/)
    shared/      → ReplicatedStorage.Lobby
    server/      → ServerScriptService.Lobby
    client/      → StarterPlayerScripts.Lobby
```

Las rutas del resto de este documento (`shared/`, `server/`, `client/`) son relativas a `src/game/` salvo que se indique `common/` o `lobby/`.

---

## 3. Estructura de `src/game/`

```
src/game/
  shared/
    dream/                   # Map (plano por semilla) y Album (datos compartidos)
    appearances/dream/       # Stage y las diez salas del capítulo 1
    Config.ts                # todos los números del diseño, cartas, mejoras, tienda y refugio
    Remotes.ts               # definición y tipos de todos los RemoteEvents del juego
    WorldState.ts            # lectura/escritura tipada de atributos en Workspace, Player y Character
    Ground.ts                # función de alturas del terreno y colinas (compartida servidor/cliente)
    MapIcons.ts              # etiquetas de lugares que se pintan en el mapa (MapIcons.add)
    story/                   # ★ TODO el texto jugable
      Characters.ts          # nombres en pantalla (Sol tratado siempre como cosa)
      SolNotes.ts            # notas de Sol tras cada entrega + pistas de dónde buscar
      SolAmbient.ts          # mensajes sueltos de Sol por etapa y reacciones al hallar objetos
      EcoLines.ts            # frases de Eco (ambiente, olfateo, peligro, etapas)
      NpcDialogues.ts        # árboles de diálogo de Cartero, Oculista, Otros, Nido y Visitante
      EventCopy.ts           # título y rumor de las 25 cartas del mazo + avisos de eventos
      Visions.ts             # textos de visiones (luna roja, cartas, finales)
      WorldCopy.ts           # letreros del borde, Nivel 0, televisión, pasillo, refugio
      SystemLines.ts         # pantalla de muerte, alcantarilla, condiciones de noche, notificaciones
    appearances/             # ★ fábricas de modelos 3D y apariciones locales (sin lógica de IA)
      Creature.ts            # el hijo (con rig "son")
      Companion.ts           # Eco y sus deformaciones por etapa (con rig "eco")
      NpcFigure.ts           # maniquí base de NPC y niño del Nido (con rig "npc")
      SewerChaser.ts         # el Ahogado de la alcantarilla (con rig "drowned")
      Refuge.ts              # mesa de Sol, caja de venta, tienda y partes comprables del refugio
      Items.ts               # objetos comunes y los 8 objetos perdidos de Sol
      Dig.ts                 # pala, hoyos por etapa y montículos
      EventProps.ts          # accesorios de eventos y puestos (buzón, tabla de la Oculista, gorra…)
      Runner.ts              # figura que corre a lo lejos
      DistantHouse.ts        # la casa lejana sobre la colina
      Visitor.ts             # el visitante de la manta

  server/
    main.server.ts           # punto de entrada: arranca sistemas comunes y del juego en orden
    dream/                   # DreamServer, Journey, World, Passages, Travel y Trials
    run/
      Run.ts                 # estado compartido de la partida (semilla, objetos, piedad, medidor, bote, flags)
      PlayerData.ts          # perfil por jugador (dinero, bolsa, mejoras, grietas, racha)
      Death.ts               # muerte, grietas, mejora agrietada, espera y carga manual de personajes
      Bundle.ts              # bulto que cae al morir (recuperación propia o rescate coop)
      Endings.ts             # los 3 finales, fin de partida, "El bucle sigue" y regreso al lobby
      Vote.ts                # votaciones grupales con cuenta atrás
      Metrics.ts             # telemetría (AnalyticsService) conectada a las señales de todos los sistemas
    cycle/
      DayNight.ts            # reloj día/atardecer/noche, 21:00–6:00, las 3:17 y escalas de tiempo
      Nights.ts              # condiciones de noche apiladas y liquidación del amanecer (dawnSettled)
      RedMoonPillar.ts       # pilar de luz roja en noches de Luna Roja
      Deck.ts                # mazo de 25 eventos (bolsa, pesos, enfriamiento, piedad, _G.forceEvent)
      events/
        DeckEvent.ts         # interfaz DeckEvent (start, stop, dusk, eligible)
        registry.ts          # registro explícito DECK_EVENTS (sin carga dinámica)
        <Id>.ts              # 25 archivos, uno por carta del mazo
    world/
      TerrainGen.ts          # terreno facetado low-poly en workspace.Ground y muros del borde
      World.ts               # orquestador del refugio y la mesa de Sol
      refuge/                # RefugeKit.ts (piezas), RefugeStructure.ts (partes comprables), Camp.ts, SolTable.ts
      Markers.ts             # marcas de jugador en el mapa compartido
      Mines.ts               # minas del campo de noche
      Liminal.ts             # puertas liminales en el campo
      liminal/               # YellowRoom.ts (Nivel 0), Hallway.ts (pasillo de puertas), FieldProps.ts, Flicker.ts, LiminalKit.ts
    economy/
      Shop.ts                # caja de venta, tienda de mejoras/partes/consumibles y reparación
      Consumables.ts         # velas y vendas
      Digging.ts             # excavación, puntos brillantes, destellos nocturnos y objetos sueltos
      digging/               # LostSpot.ts, DigHole.ts, Field.ts, Detector.ts, Beacons.ts, LooseItems.ts, DaySpots.ts
    creatures/
      Creature.ts            # gestor de los hijos de noche, brechas al refugio y ataques a partes
      Son.ts                 # IA individual de cada hijo (patrulla, caza, predicción, brecha)
      Companion.ts           # gestor de Eco por jugador (seguir, olfatear, traer objetos)
      Eco.ts                 # instancia de Eco de un jugador
      EcoBillboards.ts       # globos de texto de Eco sobre su cabeza
      Sewer.ts               # alcantarilla: entrar, el premio y la persecución del Ahogado
      sewer/                 # MazeLayout.ts (forma del laberinto), SewerBuilding.ts (sus piezas)
    npcs/
      Dialogue.ts            # servicio genérico de diálogo (envía opciones y valida respuestas)
      NpcKit.ts              # utilidades compartidas de NPCs (posicionamiento, vaivén, prompts, niño)
      Cartero.ts             # misión de entregar el paquete del Cartero
      Oculista.ts            # misión de devolver el ojo a la Oculista
      Visitor.ts             # el Visitante junto a la fogata, sus peticiones y acceso al Final 3
      Others.ts              # los Otros (observadores diarios y evento La Batida)
      Nest.ts                # el Nido de los niños y su temporizador
      Npcs.ts                # arranca los cinco módulos de NPCs

  client/
    main.client.ts           # arranca cada módulo de cliente en su propio hilo con pcall
    dream/                   # DreamClient, álbum, cámaras, movimiento, pistas y música
    hud/
      Hud.ts                 # crea las tarjetas del HUD y les pasa lo que llega del servidor
      cards/                 # PhaseCard, StatsCard, VitalsCard, Toasts, DetectorBar, ScreenOverlay, TierColors
      Hotbar.ts              # barra de herramientas y sus teclas
      hotbar/                # HotbarSlot (una ranura), PlayerTools (buscar, equipar y usar herramientas)
      DigInput.ts, EventCardUi.ts, DawnUi.ts, Alarm.ts, SolMessages.ts, Speech.ts
    menus/                   # ShopUi, NoteUi, Album, DialogueUi, VoteUi, FinalUi, DeathScreen, SpectateUi, VisionUi
      map/                   # MapUi (coordina), MapCanvas (tablero), MapSidebar, MapGamepadCursor, Minimap,
                             # MapMarkers, MapHelpers
    world/                   # Moon, Clouds, NightSky, FarRing, Scenery, DistantHouse, Border, Beacons, Runner, Ambience
      moon/                  # MoonModel (la Luna con ojos), MoonStareEffect (mirarla fijamente)
      clouds/                # CloudEye
      nightsky/              # Watcher (los vigilantes de las colinas)
      ambience/              # Music, NightVoices, SoundSpots
    fx/                      # Eye, EyeTransition, Hallucination, Vhs, Glitches, SewerFx, CreatureFx
      sewer/                 # SewerScreen (lo que la alcantarilla pone en pantalla)
```

---

## 4. Orden de arranque y grafo de dependencias (DAG)

### Arranque en el servidor (`src/game/server/main.server.ts`)

En la [parada 07](lobby-individual-decisiones.md), `Room` coloca la cama y `Boards` monta los récords. Al acercarse, cada visitante puede abrir `TicketUi`. La selección permanece en su cliente hasta confirmar. `Departure` comprueba la distancia, el destino y los modificadores, construye los datos con `tripFor` y reserva un servidor para una sola persona.

En el lugar de juego, el servidor prepara el avatar y limpia la plantilla. Luego `firstTrip()` fija el destino con `readTrip` de [GameMode.ts](../src/common/shared/GameMode.ts).

| Destino | Datos de viaje | Arranque |
| --- | --- | --- |
| Capítulo 1 | `{ mode: "dream", beds: 1 }` | `RoadServer` monta la carretera y prepara la sesión. Después se publica `Mode`. |
| Supervivencia | `{ mode: "normal" o "hard", mods }` | Se publica `Mode` y se llama a `startSurvival`. `Run.start` filtra los modificadores compatibles con el modo. |

Un servidor publicado sin datos de viaje conserva el arranque normal. Studio consulta `StudioMode` y por defecto abre el capítulo 1.

### El prototipo anterior de Vigilia

El capítulo actual arranca con `RoadServer` y `RoadClient`. Consulta el [recorrido de Cinco minutos más](cinco-minutos-progreso.md). Estos módulos del prototipo se conservan por separado.

- `Journey` comparte el orden de entrega, los hallazgos, el hilo rosa, los negativos y las señales. `server/dream/Trials.ts` guarda el intento de cada persona durante la senda y la canción. `client/dream/Trials.ts` muestra las pistas con el reloj del servidor.
- `World` dibuja las diez salas y actualiza los objetos visibles. Solo se copian en el álbum las conexiones que el grupo ha recorrido.
- `Passages` comprueba posición y alcance. `Travel` decide el destino, inmoviliza al personaje y espera la confirmación de suelo con un identificador de viaje. Un fallo deja al jugador en el origen. La puerta de la casa y la opción de volver son individuales.
- El cliente arranca la interfaz común, los prompts, las etiquetas y las animaciones. Espera el atributo `Mode` mediante `WorldState`. `DreamClient` escucha `DreamUpdate` antes de enviar `Sync` por `DreamIntent`. En supervivencia se abre la colección con C. En el capítulo, C abre el álbum de la sesión.
- Después del mensaje `Here`, `Sight` deja visible solo la sala actual en ese cliente. `Film` elige la paleta de la sala y aplica la preferencia del álbum. La viñeta y las líneas de la cinta van detrás de la interfaz.
- `Presence` monta las apariciones en la sala activa. `Relief` construye las mallas en segundo plano y cambia las piezas solo cuando el conjunto está listo. `Observer` reserva el detalle de los ojos secundarios para los que se ven de cerca. Cambiar de sala libera los modelos locales.
- El capítulo usa `Config.LOST_ITEMS`, las notas de `Fragments`, el mobiliario compartido y la biblioteca de sonido. La lectura de notas no escribe en el almacén de datos. Las reglas y los finales de supervivencia se ejecutan en su propio recorrido.

### Orden de supervivencia

El orden de las conexiones a `Signal` determina el de los oyentes. Primero se inician `Collection` y `Titles`. Después se ejecutan estos grupos en orden.

1. `TerrainGen` → `Run` → `PlayerData` → `World` → `Shop` → `Consumables` → `Markers` → `Digging`.
2. `Death` → `Mines` → `Liminal` → `Companion` → `Nights` → `Dialogue` → `Sewer` → `Npcs` → `Vote`.
3. `Creature` en normal o `HardServer` en difícil. Luego `Endings` → `Deck` → `Metrics` → `DayNight`. El día 1 arranca con el modo y todos los oyentes preparados.

### Modo difícil (`docs/modo-dificil.md`)

Es el mismo place del juego con otro modo, fijo por servidor (no se cambia en vivo):
- El lobby envía el destino y los modificadores a un servidor reservado. Los reintentos del modo difícil conservan la misma selección.
- **Carpetas exclusivas:** `src/game/server/hard/` (`HardServer.ts` arranca cada sistema duro con su `startSafely`; notas en `notes/`, reintento en `retry/`), `src/game/client/hard/` (`HardClient.ts`), `src/game/shared/story/hard/` (textos) y `src/game/shared/appearances/Hard*.ts` (modelos). Los números van en `Config.HardMode`.
- **Reglas por modo:** `Run.rules()` (servidor) y `rules()` de `client/Mode.ts` (cliente) devuelven el `RuleSet` de `game/shared/Rules.ts`. Los sistemas normales no preguntan "¿es difícil?"; leen sus reglas de ahí o exponen un gancho tipado que conecta `HardServer`.
- **DAG:** nada fuera de `hard/` importa de `hard/`, salvo `main.server.ts` y `main.client.ts`.

### Reglas clave del DAG en el servidor

Para evitar ciclos de imports entre sistemas:
- **`Run` no importa `DayNight` ni `World`:** el multiplicador de venta nocturna vive en `Shop.sellMultiplier()`.
- **`World` no importa `Shop`:** `World` expone `World.sellBin` y `Shop.start()` le adjunta el `ProximityPrompt` de vender.
- **`Dialogue` está separado de `Npcs`:** cualquier sistema (`Cartero`, `Oculista`, `Visitor`, `Others`, `Nest` o `Sewer`) importa `Dialogue` sin crear un ciclo con `Npcs`.
- **`Deck` escucha `Nights.dawnSettled` (no `DayNight.dayStarted`):** así `Nights` liquida primero el bono del amanecer y lee las banderas de la noche que acaba de terminar antes de que `Deck` limpie `Run.nightFlags` y robe la siguiente carta.
- **Las cartas (`cycle/events/<Id>.ts`) nunca importan `Deck`:** `Deck` importa `cycle/events/registry.ts`, que lista explícitamente las 25 cartas.

---

## 5. Del documento de diseño (`docs/diseno-loop.md`) al código

| Sección  | Qué                                                                               | Código (`src/game/` salvo indicación)                                                                                                                               |
| :------- | :-------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 2, 4     | Ciclo: día 1 de 8 min, atardecer, noche N, reloj 21:00–6:00, las 3:17             | `server/cycle/DayNight.ts`                                                                                                                                          |
| 4, 5     | Condiciones apiladas, bono del amanecer, racha, récords                           | `server/cycle/Nights.ts`, `client/hud/DawnUi.ts`                                                                                                                    |
| 5        | El hijo noche por noche (velocidad, detección, interés, entrar, romper, predecir) | `server/creatures/Creature.ts`, `server/creatures/Son.ts`, `Config.sonStats`                                                                                        |
| 5        | Destellos (cada / error)                                                          | `server/economy/Digging.ts` (`beaconLoop`, `beaconError`), `client/world/Beacons.ts`                                                                                |
| 6        | Mazo (pesos, bolsa, enfriamiento, fuertes, piedad)                                | `server/cycle/Deck.ts`, `Config.CARDS`                                                                                                                              |
| 6.1, 6.2 | Los 25 eventos                                                                    | `server/cycle/events/<Id>.ts`, `server/cycle/events/registry.ts`, modelos en `shared/appearances/EventProps.ts`                                                     |
| 6.3      | Medidor Verdad/Víctima (oculto)                                                   | `server/run/Run.ts` (`addMeter`, `isTruth`, `isVictim`)                                                                                                             |
| 7        | Piedad de los objetos perdidos                                                    | `server/run/Run.ts` (`pityHole`, `pityFlash`, `dawnPity`), `server/economy/Digging.ts`                                                                              |
| 8        | Economía, mejoras, consumibles                                                    | `server/economy/Shop.ts`, `server/economy/Consumables.ts`, `client/menus/ShopUi.ts`                                                                                 |
| 8        | Refugio por partes, robo, reparar, bote                                           | `server/world/World.ts`, `server/world/refuge/`, `shared/appearances/Refuge.ts`                                                                                     |
| 9        | Bulto, mejora agrietada, grietas, regreso, rescate                                | `server/run/Death.ts`, `server/run/Bundle.ts`, `client/menus/DeathScreen.ts`, `client/menus/SpectateUi.ts`                                                          |
| 10       | Fragmentos, álbum, finales, peticiones del visitante                              | `common/shared/Fragments.ts`, `common/client/CollectionUi.ts`, `client/menus/Album.ts`, `server/run/Endings.ts`, `server/npcs/Visitor.ts`                           |
| 11       | Récords, tabla diaria, logros, cosméticos, modificadores, semilla del día         | `common/server/Collection.ts`, `common/server/Records.ts`, `common/shared/Catalog.ts`, `common/shared/Daily.ts`, `lobby/server/Boards.ts`, `lobby/server/Departure.ts`, `lobby/client/TicketUi.ts` |
| 12       | Coop: partida compartida, votos, más hijos, rescates                              | `server/run/Run.ts`, `server/run/Vote.ts`, `client/menus/VoteUi.ts`, `Creature.count()`                                                                             |
| 14       | Métricas (AnalyticsService)                                                       | `server/run/Metrics.ts`                                                                                                                                             |
| 16       | Textos de Paco: objetos, fragmentos, etapas de Eco                                | `common/shared/Fragments.ts`, `shared/story/SolNotes.ts`, `shared/story/EcoLines.ts`                                                                                |

---

## 6. Guía rápida: «quiero cambiar X»

| Quiero…                                      | Archivo                                                                                                                                            |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Reescribir las notas de Sol                  | `src/game/shared/story/SolNotes.ts`                                                                                                                |
| Cambiar el diálogo del Cartero o la Oculista | `src/game/shared/story/NpcDialogues.ts`                                                                                                            |
| Añadir una frase a Eco                       | `src/game/shared/story/EcoLines.ts`                                                                                                                |
| Cambiar el título o rumor de una carta       | `src/game/shared/story/EventCopy.ts`                                                                                                               |
| Cambiar el modelo del hijo o de Eco          | `src/game/shared/appearances/Creature.ts` / `Companion.ts`                                                                                         |
| Cambiar la Luna o las nubes con ojos         | `src/game/client/world/moon/MoonModel.ts` (cómo se ve), `Moon.ts` (cómo se mueve) / `Clouds.ts` y `clouds/CloudEye.ts`                             |
| Cambiar una tarjeta del HUD                  | `src/game/client/hud/cards/<Tarjeta>.ts`                                                                                                           |
| Cambiar el personaje de los jugadores        | `src/common/server/avatar/DreamerLook.ts` (lo que se ve), `DreamerSkeleton.ts` (huesos), colores en `common/server/Avatar.ts`                      |
| Cambiar los textos de la colección           | `src/common/shared/CollectionCopy.ts`                                                                                                              |
| Ajustar velocidades, precios o tiempos       | `src/game/shared/Config.ts`                                                                                                                        |
| Añadir una carta nueva al mazo               | 1) `Config.CARDS` y `Config.EVENT`, 2) `story/EventCopy.ts`, 3) `server/cycle/events/<Id>.ts`, 4) registrarla en `server/cycle/events/registry.ts` |
| Añadir un fragmento de historia              | `src/common/shared/Fragments.ts` y llamarlo con `Run.fragment(id)`                                                                                 |

Reglas para crecer sin romper:
- Lo que cambia entre partidas (récords, fragmentos, logros, cosméticos…) solo se escribe con `common/server/Collection.ts`; lo de esta partida vive en `Run` (compartido) o `PlayerData` (de cada jugador).
- Un evento que afecta a otro sistema deja una bandera tipada en `Run.dayFlags` / `Run.nightFlags` o llama a un método público del sistema; nunca muta el estado interno de otro módulo por detrás.
