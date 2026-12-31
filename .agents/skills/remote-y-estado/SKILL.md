---
name: remote-y-estado
description: Agrega un RemoteEvent tipado (ClientToServer / ServerToClient de common/shared/Net) con validacion typeIs en el servidor, o publica estado replicado con los atributos tipados de game/shared/WorldState.ts. Usalo cuando pidan "agrega un remote", "el cliente le avisa al servidor", "el servidor le manda X al cliente", "nuevo RemoteEvent", "validar lo que manda el cliente", "onServer", "publicar un atributo", "readWorld/writeWorld", "onWorldChanged" o "replicar estado al HUD".
---

# Remote tipado y estado replicado

Reglas generales del repo en `AGENTS.md` (§4) y `docs/arquitectura.md`. Aqui solo el procedimiento. Trabaja en tu worktree (`AGENTS.md` §1), nunca en la copia principal.

## Primero decide: remote o atributo

- **Evento puntual** (una compra, un golpe de pala, un aviso, abrir una pantalla): RemoteEvent.
- **Valor que el cliente lee en cualquier momento** (fase del dia, objetos entregados, dinero): atributo con `WorldState.ts`. En `game/*` nada de `GetAttribute`/`SetAttribute` sueltos (excepcion de `common/*` en la seccion B).
- Direccion: `ServerToClient` = el servidor avisa; `ClientToServer` = el cliente pide. El servidor es autoritativo: el cliente solo manda intenciones.

## A. Agregar un RemoteEvent

Archivo segun el place (el juego y el lobby nunca se importan entre si):

| Place | Archivo |
|---|---|
| Juego | `src/game/shared/Remotes.ts` (objeto `Remotes`) |
| Lobby | `src/lobby/shared/Remotes.ts` (objeto `Remotes`) |
| Colección (ambos places) | `src/common/shared/CollectionRemotes.ts` (objeto `CollectionRemotes`) |

Checklist:

1. Declara el remote dentro del objeto, con tipos con nombre y un comentario de quien lo dispara. El nombre debe ser unico dentro de su `FOLDER`:
   ```ts
   Buy: new ClientToServer<[kind: BuyKind, id: string]>(FOLDER, 'Buy'),
   Notify: new ServerToClient<[text: string]>(FOLDER, 'Notify'),
   Dig: new ClientToServer(FOLDER, 'Dig'), // sin datos
   ```
   Si el payload es un objeto o union, exporta el tipo en ese mismo archivo (`DigResult`, `FixedMarker`) para que servidor y cliente usen el mismo. Datos opcionales: un objeto (`{ key, position? }`), no argumentos sueltos con huecos.
2. Escucha en el servidor con `onServer` en un `start()` del modulo (clase + singleton, nada al importar). Los argumentos llegan como `unknown`: revisalos **todos** antes de usarlos (ver plantilla).
3. Dispara desde el cliente con `Remotes.X.fireServer(...)` (ej. `Remotes.Buy.fireServer(purchase.kind, purchase.id)` en `src/game/client/menus/ShopUi.ts`), o desde el servidor con `fireClient(player, ...)` / `fireAll(...)` y escucha en el cliente con `onClient(...)` (ej. `Remotes.Notify.onClient` en `src/game/client/hud/Hud.ts`).
4. Si el modulo del servidor es nuevo, registralo en `src/game/server/main.server.ts` (`startSafely('Nombre', () => X.start())`); en el lobby, `src/lobby/server/main.server.ts`. Si no es nuevo, no toques el main.
5. Si el listener del cliente va en un modulo nuevo, exporta `startX()` (solo `new Clase().start()`), importalo y registralo con `startSafely('Nombre', startX)` en `src/game/client/main.client.ts` (o `src/lobby/client/main.client.ts`); sin eso nunca se conecta. Si va en un modulo que ya arranca, no toques el main.

## Plantilla de validacion (servidor)

Copiada del estilo de `src/game/server/world/Markers.ts` y `src/game/server/economy/Shop.ts`:

```ts
import * as Config from 'game/shared/Config';
import { PlayerData } from 'game/server/run/PlayerData';
import { Remotes } from 'game/shared/Remotes';

// `HALF_MAP` es local en Markers.ts (no se exporta): la guarda se copia por modulo.
const HALF_MAP = Config.MAP_SIZE / 2;

// En start():
Remotes.AddMarker.onServer((player, x, z) => this.add(player, x, z));

// El handler recibe unknown y valida todo antes de tocar estado.
private add(player: Player, x: unknown, z: unknown) {
  const profile = PlayerData.get(player);
  if (!profile || !isMapCoordinate(x) || !isMapCoordinate(z)) {
    return;
  }
  // ... limite, cooldown, estado de la partida, y solo entonces actuar
}

// Guarda de tipo (copiala por modulo; si la reutilizas, exportala desde un modulo compartido): typeIs + NaN + rango.
function isMapCoordinate(value: unknown): value is number {
  return (
    typeIs(value, 'number') &&
    // biome-ignore lint/suspicious/noSelfCompare: check for NaN
    value === value &&
    value >= -HALF_MAP &&
    value <= HALF_MAP
  );
}
```

