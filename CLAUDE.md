# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Proyecto

Juego de Roblox "Cazadores de Objetos Perdidos" (MVP). El documento de diseño completo está en `Objeto Perdido.md`: es la fuente de verdad para mecánicas, números (duración día/noche, mejoras, condiciones de victoria) y datos a persistir. Léelo antes de implementar cualquier sistema.

**Restricción MVP: ~90% código, lo mínimo visual.** Nada de modelos, assets ni trabajo en Studio. Todo (geometría, UI, efectos) se crea con `Instance.new` desde scripts: Parts de colores sólidos, `BillboardGui` para nombres, UI con Frames/TextLabels básicos. Prioriza mecánicas sobre apariencia.

## Comandos

Proyecto gestionado con [Rojo](https://rojo.space) 7.7.1 (no hay linter, formatter ni tests configurados).

```bash
rojo build -o objetos-perdidos.rbxlx   # construir el place desde cero
rojo serve                             # sincronizar con Roblox Studio (plugin Rojo)
```

Para probar: abrir el `.rbxlx` en Studio, conectar el plugin de Rojo y usar Play. El `.rbxlx` y `sourcemap.json` están en `.gitignore`.

## Arquitectura

El mapeo de carpetas a servicios de Roblox está en `default.project.json`:

| Carpeta | Destino en Roblox | Rol |
| --- | --- | --- |
| `src/server` | `ServerScriptService.Server` | Lógica autoritativa: ciclo día/noche, spots de excavación, criatura, tienda, acompañante, escenario liminal |
| `src/client` | `StarterPlayer.StarterPlayerScripts.Client` | Input, UI (mapa, tienda, HUD), detector, efectos locales |
| `src/shared` | `ReplicatedStorage.Shared` | ModuleScripts compartidos (configuración, definiciones de objetos/mejoras) |

Convenciones de Rojo para nombres de archivo (Luau):
- `init.server.luau` / `init.client.luau` convierten la carpeta en un Script/LocalScript; los demás `.luau` de esa carpeta son ModuleScripts hijos.
- `*.server.luau` → Script, `*.client.luau` → LocalScript, `*.luau` → ModuleScript.

El Workspace no define geometría: el terreno (zona jugable de `Config.MAP_SIZE` (768) con muros invisibles + anillo decorativo inalcanzable hasta `Config.WORLD_RADIUS`, plano en el refugio) lo genera `src/server/TerrainGen.luau` al arrancar. Cualquier geometría adicional debe crearse desde código del servidor o declararse en `default.project.json`, porque el place se reconstruye desde el repo.

El servidor es autoritativo (dinero, inventario, excavación, daño); el cliente solo envía intenciones vía RemoteEvents/RemoteFunctions. **No se guarda progreso** (decisión de diseño, se aparta de la sección 9 del documento): cada sesión empieza de cero. Lo único persistente son logros y coleccionables (`src/server/Collection.luau`, DataStore `Config.COLLECTION_DATASTORE`); otros módulos los otorgan con `Collection.award` / `Collection.rollCollectible` (require diferido).

Dirección creativa: espacio liminal / dreamcore, incómodo y sin sentido pero jugable. A Sol siempre se le trata como una cosa (nunca él/ella). La historia de referencia está en `docs/lore.md`: mantén los textos nuevos coherentes con ella. Audio: `tools/gen_audio.py` genera `assets/audio/*.ogg`; hay que subirlos a Roblox y pegar los IDs en `Config.SOUNDS` (vacío = sonido de respaldo).

**Mantenibilidad / refactors creativos:** antes de mover diálogos o modelos de personajes, lee `docs/arquitectura.md`. Objetivo: copy en `shared/Story`, apariencia en `shared/Appearances` (o equivalente), lógica de IA/quests sin prosa ni `Instance.new` de siluetas. No mezclar extracción de Story y Appearances en el mismo PR gigante.
