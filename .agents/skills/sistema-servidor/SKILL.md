---
name: sistema-servidor
description: Agrega un sistema nuevo al servidor del juego (src/game/server) siguiendo el patron del repo, con clase mas singleton con start(), arranque en main.server.ts, Signals tipadas, reinicio con Run.restarted y sin ciclos de imports. Usalo cuando pidan "agrega un sistema", "crea un modulo del servidor", "nuevo manager", "conectar un sistema a main.server.ts", "escuchar una senal de otro sistema", "que se reinicie con la partida" o cuando npm run check reporte un ciclo de imports.
---

# Agregar un sistema nuevo al servidor del juego

Reglas generales (worktree, comandos, estilo): `AGENTS.md`. Estructura y DAG de imports: `docs/arquitectura.md` (secciones 1, 3 y 4; "Arranque en el servidor" y "Reglas clave del DAG en el servidor" estan en la seccion 4). Los numeros de balance salen de `docs/diseno-loop.md` y van en `src/game/shared/Config.ts`. Esta skill es solo el procedimiento.

## Checklist

1. Trabaja en tu worktree (AGENTS.md seccion 1), nunca en la copia principal.
2. Decide la carpeta en `src/game/server/`: `run/` (estado de partida o jugador), `cycle/` (dia/noche/mazo), `economy/`, `world/`, `creatures/`, `npcs/`. Un archivo por sistema, nombre en PascalCase (`Faro.ts`).
3. Si es una carta del mazo, NO es un sistema: es `cycle/events/<Id>.ts` registrada en `cycle/events/registry.ts` (interfaz `DeckEvent` en `cycle/events/DeckEvent.ts`). Nunca importa `Deck`. Ademas necesita su id en `Config.CARDS` (si no, `Deck` nunca la roba), sus numeros en `Config.EVENT` y sus textos en `story/EventCopy`; sigue la skill `carta-del-mazo`.
4. Escribe la clase y exporta el singleton (plantilla abajo). Nada se conecta ni se crea en el Workspace al importar el archivo: todo va en `start()`.
5. Numeros con significado: de diseno en `Config.ts` (mismo nombre que en el anexo de `docs/diseno-loop.md`); locales, como `const` con nombre arriba del archivo.
6. Textos jugables en `src/game/shared/story/`, geometria en `src/game/shared/appearances/`; la logica no lleva prosa ni siluetas.
7. Si necesita red, define el Remote en `src/game/shared/Remotes.ts` y valida lo que llega con `typeIs` en el servidor (el cliente solo manda intenciones). Atributos replicados: `writeWorld`/`writePlayer` de `src/game/shared/WorldState.ts`, nunca `SetAttribute` suelto.
8. Registra el arranque en `src/game/server/main.server.ts` (ver "Orden").
9. Si guarda estado de la partida, reinicialo con `Run.restarted` (ver "Reinicio").
10. Verifica (ver "Verificar").

## Plantilla minima

Copiada del estilo de `economy/Consumables.ts`, `creatures/Companion.ts` y `npcs/Nest.ts`. Usa solo identificadores que existen hoy.

```ts
// Faro: ejemplo. Una linea sobre que hace y que lo usa.
import { Players } from '@rbxts/services';
import { Signal } from 'common/shared/Signal';
import { DayNight } from 'game/server/cycle/DayNight';
import { PlayerData } from 'game/server/run/PlayerData';
import { Run } from 'game/server/run/Run';
import * as Config from 'game/shared/Config';

const TICK = 1; // segundos entre revisiones

class BeaconSystem {
  // Avisa a quien escuche (los oyentes corren en otro hilo, en el orden en que se conectaron).
  readonly lit = new Signal<[player: Player, range: number]>();

  private readonly litOnce = new Set<Player>();

  start() {
    DayNight.nightStarted.connect(() => this.onNight());
    Players.PlayerRemoving.Connect((player) => this.litOnce.delete(player));
    Run.restarted.connect(() => this.litOnce.clear()); // partida nueva: estado limpio
    task.spawn(() => {
      while (true) {
        task.wait(TICK);
        this.tick();
      }
    });
  }

  private onNight() {
    const rng = Run.rng('faro', DayNight.getDay()); // azar reproducible por noche
    if (rng.NextNumber() < 0.5) {
      Run.nightFlags.noBreak = true; // bandera de la noche: Deck la borra al amanecer
    }
  }

  private tick() {
    for (const player of Players.GetPlayers()) {
      const level = PlayerData.level(player, 'Lamp'); // nivel efectivo (agrietada = uno menos)
      if (level > 0 && !this.litOnce.has(player)) {
        this.litOnce.add(player);
        this.lit.fire(player, Config.LAMP_RANGE[level] ?? 0);
      }
    }
  }
}

export const Beacon = new BeaconSystem();
```

## Orden en `main.server.ts`

Cada sistema se arranca con `startSafely('Nombre', () => Sistema.start())`: usa `pcall`, si uno falla deja `warn` y los demas siguen. Agrega el `import` (copia el orden de `main.server.ts`: alias `common/` y `game/` antes que `./`, alfabetico; `npx biome check --write <archivo>` lo ordena) y la linea. El orden importa porque los oyentes de una `Signal` corren en el orden en que se conectaron. Orden actual y razon (`docs/arquitectura.md`):

