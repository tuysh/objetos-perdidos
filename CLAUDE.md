# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Proyecto

Juego de Roblox "Cazadores de Objetos Perdidos" (MVP). El documento de diseño completo está en `Objeto Perdido.md`: es la fuente de verdad para mecánicas, números (duración día/noche, mejoras, condiciones de victoria) y datos a persistir. Léelo antes de implementar cualquier sistema.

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
src/common/shared → ReplicatedStorage.Common     (ambos places) Boot, Catalog, Places, Net, CollectionRemotes, Ui, CollectionUi, LowPoly
src/common/server → ServerScriptService.Common   (ambos places) Collection, TemplateCleanup
src/game/{shared,server,client}  → ReplicatedStorage.Shared / ServerScriptService.Server / StarterPlayerScripts.Client
src/lobby/{shared,server,client} → mismos destinos, pero en el place del lobby
```

Reglas de la separación:
- Cada place mapea **su** carpeta a `Shared`/`Server`/`Client`, así que `ReplicatedStorage.Shared.Config` es el Config del place actual. El juego y el lobby nunca se requieren entre sí; lo que usan los dos va en `src/common`.
- `src/common` no puede depender de `Shared` (no sabe en qué place está). Por eso `Collection` usa `Common.Catalog` y `Common.CollectionRemotes`, no `Config` ni `Remotes`.
- Remotes: cada place define su carpeta con `Common.Net.define(nombre, {...})`. Los de la colección (`Award`, `Collection`, `ClientEvent`) están en `Common.CollectionRemotes`.
- Viaje lobby → juego: `src/lobby/server/Queue.luau` teletransporta el grupo con `TeleportService:TeleportAsync` a un servidor reservado. Requiere los IDs en `Common.Places` y no funciona en Studio.
- Cada `init.server.luau`/`init.client.luau` arranca primero los módulos comunes y después los del place con `Common.Boot`: en el servidor `Boot.inOrder` (secuencial, el orden de `ORDER` importa); en el cliente `Boot.independent` (cada módulo en su hilo, para que uno lento o roto, p. ej. las mallas de `NubeConOjos`, no bloquee a `DialogueUi` y al resto). Un módulo que falla deja un `[Boot] ... falló al arrancar` en Output y los demás siguen.
- `Common.TemplateCleanup` borra el `Baseplate` y el `SpawnLocation` de la plantilla de Studio (Rojo no los quita): los spawns propios van dentro de carpetas y se llaman `Spawn`.

Convenciones de Rojo para nombres de archivo (Luau):
- `init.server.luau` / `init.client.luau` convierten la carpeta en un Script/LocalScript; los demás `.luau` de esa carpeta son ModuleScripts hijos.
- `*.server.luau` → Script, `*.client.luau` → LocalScript, `*.luau` → ModuleScript.

El Workspace no define geometría. En el juego, el terreno (zona jugable de `Config.MAP_SIZE` (768) con muros invisibles + anillo decorativo inalcanzable hasta `Config.WORLD_RADIUS`, plano en el refugio) lo genera `src/game/server/TerrainGen.luau` al arrancar; en el lobby, `src/lobby/server/Room.luau` construye la casa (pasillo + un cuarto con camas por tamaño de grupo, `Config.BEDROOMS`). Cualquier geometría adicional debe crearse desde código del servidor o declararse en el `*.project.json`, porque los places se reconstruyen desde el repo.

El servidor es autoritativo (dinero, inventario, excavación, daño); el cliente solo envía intenciones vía RemoteEvents/RemoteFunctions. **No se guarda progreso** (decisión de diseño, se aparta de la sección 9 del documento): cada sesión empieza de cero. Lo único persistente son logros y coleccionables (`src/common/server/Collection.luau`, catálogo y DataStore en `src/common/shared/Catalog.luau`), compartidos por ambos places. Los módulos del juego los otorgan con `Collection.award` / `Collection.give` / `Collection.rollCollectible`, requiriendo `ServerScriptService.Common.Collection` al inicio del archivo.

Dirección creativa: espacio liminal / dreamcore, incómodo y sin sentido pero jugable. A Sol siempre se le trata como una cosa (nunca él/ella). La historia de referencia está en `docs/lore.md`: mantén los textos nuevos coherentes con ella. Audio: `tools/gen_audio.py` genera `assets/audio/*.ogg`; hay que subirlos a Roblox y pegar los IDs en `Config.SOUNDS` (vacío = sonido de respaldo).

**Mantenibilidad / refactors creativos:** antes de mover diálogos o modelos de personajes, lee `docs/arquitectura.md`. Objetivo: copy en `src/game/shared/Story` (el lobby usa `src/lobby/shared/Story.luau`), apariencia en `src/game/shared/Appearances` (criaturas, Eco, NPCs, campamento `Refuge`, objetos `Items`, pala/hoyo `Dig`, corredor, casa lejana) y `src/lobby/shared/Appearances` (muebles y un tema de estética de internet por cuarto en `Themes`). Estilo visual: low-poly + dreamcore, con las primitivas de `Common.LowPoly` (triángulos de WedgeParts, sólidos facetados, prismas, cajas biseladas). Lo que se mueve con física o con `PivotTo` desde el servidor se construye anclado y se suelda a una sola Part con `LowPoly.attach`. Lógica de IA/quests sin prosa ni `Instance.new` de siluetas. No mezclar extracción de Story y Appearances en el mismo PR gigante.
