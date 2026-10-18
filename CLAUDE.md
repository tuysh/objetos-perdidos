# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Proyecto

Juego de Roblox "Cazadores de Objetos Perdidos" (MVP). El documento de diseño completo está en `Objeto Perdido.md`: es la fuente de verdad para mecánicas, números (duración día/noche, mejoras, condiciones de victoria) y datos a persistir. Léelo antes de implementar cualquier sistema.

**Restricción MVP: ~90% código, lo mínimo visual.** Nada de modelos, assets ni trabajo en Studio. Todo (geometría, UI, efectos) se crea con `Instance.new` desde scripts: Parts de colores sólidos, `BillboardGui` para nombres, UI con Frames/TextLabels básicos. La criatura es una Part oscura con partículas básicas. Prioriza mecánicas sobre apariencia.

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
| `src/server` | `ServerScriptService.Server` | Lógica autoritativa: ciclo día/noche, spots de excavación, criatura, tienda, DataStore |
| `src/client` | `StarterPlayer.StarterPlayerScripts.Client` | Input, UI (mapa, tienda, HUD), detector, efectos locales |
| `src/shared` | `ReplicatedStorage.Shared` | ModuleScripts compartidos (configuración, definiciones de objetos/mejoras) |

Convenciones de Rojo para nombres de archivo (Luau):
- `init.server.luau` / `init.client.luau` convierten la carpeta en un Script/LocalScript; los demás `.luau` de esa carpeta son ModuleScripts hijos.
- `*.server.luau` → Script, `*.client.luau` → LocalScript, `*.luau` → ModuleScript.

El Workspace no define geometría: el terreno de pasto (512×512, colinas aleatorias, plano en el refugio) lo genera `src/server/TerrainGen.luau` al arrancar. Cualquier geometría adicional debe crearse desde código del servidor o declararse en `default.project.json`, porque el place se reconstruye desde el repo.

El servidor es autoritativo (dinero, inventario, excavación, daño); el cliente solo envía intenciones vía RemoteEvents/RemoteFunctions. Datos persistentes según la sección 9 del diseño: dinero, mejoras, marcadores del mapa y contador de objetos (0/8).