- `TerrainGen` va primero; despues `Run` y `PlayerData`: casi todos los demas los usan en su `start()`.
- Tu sistema va despues de todo lo que lee o escucha en `start()` (`DayNight`, `Nights`, `Shop`...).
- `Deck` va casi al final porque las cartas usan todos los sistemas; `Metrics` al ultimo porque solo escucha. No pongas nada despues de `Metrics` salvo que solo escuche.
- Los sistemas comunes a los dos places (`Avatar`, `Collection`) van arriba y viven en `src/common/server/`.

## Senales entre modulos

- Entre modulos del mismo lado usa `Signal` de `common/shared/Signal.ts`, no `BindableEvent`: `readonly algo = new Signal<[player: Player]>();` y `.connect(...)` / `.fire(...)`.
- `fire` usa `task.defer`: los oyentes no corren en el acto ni bloquean al que dispara, y un oyente que falla no frena a los demas. No dependas de que el efecto ya ocurrio justo despues del `fire`.
- Quien escucha importa a quien emite, nunca al reves. Ejemplos: `Deck` escucha `Nights.dawnSettled`; `Metrics` escucha `Shop.sold`, `Death.died`, `Digging.lostFound`.

## Estado de la partida

- Reinicio: `Run.restarted` (Signal sin argumentos) se dispara en `Run.restart()`. Todo estado propio del sistema (mapas, contadores, banderas, modelos) se limpia ahi, como hacen `Nest.ts` y `Companion.ts`. Si el estado es por jugador, ademas limpia en `Players.PlayerRemoving`.
- Azar: `Run.rng(proposito, n)` devuelve un `Random` con la semilla del dia; mismo `proposito` y `n` en la misma partida dan lo mismo. Usa un `proposito` unico por sistema y `n` = noche o dia (`Run.rng('spots', day)` en `Digging.ts`). No uses `math.random` para algo que deba ser reproducible.
- Mejoras del jugador: `PlayerData.level(player, id)`, no leas `profile.upgrades` directo. El perfil puede no existir aun: `PlayerData.get(player)` devuelve `undefined`; espera `PlayerData.profileLoaded` si lo necesitas al entrar.
- Banderas: `Run.dayFlags` / `Run.nightFlags` son objetos tipados (`DayFlags`, `NightFlags` en `run/Run.ts`). Para un efecto nuevo agrega el campo opcional ahi con un comentario, y leelo con `?? valor`. Se borran en `Deck` al amanecer (despues de que `Nights` cobra); no las borres tu.
- Lo que la partida muestra al cliente va por `writeWorld`. El medidor Verdad/Victima y la piedad nunca se publican.

## Evitar ciclos de imports

`TS.import` falla al cargar si A importa B y B importa A (tambien con rodeos A -> B -> C -> A). Los `import type` se borran al compilar y no cuentan.

- Direccion permitida: sistemas altos importan a los bajos (`Run`, `PlayerData`, `Config`, `Signal`). `Run` no importa `DayNight` ni `World` ni `Shop`.
- Si B necesita avisar a A y A ya importa B: B expone una `Signal` y A se conecta (patron de `Nights.dawnSettled`). B no importa A.
- Si B necesita llamar algo de A: inyecta, no importes. Tres formas ya usadas en el repo:
  - Callbacks al construir: `new SewerBuilder().build({ onClimb: ..., onTakeHeart: ... })` en `creatures/Sewer.ts`; el metodo `build` recibe funciones, no la clase.
  - Registro en vez de import: con `Dialogue.define(id, {...})` (`npcs/Dialogue.ts`), quien define importa `Dialogue` y `Dialogue` no importa a quien define. Con `DECK_EVENTS` es al reves: `cycle/events/registry.ts` importa las cartas y ninguna carta importa el registro; una carta que importe `registry` o `Deck` crea un ciclo.
  - Pieza compartida: `World` expone `World.sellBin` y `Shop.start()` le cuelga el prompt, asi `World` no importa `Shop`.
- Tipos compartidos entre dos sistemas: muevelos a un tercer archivo (`shared/` o `import type`).
- `src/common` nunca importa de `game/*` ni `lobby/*`; `game/*` y `lobby/*` no se importan entre si.

## Verificar

```bash
npm run build   # rbxtsc + rojo build de game.rbxlx y lobby.rbxlx, sin errores
npm run check   # tools/check-imports.mjs: falla si hay un ciclo en out/
npm run format  # Biome: solo formatea, no ordena imports (usa npx biome check --write <archivo>)
```

`npm run check` lee `out/`, asi que corre antes `npm run compile` (o `build`). Si falta `node_modules`, `npm ci`. La logica casi no se prueba fuera de Studio: en Studio sincroniza con `rojo serve game.project.json --port 34881` (puerto propio en worktree, revisa con `ss -ltn`), juega y mira Output buscando `[main] <Nombre> falló al arrancar`. Para cartas de eventos: `_G.forceEvent(id)`. Al entregar, di que compilaste y que no pudiste probar en Studio.

## Errores tipicos

- Conectar eventos de Roblox o crear Parts al nivel del archivo en vez de en `start()`.
- Olvidar la linea en `main.server.ts`: el sistema compila pero nunca arranca.
- Meter el sistema antes de aquello que usa en `start()` (llega `undefined` o un Folder que aun no existe).
- Estado propio sin limpiar en `Run.restarted`: la segunda partida del mismo servidor arrastra datos de la primera.
- Usar `GetAttribute`/`SetAttribute` sueltos en vez de `WorldState.ts`.
- Funcion de mas de ~100 lineas o numeros magicos sin nombre (AGENTS.md, filosofia de codigo).
- Textos con simbolos (flechas, corazones) en copy: solo letras, numeros y puntuacion (— “ ” … • ·).
