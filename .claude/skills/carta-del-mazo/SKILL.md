---
name: carta-del-mazo
description: Agrega una carta (evento) nueva al mazo de eventos del juego (roblox-ts) - archivo en server/cycle/events, registro en registry.ts, línea en Config.CARDS y Config.EVENT, textos en story/EventCopy, banderas del día/noche y prueba con _G.forceEvent. Úsala cuando pidan "agrega un evento", "carta nueva del mazo", "nuevo evento de día/noche", "crea una carta", "DeckEvent", "registrar un evento" o cuando haya que tocar Deck, registry.ts o Config.EVENT.
---

# Agregar una carta al mazo

Antes: lee `AGENTS.md` (worktree obligatorio, estilo K.I.S.S., §6 antes de entregar) y la sección 6 de `docs/diseno-loop.md` (diseño del mazo y catálogo 6.1/6.2). Aquí solo está el procedimiento.

Todo vive en `src/game/`. Una carta toca **cinco sitios**; si falta uno, no sale o rompe al robar.

## Cómo funciona (resumen)

- `server/cycle/Deck.ts` roba al amanecer una carta `day` (desde `DECK_DAY_FROM` = día 2) y, al atardecer desde `DECK_NIGHT_CARD_FROM` (noche 3), con 50 % una `night` (se anuncia al atardecer, empieza al anochecer).
- Elegibilidad: noche mínima `min`, enfriamiento `cooldown` (días), `oncePerRun`, y tu `eligible()` si lo defines.
- Peso = lerp(`early`, `late`) entre la noche 4 y la 12. `early: 0` = no sale al principio.
- Fuerte = `min >= Config.DECK_STRONG_MIN` (8): si ayer salió una fuerte, hoy pesan la mitad.
- `objects: true` = puede dar objetos perdidos (pesa el doble con 2+ días secos).
- Azar con la semilla del día: usa `context.rng` (o `Run.rng('proposito', n)`), nunca `math.random`.
- `runStep` (función suelta en `Deck.ts`) ejecuta `start/stop/dusk` dentro de `pcall`: un error solo deja `warn("[Deck] <id>.<paso> falló: ...")`.

## Checklist

1. **Carta**: crea `server/cycle/events/<Id>.ts` y exporta `<Id>Event: DeckEvent` (interfaz en `events/DeckEvent.ts`).
   - `start(context)`: obligatorio. Día: al amanecer. Noche: al anochecer.
   - `stop?(context)`: deshace lo que dejó `start`. Día: al anochecer o con el siguiente amanecer. Noche: al amanecer.
   - `dusk?(context)`: solo de día, empieza el atardecer (ej. `Robo`).
   - `eligible?({ id, kind, night })`: sin esto siempre puede salir (ej. `Robo`: `stealablePartIds().size() > 0`).
   - `context` trae `id`, `kind`, `night`, `rng`.
2. **Registro**: en `server/cycle/events/registry.ts` importa `<Id>Event` y agrégalo a `DECK_EVENTS` (clave = el id, en orden alfabético de imports, dentro de su sección 6.1/6.2). Explícito, nada de auto-descubrimiento.
3. **Baraja**: en `shared/Config.ts`, array `CARDS`, agrega `{ id, kind, min, early, late, cooldown }` (+ `objects` / `oncePerRun` si aplica). El `id` es idéntico en registry, `CARDS`, `EVENT` y `EventCopy`.
4. **Números**: en `shared/Config.ts`, objeto `EVENT`, agrega `<Id>: { ... }`. Nada de números sueltos en la carta; nombres del anexo de `docs/diseno-loop.md` cuando existan. Rangos como `[min, max]`.
5. **Textos**: en `shared/story/EventCopy.ts`:
   - `cards.<Id> = { name, rumor }` (lo muestra `client/hud/EventCardUi.ts`; las de historia van como rumor, sin explicar).
   - `lines.<clave>` para los avisos que dispara la carta con `Remotes.Notify.fireAll(...)`.
   - Sol es una cosa (nunca él/ella). Solo letras, números y puntuación; sin símbolos tipo ✦ ♥.
   - Textos de prompts, votos, carteles y noticias: también en `EventCopy` (`prompts`, `votes`, `poster`, `tvNews`).
   - Modelos o accesorios: en `game/shared/appearances/EventProps.ts`, no en el archivo de la carta.
6. **Banderas** (solo si otro sistema debe enterarse): añade el campo opcional a `DayFlags` o `NightFlags` en `server/run/Run.ts`, escríbelo en `start` (`Run.dayFlags.x = ...`) y léelo en el sistema que corresponda (ej. `economy/Shop.ts` lee `sellBonus`). `Deck.onDawn` las borra solas (`Run.clearDayFlags/clearNightFlags`), no las limpies tú salvo que `stop` deba quitar algo vivo (instancias, conexiones, estados).
7. **Verifica** (abajo).

