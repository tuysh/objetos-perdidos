---
name: pantalla-cliente
description: Agrega una pantalla de interfaz o un módulo de cliente nuevo (panel, menú, tarjeta del HUD, aviso, prompt) siguiendo los patrones del repo roblox-ts de Cazadores de Objetos Perdidos. Úsala cuando pidan "agrega un menú", "crea un panel", "nueva UI", "nueva ventana", "módulo de cliente", "startX en main.client.ts", "botón con soporte de mando", "que B cierre", "agrega un prompt E/R/F" o "icono en la interfaz".
---

# Pantalla o módulo de cliente

Antes de tocar nada: trabaja en un worktree (`AGENTS.md` §1) y lee `docs/direccion-arte.md` §8 (interfaz y controles) y §10 (cómo agregar cosas sin romper el estilo). Esta skill no repite eso: es el camino corto.

## Checklist

1. **Dónde va el archivo.** Solo el juego: `src/game/client/menus/` (ventanas modales), `src/game/client/hud/` (tarjetas fijas) o `src/game/client/fx/` (efectos). Solo el lobby: `src/lobby/client/` (ver `QueueUi.ts`, `ModsUi.ts`). Los dos places: `src/common/client/` (nunca importa de `game/*` ni `lobby/*`).
2. **Textos fuera de la lógica.** El copy va en `src/game/shared/story/SystemLines.ts` (el lobby, en `src/lobby/shared/Story.ts`). Ejemplo: `SystemLines.shopUi.title`. Solo letras, números y puntuación (— “ ” … • ·).
3. **Comunicación con el servidor.** El servidor es autoritativo. Si hace falta un remote nuevo, defínelo en `src/game/shared/Remotes.ts` (`ServerToClient` / `ClientToServer`, mira `OpenShop` y `Buy`) y valida con `typeIs` en el servidor lo que reciba. Estado leído: `readWorld` / `readPlayer` / `onWorldChanged` / `onPlayerChanged` de `game/shared/WorldState.ts`, nunca `GetAttribute` suelto.
4. **Escribe la clase** (plantilla abajo): el constructor arma la interfaz con un método `buildX()` por pieza; `start()` solo conecta eventos. Un archivo = una clase + `export function startX() { new X().start(); }`.
5. **Regístrala en `main.client.ts`** (`src/game/client/main.client.ts` o `src/lobby/client/main.client.ts`): `import { startX } from './menus/X';` y `startSafely('X', startX);` (esa función ya hace `task.spawn` + `pcall` + `warn`). No llames `startX()` directo ni crees otro `task.spawn`.
6. **Quién abre el panel.** Lo habitual: el servidor dispara un remote (p. ej. `Camp.ts:68` llama a `addPrompt` de `src/game/server/world/refuge/RefugeKit.ts`, que crea el `ProximityPrompt`, con un callback que hace `Remotes.OpenShop.fireClient(player)`) y el cliente pone `frame.Visible = true`.
7. Verifica (sección final) y di qué no pudiste probar fuera de Studio.

## Plantilla de un panel modal

Basada en `src/game/client/menus/ShopUi.ts`. `Remotes.OpenExample` y `SystemLines.exampleUi` son nombres de relleno: créalos (pasos 2 y 3) o usa los reales.

```ts
// Qué muestra y quién la abre (una línea).
import * as Ui from 'common/client/ui';
import { Colors } from 'common/shared/Theme';
import { Remotes } from 'game/shared/Remotes';
import { SystemLines } from 'game/shared/story/SystemLines';

const COPY = SystemLines.exampleUi;

class ExampleWindow {
  private readonly panel: Frame;
  private readonly list: ScrollingFrame;

  constructor() {
    const { frame, body } = Ui.panel(Ui.screenGui('ExampleUi'), COPY.title, new Vector2(540, 560));
    this.panel = frame;
    this.list = body;
    this.buildList();
  }

  private buildList() {
    Ui.listLayout(this.list, 6);
  }

  start() {
    Remotes.OpenExample.onClient(() => {
      this.refresh();
      this.list.CanvasPosition = Vector2.zero;
      this.panel.Visible = true; // el panel ya es modal: B / Retroceso lo cierra
    });
  }

  // Rehacer la lista sin perder el botón elegido con el mando.
  private refresh() {
    Ui.rebuildKeepingSelection(this.panel, () => {
      Ui.clearList(this.list);
      Ui.row(this.list, {
        title: COPY.rowTitle,
        description: COPY.rowText,
        order: 1,
        action: {
          text: COPY.buy,
          color: Colors.mint,
          name: 'buy_example', // nombre único: así se recupera la selección
          onClick: () => Remotes.Buy.fireServer('item', 'example'),
        },
      });
    });
  }
}

export function startExampleUi() {
  new ExampleWindow().start();
}
```

Para una tarjeta suelta (no modal) copia `VoteUi.ts`: `Ui.card(...)` + `Ui.fitToScreen(card)` + `gui.DisplayOrder`. Para pestañas, `Ui.tabs(...)` como en `ShopUi.refresh` (LB / RB las cambian solas). Para un panel con su propio `onBack`, `Ui.registerModal(frame, { selectFirst: false, onBack })` como `NoteUi.ts`.

