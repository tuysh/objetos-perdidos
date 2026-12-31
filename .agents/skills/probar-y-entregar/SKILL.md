---
name: probar-y-entregar
description: Verifica y entrega un cambio en este repo TypeScript con Lunarc (Objetos Perdidos) - corre format, build y check, interpreta los errores típicos de Sloptor y de check-imports, prueba en Studio con Lunarc y dice qué reportar. Úsala cuando digas "compila", "verifica", "prueba esto", "falla npm run build", "hay un ciclo de imports", "cómo pruebo en Studio", "ya terminé", "entrega" o "commitea".
---

# Probar y entregar un cambio

Detalles de comandos y worktrees: `AGENTS.md` (§1, §3, §6, §7). Arquitectura: `docs/arquitectura.md`. Aquí solo el orden, los errores y las trampas.

## Checklist

1. **Estás en tu worktree, no en la copia principal.**
   `[ "$(git rev-parse --git-dir)" != "$(git rev-parse --git-common-dir)" ] && echo worktree || echo PRINCIPAL`
   Si dice PRINCIPAL, no toques nada (`AGENTS.md` §1).
2. **Dependencias:** comprueba la [instalación de Lunarc](../../../README.md#instalar-en-linux). Si falta `node_modules/`, corre `npm ci` (y `git lfs pull` si los `.ogg` son punteros de texto).
3. **Formato:** `npm run format` (Biome, `biome.json`: comillas simples, 110 columnas, punto y coma). Revisa con `git diff --stat` que solo tocó tus archivos. Si aparecen `docs/arquitectura.md` o `docs/direccion-arte.md` sin que los hayas tocado, son del formateador (alinea tablas Markdown): restáuralos con `git restore <archivo>` en tu worktree antes de commitear.
4. **Compilar los dos places:** `npm run build` = `lunarc build` de `game.rbxlx` y `lobby.rbxlx`. Debe acabar sin errores. Para iterar rápido: `npm run compile` o `npm run watch`.
5. **Ciclos de imports:** `npm run check` (`tools/check-imports.mjs`) lee `out/`, así que corre después de compilar. Debe imprimir `Sin ciclos de imports (N módulos).`
6. **Pruebas locales.** `npm run verify` revisa los tipos, los casos de Lune y los contratos de ambos lugares. Con `dev` activo usa `lunarc test --no-compile`.
7. **Si cambiaste audio:** `python3 tools/gen_audio.py` y `git status` para ver qué `.ogg` cambiaron (hay que decirle al usuario cuáles re-subir).
8. **Probar en Studio** si el cambio es jugable (abajo).
9. **Reportar** (abajo). Commit solo si el usuario lo pide.

`out/`, `include/`, `.rotor/`, `.lunarc/`, `.codex/config.toml`, `node_modules/`, `game.rbxlx`, `lobby.rbxlx` (los que genera `npm run build`) y `sourcemap.json` están en `.gitignore`: no los añadas. Cualquier otro `.rbxlx` no está ignorado: tampoco lo añadas.

## Errores típicos de compilación

`tsconfig.json` tiene `strict`, `noUnusedLocals` y `noUnusedParameters`: un import o variable sin usar **rompe el build**.

| Error | Qué significa | Arreglo |
|---|---|---|
| `TS6133 'x' is declared but its value is never read` | Variable, import o parámetro sin usar. | Bórralo. Si es un parámetro obligatorio de callback, nómbralo `_x`. |
| `TS2307 Cannot find module 'common/shared/X'` | Ruta mal escrita. Se importa con `baseUrl: src` (`common/shared/Net`, `game/shared/Config`), y mayúsculas exactas (`forceConsistentCasingInFileNames`). | Corrige la ruta; revisa que el archivo exista en `src/`. |
| `TS2339 Property 'x' does not exist` en un Instance | Los tipos de `@rbxts/types` no conocen el hijo o atributo. | Usa `FindFirstChild`/`WaitForChild` con cast, o `readWorld`/`readPlayer` de `game/shared/WorldState.ts` para atributos. |
| `Cannot index a method without calling it!` | Usaste un método como valor (`return c.disconnect;`). | Llámalo o envuélvelo: `() => a.b()`. |
| `Attempted to assign method where non-method was expected.` (o su inversa) | roblox-ts distingue métodos (`obj:f()`) de propiedades de función (`obj.f()`) al asignar. | Ver "Trampas" abajo. |
| Error de roblox-ts por una característica de JS no soportada (`for...in`: "for-in loop statements are not supported!"; regex: "Regular expressions are not supported!") | El compilador no traduce esa construcción a Luau. | Reescríbela con `for (const [k, v] of pairs(...))` o un `Map`/array; `Date` no existe, usa `os.time()`. (`delete obj.x` sí compila, a `obj.x = nil`.) |
| `Luau: Requested module was required recursively` (en Studio, no al compilar) | Ciclo de imports. | Corre `npm run check`. |

## Errores de `npm run check`

Imprime un archivo por línea y sale con código 1:
```
Ciclo: out/.../A.luau
    -> out/.../B.luau
    -> out/.../A.luau
```
Las rutas van desde la raíz del repo y cada flecha es un `TS.import` real.

- Rompe el ciclo en la flecha que menos sentido tenga: normalmente el módulo "de abajo" no debería conocer al de "arriba".
- Si el import solo sirve para un **tipo**, cámbialo a `import type { X } from '...'`: se borra al compilar y no crea arista (ejemplos: `src/common/client/PromptUi.ts` importa `Connection` de `common/shared/Signal` así).
- Si usa un valor, mueve lo compartido a un módulo más bajo (p. ej. `common/shared/`) o comunica con una `Signal` (`common/shared/Signal`) en vez de importar al otro.
- Prohibido cruzar places: `game/*` y `lobby/*` no se importan entre sí; `common/*` no importa de ninguno de los dos.
- Si `check` dice `Sin ciclos` pero no compilaste, está leyendo un `out/` viejo: corre `npm run compile` primero.

## Trampas de roblox-ts que ya mordieron aquí

- **Asignar a `_G`** no tiene tipo: se hace con cast, solo en Studio, como en `src/game/server/cycle/Deck.ts`:
  ```ts
  if (RunService.IsStudio()) {
    (
      _G as unknown as {
        forceEvent?: (id: string) => void;
      }
    ).forceEvent = (id) => this.force(id);
  }
  ```
- **Propiedad de función vs método en interfaces.** `interface Connection { disconnect: () => void }` (propiedad, se llama `c.disconnect()`) compila distinto a `disconnect(): void` (método, se llama `c:disconnect()`). Si el objeto lo construyes tú como literal (`{ disconnect: () => {...} }`, ver `common/shared/Signal.ts`), declara la interfaz como **propiedad**; con un método el literal y la llamada no coinciden en `self`.
- **`typeIs`, no `typeof`.** Todo lo que llega por Remote o por datos guardados se valida con `typeIs`, que recibe un solo tipo por llamada: `typeIs(valor, 'table')` o `typeIs(valor, 'string') || typeIs(valor, 'number')` (ver `common/server/Collection.ts`, `common/server/Avatar.ts`). El servidor es autoritativo: nunca confíes en el cliente.
- **Atributos replicados:** `readWorld/writeWorld/onWorldChanged/readPlayer` de `game/shared/WorldState.ts`, nunca `GetAttribute` suelto.
- **Clase + singleton sin efectos al importar:** `export const X = new SharedX();` y todo se conecta en `start()` llamado desde `main.server.ts`/`main.client.ts`. Una conexión hecha al importar rompe el orden de arranque.
- **Arrays de roblox-ts:** índice base 0 en TS, pero `.remove(i)` y `.push` son los de roblox-ts; `Signal` ya lo hace bien, copia su estilo.

## Probar en Studio

Casi nada se prueba fuera de Studio. Con tu worktree:

1. `npm run build` y `npm run watch` (o `compile`) para tener `out/` al día.
2. Elige puertos libres (la copia principal usa 34872 y 34873): `ss -ltn | grep 3488`
3. Sirve el place que tocaste:
   - `lunarc serve game 34881`
   - `lunarc serve lobby 34880`
4. Abre `game.rbxlx` (o `lobby.rbxlx`) en Studio, conecta el plugin de Rojo a ese puerto y pulsa Play.
5. Para forzar una carta de evento, en la consola del servidor de Studio: `_G.forceEvent("Nido")` (ids en `Config.CARDS`, `src/game/shared/Config.ts`; código en `src/game/server/cycle/Deck.ts`).
6. **No se puede probar en Studio:** el viaje lobby a juego (`TeleportService.TeleportAsync` en `src/lobby/server/Departure.ts`; los IDs están en `src/common/shared/Places.ts`) ni el audio subido. Dilo en el reporte.
7. Cierra `lunarc serve` al terminar para liberar el puerto.

## Qué reportar al usuario

Corto y honesto (`AGENTS.md` §6.4):

- Resultado de `npm run build` y `npm run check` (pasaron o el error exacto).
- Qué probaste en Studio y qué **no** pudiste probar (teletransporte, audio nuevo, multijugador).
- Si tocaste audio: qué `.ogg` debe volver a subir.
- Archivos principales cambiados y en qué rama/worktree quedó.
- Que **no hiciste commit** ni `git push` (si no lo pidió).

## Commit

Solo cuando el usuario lo pida, sigue la [lista de comprobación para commits](references/committer.md) en la rama de tu worktree. Si el usuario solicita delegar, Codex dispone del [agente `committer`](../../../.codex/agents/committer.toml). La publicación y la integración en `main` se rigen por `AGENTS.md` §§1 y 7.
