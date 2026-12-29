---
name: lunarc-playtest
description: Verificar el arranque de Roblox con smoke en Play de Studio y documentar pruebas con clientes, dispositivos o reapariciones.
---

# Probar el juego en Studio

## Arranque con un jugador

1. Si `lunarc_project` devuelve `smokeBound`, pide `lunarc_smoke` sin argumentos. Comprueba el mapa con `smokePlace` y `place`. Revisa `phase`, `server` y `client`. Las banderas `serverPath` y `clientPath` indican si se exigieron objetos del juego.
2. Con terminal y un lugar empaquetado de confianza, adapta `lunarc smoke prepare -o Prueba --expect-server Workspace/Faro --expect-client PlayerGui/HUD --json`. Añade `--place MAPA` si hay varios. La preparación aún no prueba el arranque.
3. Con permiso, abre la copia en una ventana de prueba y usa Play. Con el MCP de Studio comprueba antes `list_roblox_studios`, `get_studio_state` y la ruta en el equipo correcto. Detén solo la sesión que iniciaste. Evita guardar, publicar o sincronizar la copia.
4. Consulta `lunarc_smoke` o `lunarc smoke check Prueba --file REGISTRO --wait 75 --json`. Exige `passed=true` y `roundTrip=true`. Para otro Play pasa el último `nextCursor` como `cursor`. Si faltan señales deja el caso pendiente. Si hay sesiones mezcladas o cambió el paquete, prepara otra copia. Evita volcar mensajes del registro.

## Observar una partida

Da un objetivo sin revelar la solución. Registra versión, mapa, entrada y datos ficticios. En Server & Clients prueba con dos jugadores la llegada tardía, acciones simultáneas y reaparición. Contrasta el inventario del servidor con ambas interfaces. En móvil repite la acción sin teclado.

Informa por escenario de lo esperado, lo observado, la frecuencia y los pasos mínimos. Usa `lunarc trace` con la primera línea pertinente. Separa simulación de Lune, intercambio en Play y prueba en dispositivo. [Modos de prueba](https://create.roblox.com/docs/studio/testing-modes).