## API que ya existe (todo en `src/common/client/ui/`, se importa como `Ui`)

- Contenedores: `screenGui(name, overlay?)`, `panel(gui, título, maxSize?, options?)` → `{ frame, body }`, `card(props, parent)`, `listLayout(target, gap)`, `fitToScreen(frame)` (en consola la escala es de al menos 1.25, `screenScale()` en `Scale.ts`), `popIn(frame)`.
- Piezas: `label(props, parent)`, `button(texto, props, parent, onClick)`, `row(parent, { title, description, dim, action })`, `tabs(...)`, `make('Frame', props, parent)`, `round`, `outline`, `padding`, `clearList(list)`.
- Iconos: `Ui.icon('sparkle' | 'diamond' | 'dot' | 'heart' | 'house' | 'arrow' | 'bag' | 'close', tamaño, color, parent)`.
- Mando: `Ui.glyphHint(botón, Enum.KeyCode.Return, Enum.KeyCode.ButtonA)` pone la tecla o el botón a la izquierda; `Ui.registerModal`, `Ui.selectFirstButton`, `Ui.blockPrompts(clave, bool)`, `Ui.isModalOpen()`.
- Colores y fuentes: solo de `src/common/shared/Theme.ts` (`Colors.paper/ink/pink/rose/mint/...`, `Fonts.title/body/bodyBold/hand/typewriter`, `TextSizes`). Nunca `Color3.fromRGB` suelto para algo del tema ni fuentes de Roblox (Gotham, SourceSans).
- Entrada: `src/common/client/Input.ts` (`inputMode()`, `InputModeChanged`, `isGamepadCursorOn()`, `rumble()`, `glyphFor`).

## Trampas de este repo

- **Nunca símbolos de texto como iconos** (✦ ♥ ⌂ ✕ ▲ ✉ →): no están en las fuentes del tema y en consola salen como `[]`. Usa `Ui.icon`.
- **`AutomaticSize` en algo que aparece de golpe:** llama `Ui.waitForFonts()` antes de mostrarlo (`NoteUi.show`), o se mide con la fuente de respaldo y se sale de su tarjeta.
- **Mando:** B siempre cierra y los modales eligen solo su primer botón. Si necesitas A/Enter u otro botón propio, usa `ContextActionService.BindActionAtPriority` con prioridad mayor que el modal (3000) y devuelve `Pass` si `isGamepadCursorOn()` (ver `NoteUi.bindFoldKeys`, prioridad 3100). `VoteUi` hace lo contrario: prioridad 2500 y cede a los modales con `Ui.isModalOpen()`. Fuera de los menús no robes el stick. Una lista debe poder recorrerse con la cruceta: las filas de `Ui.row` sin botón son seleccionables.
- **Botones que se rehacen** necesitan `Name` único y `Ui.rebuildKeepingSelection`, o con mando la selección salta al primero.
- **Un `Ui.button` ya trae sonido, estados y marco de selección:** no le cambies la fuente ni le quites el sonido.
- **Prompts:** solo `KeyboardKeyCode` E, R o F en el servidor (ejemplo `talkPrompt` en `src/game/server/npcs/NpcKit.ts`); `src/common/client/PromptUi.ts` pone solo el botón del mando (X, Y, B vía `GAMEPAD_BUTTON_FOR_KEY`). No configures `GamepadKeyCode` ni el estilo a mano.
- **`DisplayOrder`:** ponlo explícito si tu `ScreenGui` debe ir encima o debajo de otro (NoteUi 60, DawnUi 120, VoteUi 130, EyeTransition 200).
- **Sin ciclos de imports:** `import type` no cuenta, pero un módulo de UI no debe importar a otro del mismo nivel que lo importe de vuelta. Si dos pantallas comparten algo, súbelo a `shared/` o `common/client`.
- **Sin trabajo de Studio:** todo con `new Instance(...)` / `Ui.make`; nada de modelos ni imágenes subidas.
- Funciones de ~100 líneas máximo, números con nombre en constantes, formato con `npm run format`.

## Verificar

```bash
npm run build   # rbxtsc + rojo build de game.rbxlx y lobby.rbxlx
npm run check   # tools/check-imports.mjs: sin ciclos de imports
npx biome check <archivos tocados>  # sin --write; `npm run format` reescribe todo el repo, úsalo solo para formatear a propósito
```

En Studio (`rojo serve game.project.json --port 34881`, puerto libre distinto al de la copia principal): abre el panel y revisa con teclado, con mando (B cierra, LB/RB pestañas, cruceta recorre, A acepta) y en pantalla pequeña. Para forzar el remote desde el servidor en Studio, dispara `Remotes.OpenX.fireClient`. Informa qué probaste y qué no.

Más detalle: `docs/direccion-arte.md` (§8 interfaz y tabla de controles, §10), `docs/arquitectura.md` §1 (principios: startX, buildX, start) y §3 (main.client.ts), `AGENTS.md` §4 y §5.