## Plantilla mínima

Copiada del estilo de `events/Pago.ts` y `events/Madruga.ts`:

```ts
// <Nombre> (docs/diseno-loop.md, 6.1): <una línea de qué hace>.

import { Run } from 'game/server/run/Run';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { EventCopy } from 'game/shared/story/EventCopy';
import type { DeckEvent } from './DeckEvent';

export const MiCartaEvent: DeckEvent = {
  start() {
    Run.dayFlags.sellBonus = Config.EVENT.MiCarta.sellBonus;
    Remotes.Notify.fireAll(EventCopy.lines.miCarta);
  },
  // stop() { ... }  solo si start dejó algo vivo (Instances, conexiones, Companion.setChatty...)
};
```

```ts
// registry.ts
import { MiCartaEvent } from './MiCarta';
//   ...en DECK_EVENTS:
  MiCarta: MiCartaEvent,

// Config.ts -> CARDS
  { id: 'MiCarta', kind: 'day', min: 2, early: 8, late: 6, cooldown: 3 },
// Config.ts -> EVENT
  MiCarta: { sellBonus: 0.5 },

// story/EventCopy.ts -> cards y lines
  MiCarta: { name: 'Nombre corto', rumor: 'Frase breve, sin explicar.' },
  miCarta: 'Aviso al empezar.',
```

Si la carta usa estado propio, hazlo como las demás: objeto con funciones sueltas arriba del archivo o una clase privada; nada se ejecuta al importar. Ayudas ya hechas en `events/CardKit.ts` (`cardPrompt`, cuerpos de jugadores vivos). Ejemplos mayores: `Madruga.ts` (tiempo + bandera de noche), `Robo.ts` (`eligible` + `dusk`), `Lluvia.ts` (llama a `Digging`).

## Trampas de este repo

- **Falta en `registry.ts` pero está en `CARDS`**: `Deck.isEligible` hace `DECK_EVENTS[card.id]` y `event.eligible` revienta al robar. Al revés (en registry, no en `CARDS`): nunca sale, sin error.
- Ids con mayúscula inicial en `registry`/`CARDS`/`EVENT`/`EventCopy.cards`; las claves de `EventCopy.lines` van en minúscula inicial.
- Una carta `night` pasa por el atardecer: no uses `dusk` (solo se llama a las de día).
- `Run.dayFlags` no se limpia en `stop`; se limpia al siguiente amanecer. Si necesitas que algo termine al anochecer, léelo comprobando `DayNight`/estado, o ponlo en `stop`.
- No guardes estado fuera de `Run`/`PlayerData`: `Run.restarted` se dispara y `Deck` hace `stop()` de sus dos cartas activas (noche y día); tus tablas propias no se vacían solas.
- Cartas con ventaja/dinero: respeta el anexo de `docs/diseno-loop.md`; no inventes valores sin ponerlos en `Config.EVENT`.
- `AGENTS.md` §4: sin ciclos de imports (la carta importa de `game/server/*`, `game/shared/*`; nada importa a la carta salvo `registry`), `Remotes`/`WorldState` tipados, nunca `GetAttribute` suelto.
- Funciones de ~100 líneas máximo; si `start` crece, divide en métodos con nombre.

## Verificar

```bash
npm ci          # solo si el worktree no tiene node_modules (AGENTS.md §1)
npm run build   # rbxtsc + rojo build de game.rbxlx y lobby.rbxlx, sin errores
npm run check   # sin ciclos de imports
```

Prueba en Studio (casi nada se prueba fuera):

1. `npm run watch` (o `npm run compile`): Rojo sirve `out/`, sin compilar Studio no recibe tu carta. Luego `rojo serve game.project.json --port <libre>` (en un worktree no uses 34873; revisa `ss -ltn`), abre `game.rbxlx` en Studio, conecta el plugin de Rojo a ese puerto y Play.
2. En la consola del servidor: `_G.forceEvent("MiCarta")`. Solo existe en Studio (`RunService.IsStudio()`).
3. `force` busca el id en `Config.CARDS` (si no está, no hace nada en silencio), cierra la activa del mismo tipo y llama a `start` con la noche actual. **No** dispara la tarjeta de `Remotes.EventCard`, no comprueba `eligible` ni peso, y no avanza el reloj; si `stop`/`dusk` importan, pruébalos esperando al atardecer o al amanecer.
4. Revisa Output: cualquier `[Deck] MiCarta.start falló: ...` es un error de tu carta.

Al reportar, di qué probaste (compilación y check) y qué no (Studio, tarjeta visual, peso real del sorteo).