Variantes reales para copiar la idea:
- Cadenas contra una lista: `Vote.ts` (`typeIs(choice, 'string') && vote.isOption(choice)`), `Shop.ts` (`onBuy` busca el `kind` en `this.handlers` y rechaza si no existe).
- En `src/lobby/server/Departure.ts`, `Depart` valida la tabla con `typeIs(mods, 'table')`. `allowedMods` limita los elementos, descarta repetidos y comprueba el modo y los desbloqueos.
- Enteros: `Markers.remove` (`typeIs(index, 'number') && index === math.floor(index)` y rango).
- Anti-spam: `src/common/server/Collection.ts` (`ClientAchievement`, cooldown con `os.clock()`), `src/game/server/npcs/Dialogue.ts` (`lastActionAt`).
- Sin datos (`Dig`, `MoonStare`, `FinalChoice`): ignora cualquier argumento; igual valida el estado (`Digging.onDig`).

## B. Estado replicado con atributos

Todo lo del juego vive en `src/game/shared/WorldState.ts`. Hay tres interfaces: `WorldAttributes` (en `workspace`), `PlayerAttributes` (en cada `Player`) y `CharacterAttributes` (en el `Model` del personaje).

1. Agrega la clave con su tipo y un comentario `// Modulo: que es` en la interfaz que toque. Los nombres son los mismos en Luau: no renombres uno existente sin cambiar a todos sus usos. Para una familia dinamica ya hay patrones (`Part_${string}`, `Item_${string}`, `Up_${string}`).
2. Servidor escribe: `writeWorld('Pot', n)`, `writePlayer(player, 'Money', n)`, `writeCharacter(character, 'LastHit', 'Mina')`. `undefined` borra el atributo.
3. Cliente (o servidor) lee: `readWorld`, `readPlayer`, `readCharacter`; todos devuelven `T | undefined`. Escucha cambios con `onWorldChanged('Phase', (phase) => ...)` / `onPlayerChanged(player, 'Grietas', (v) => ...)` (ejemplos en `src/game/client/hud/Hud.ts`). No hay `onCharacterChanged`.
4. Los tipos compuestos (listas, tablas) se publican como JSON en un `string` (`DeliveredIds`, `Carried`); documentalo en el comentario.
5. Las claves "Solo cliente (no se replica)" (`Static`, `FaseLuna`) las escribe el cliente en su propio `Player`/`Workspace`: nunca las leas desde el servidor.
6. `common/*` no puede importar `WorldState.ts`: sus claves de `CharacterAttributes` se usan crudas, como etiqueta del modelo que las pone. Excepciones actuales: `Tint` (`SetAttribute` en `common/server/Avatar.ts`) y `DigAt` (`GetAttributeChangedSignal` en `common/client/animation/PlayerAnimation.ts`). No las conviertas en via tipada salvo que muevas el accesor a `common/shared`.
7. Las etiquetas propias de un modelo (`Rig`, `MapIcon`, `Loose`…) no van aqui; viven en el modulo que las pone.

## Pitfalls de este repo

- Un secreto no se publica en atributos: el medidor Verdad/Victima es oculto y "nunca se publica" (`AGENTS.md` §4). Todo atributo de `workspace` lo ve cualquier cliente.
- El remote se crea al **cargar** el modulo `Remotes.ts` en el servidor; por eso `main.server.ts` lo importa de primero (`import 'game/shared/Remotes'`). El cliente lo espera con `WaitForChild` la primera vez que lo usa. No crees `RemoteEvent` a mano.
- `onServer` entrega `(player, ...args: unknown[])`: aunque declares `[kind: BuyKind, id: string]`, ese tipo solo guia al cliente. Castear sin `typeIs` es un bug.
- Rechaza `NaN` en numeros (`value === value`), enteros no enteros y strings fuera de la lista permitida; revisa limites y cooldowns, y que el jugador pueda hacer eso ahora (`isInRefuge`, estado de partida).
- Respuestas de rechazo: retorna en silencio o avisa con `Remotes.Notify.fireClient(player, texto)`; el texto va en `src/game/shared/story/`, no en la logica.
- Limpia el estado por jugador en `Players.PlayerRemoving` (mapas `Map<Player, ...>`).
- DAG de imports: `common/*` no importa de `game/*` ni `lobby/*`. Si un remote lo usan los dos places, va en `CollectionRemotes.ts` o en otro modulo de `common/shared`. Usa `import type` para tipos.
- Entre modulos del mismo lado usa `Signal`, no un remote.

## Verificar

```bash
npm run build   # lunarc build de game.rbxlx y lobby.rbxlx
npm run check   # sin ciclos de imports
```

Solo lectura sobre lo que tocaste: `npx biome lint <archivos>` y `npx biome format <archivos>` (sin `--write`). No corras `npm run format`: reescribe todo el repo.

Es casi imposible probar fuera de Studio: di en la entrega que solo compilaste. Si puedes, prueba en Studio con Play que (1) el cliente dispara y el servidor reacciona, (2) mandar basura (`nil`, `NaN`, string en vez de numero) desde la consola del cliente no rompe nada.
