// Paneles modales y navegación con mando (docs/direccion-arte.md, sección 8).
// Un marco registrado con registerModal entra en la pila cuando se hace visible y sale al
// ocultarse. Mientras haya alguno abierto:
//   · B / Retroceso cierra el de arriba; LB / RB cambian sus pestañas (registerTabs)
//   · el stick derecho desplaza su lista; en paneles de lectura (sin botones) también el
//     izquierdo y la cruceta
//   · con mando se elige solo su primer botón, el ratón queda libre y los prompts del mundo se apagan
// El cursor libre del mando (botón de Vista) es el de Roblox (StarterGui.VirtualCursorMode).
// Lo que no es un panel pero tampoco quiere prompts (el diálogo) usa blockPrompts.
import {
  ContextActionService,
  GamepadService,
  GuiService,
  ProximityPromptService,
  RunService,
  TweenService,
  UserInputService,
} from '@rbxts/services';
import * as Sfx from 'common/shared/Sfx';
import {
  InputModeChanged,
  inputMode,
  isGamepadCursorOn,
  rumble,
} from '../Input';
import { screenScale } from './Scale';

export interface ModalOptions {
  selectFirst?: boolean; // false: no elegir un botón al abrir (el mapa mueve su propio cursor)
  onBack?: () => void; // qué hace B (por defecto: ocultar el panel)
  silent?: boolean; // sin sonido de abrir/cerrar
}

interface Tabs {
  ids: string[];
  current: string;
  onSelect: (id: string) => void;
}

const stack: GuiObject[] = [];
const optionsOf = new Map<GuiObject, ModalOptions>();
const tabsOf = new Map<GuiObject, Tabs>();
const promptBlocks = new Set<string>();

// Apaga los prompts del mundo mientras alguna clave lo pida.
export function blockPrompts(key: string, blocked: boolean) {
  if (blocked) {
    promptBlocks.add(key);
  } else {
    promptBlocks.delete(key);
  }
  ProximityPromptService.Enabled = promptBlocks.size() === 0;
}

export function isModalOpen(): boolean {
  return stack.size() > 0;
}

function topModal(): GuiObject | undefined {
  return stack[stack.size() - 1];
}

function usingGamepadSelection(): boolean {
  return inputMode() === 'gamepad' && !isGamepadCursorOn();
}

// La lista desplazable más grande dentro de `frame`.
function mainScroller(frame: GuiObject): ScrollingFrame | undefined {
  let best: ScrollingFrame | undefined;
  let bestArea = 0;
  for (const descendant of frame.GetDescendants()) {
    if (descendant.IsA('ScrollingFrame') && descendant.Visible) {
      const area = descendant.AbsoluteSize.X * descendant.AbsoluteSize.Y;
      if (area > bestArea) {
        [best, bestArea] = [
          descendant,
          area,
        ];
      }
    }
  }
  return best;
}

function isShown(item: GuiObject, root: Instance): boolean {
  let current: Instance | undefined = item;
  while (current && current !== root) {
    if (current.IsA('GuiObject') && !current.Visible) {
      return false;
    }
    current = current.Parent;
  }
  return true;
}

// LayoutOrder del hijo directo de `root` que contiene a `item` (el orden de la lista recién
// rehecha, antes de que se recalculen las posiciones).
function layoutOrderUnder(item: GuiObject, root: Instance): number {
  let current: Instance = item;
  while (current.Parent && current.Parent !== root) {
    current = current.Parent;
  }
  return current.IsA('GuiObject') ? current.LayoutOrder : 0;
}

// Elementos seleccionables visibles dentro de `root`, en el orden de la lista y, dentro de cada
// fila, de arriba a abajo y de izquierda a derecha.
function selectablesIn(root: Instance): GuiObject[] {
  const items: GuiObject[] = [];
  for (const descendant of root.GetDescendants()) {
    if (
      descendant.IsA('GuiObject') &&
      descendant.Selectable &&
      descendant.Name !== 'Close' &&
      descendant.Name.sub(1, 4) !== 'tab_' &&
      isShown(descendant, root)
    ) {
      items.push(descendant);
    }
  }
  items.sort((a, b) => {
    const orderA = layoutOrderUnder(a, root);
    const orderB = layoutOrderUnder(b, root);
    if (orderA !== orderB) {
      return orderA < orderB;
    }
    const dy = a.AbsolutePosition.Y - b.AbsolutePosition.Y;
    if (math.abs(dy) > 6) {
      return dy < 0;
    }
    return a.AbsolutePosition.X < b.AbsolutePosition.X;
  });
  return items;
}

// Encadena arriba / abajo entre los elementos de una lista para que con mando siempre se pueda
// bajar y subir fila por fila aunque haya encabezados o filas sin botón.
export function chainList(container: Instance) {
  const items = selectablesIn(container);
  items.forEach((item, i) => {
    item.NextSelectionUp = items[i - 1];
    item.NextSelectionDown = items[i + 1];
  });
  if (items.size() === 0) {
    return;
  }
  for (const descendant of container.GetDescendants()) {
    if (descendant.IsA('GuiObject') && descendant.Name.sub(1, 4) === 'tab_') {
      descendant.NextSelectionDown = items[0];
    }
  }
}

// Desplaza la lista que contiene `item` para que quede a la vista.
function scrollIntoView(item: GuiObject) {
  const scroller = item.FindFirstAncestorWhichIsA('ScrollingFrame');
  if (!scroller) {
    return;
  }
  const windowTop = scroller.AbsolutePosition.Y;
  const windowHeight = scroller.AbsoluteWindowSize.Y;
  if (windowHeight <= 0) {
    return;
  }
  const margin = math.min(36, windowHeight * 0.2);
  const itemTop = item.AbsolutePosition.Y;
  const itemBottom = itemTop + item.AbsoluteSize.Y;
  const maxY = math.max(0, scroller.AbsoluteCanvasSize.Y - windowHeight);
  let y = scroller.CanvasPosition.Y;
  if (itemTop < windowTop + margin) {
    y -= windowTop + margin - itemTop;
  } else if (itemBottom > windowTop + windowHeight - margin) {
    y += itemBottom - (windowTop + windowHeight - margin);
  }
  scroller.CanvasPosition = new Vector2(
    scroller.CanvasPosition.X,
    math.clamp(y, 0, maxY),
  );
}

GuiService.GetPropertyChangedSignal('SelectedObject').Connect(() => {
  const selected = GuiService.SelectedObject;
  if (selected) {
    scrollIntoView(selected);
  }
});

function selectInside(frame: GuiObject) {
  if (
    !usingGamepadSelection() ||
    !frame.Visible ||
    !frame.Parent ||
    optionsOf.get(frame)?.selectFirst === false
  ) {
    return;
  }
  const scroller = mainScroller(frame);
  if (scroller) {
    chainList(scroller);
  }
  const current = GuiService.SelectedObject;
  if (
    current &&
    current.IsDescendantOf(frame) &&
    current.Visible &&
    current.Selectable
  ) {
    return;
  }
  // Mejor el primer elemento de la lista que el botón X o la pestaña de la esquina
  const first =
    (scroller ? selectablesIn(scroller)[0] : undefined) ??
    selectablesIn(frame)[0];
  if (first) {
    GuiService.SelectedObject = first;
  } else {
    pcall(() => {
      return GuiService.Select(frame);
    });
  }
}

// Con mando, elige el primer botón de `root` (lo que aparece después de abrir un modal).
export function selectFirstButton(root: GuiObject) {
  if (usingGamepadSelection()) {
    selectInside(root);
  }
}

// Rehace el contenido de `root` sin perder la selección del mando: vuelve a elegir el botón con
// el mismo Name (dale nombres únicos a los botones que se rehacen) y reencadena la lista.
export function rebuildKeepingSelection(root: GuiObject, rebuild: () => void) {
  const selected = GuiService.SelectedObject;
  const selectedName =
    selected && selected.IsDescendantOf(root) ? selected.Name : undefined;
  rebuild();
  const scroller = mainScroller(root);
  if (scroller) {
    chainList(scroller);
  }
  if (!usingGamepadSelection()) {
    return;
  }
  const again =
    selectedName !== undefined
      ? root.FindFirstChild(selectedName, true)
      : undefined;
  if (again && again.IsA('GuiObject') && again.Selectable && again.Visible) {
    GuiService.SelectedObject = again;
  } else if (root.Visible) {
    selectInside(root);
  }
}

// Botones del modal de arriba ----------------------------------------------------------------

function onBack(
  _: string,
  state: Enum.UserInputState,
): Enum.ContextActionResult {
  const frame = topModal();
  if (state !== Enum.UserInputState.Begin || !frame) {
    return Enum.ContextActionResult.Pass;
  }
  const back = optionsOf.get(frame)?.onBack;
  if (back) {
    back();
  } else {
    frame.Visible = false;
  }
  return Enum.ContextActionResult.Sink;
}

function onTabButton(
  _: string,
  state: Enum.UserInputState,
  input: InputObject,
): Enum.ContextActionResult {
  const frame = topModal();
  const tabs = frame ? tabsOf.get(frame) : undefined;
  if (state !== Enum.UserInputState.Begin || !tabs || tabs.ids.size() < 2) {
    return Enum.ContextActionResult.Pass;
  }
  const index = math.max(0, tabs.ids.indexOf(tabs.current));
  const step = input.KeyCode === Enum.KeyCode.ButtonL1 ? -1 : 1;
  Sfx.play('ui.tab', {
    volume: 0.4,
  });
  rumble(0.12, 0.035);
  tabs.onSelect(tabs.ids[(index + step + tabs.ids.size()) % tabs.ids.size()]);
  return Enum.ContextActionResult.Sink;
}

// Pestañas de `panel`: LB / RB las cambian mientras el panel esté arriba.
export function registerTabs(
  panel: GuiObject,
  ids: string[],
  current: string,
  onSelect: (id: string) => void,
) {
  tabsOf.set(panel, {
    ids,
    current,
    onSelect,
  });
}

// Desplazamiento con los sticks y la cruceta ------------------------------------------------

let rightStickY = 0;
let leftStickY = 0;
let dpadY = 0;

function onRightStick(
  _: string,
  state: Enum.UserInputState,
  input: InputObject,
): Enum.ContextActionResult {
  rightStickY =
    state === Enum.UserInputState.End || state === Enum.UserInputState.Cancel
      ? 0
      : input.Position.Y;
  return Enum.ContextActionResult.Sink;
}

UserInputService.InputBegan.Connect((input) => {
  if (input.KeyCode === Enum.KeyCode.DPadUp) {
    dpadY = 1;
  } else if (input.KeyCode === Enum.KeyCode.DPadDown) {
    dpadY = -1;
  }
});
UserInputService.InputChanged.Connect((input) => {
  if (input.KeyCode === Enum.KeyCode.Thumbstick1) {
    leftStickY = input.Position.Magnitude < 0.2 ? 0 : input.Position.Y;
  }
});
UserInputService.InputEnded.Connect((input) => {
  if (input.KeyCode === Enum.KeyCode.Thumbstick1) {
    leftStickY = 0;
  } else if (
    input.KeyCode === Enum.KeyCode.DPadUp ||
    input.KeyCode === Enum.KeyCode.DPadDown
  ) {
    dpadY = 0;
  }
});

RunService.RenderStepped.Connect((dt) => {
  const frame = topModal();
  const scroller = frame ? mainScroller(frame) : undefined;
  if (!scroller) {
    return;
  }
  const maxY = math.max(
    0,
    scroller.AbsoluteCanvasSize.Y - scroller.AbsoluteWindowSize.Y,
  );
  if (maxY <= 1) {
    return;
  }
  let speed = math.abs(rightStickY) >= 0.2 ? rightStickY : 0;
  // En paneles de lectura (sin filas para recorrer, como las notas de Sol), también el stick
  // izquierdo y la cruceta
  if (
    speed === 0 &&
    usingGamepadSelection() &&
    selectablesIn(scroller).size() <= 1
  ) {
    speed = math.abs(leftStickY) >= 0.25 ? leftStickY : dpadY * 0.85;
  }
  if (math.abs(speed) > 0.05) {
    scroller.CanvasPosition = new Vector2(
      scroller.CanvasPosition.X,
      math.clamp(scroller.CanvasPosition.Y - speed * 900 * dt, 0, maxY),
    );
  }
});

// La pila -----------------------------------------------------------------------------------

function syncBindings() {
  const open = isModalOpen();
  blockPrompts('modal', open);
  if (open) {
    ContextActionService.BindActionAtPriority(
      'UiBack',
      onBack,
      false,
      3000,
      Enum.KeyCode.ButtonB,
      Enum.KeyCode.Backspace,
    );
    ContextActionService.BindActionAtPriority(
      'UiTabs',
      onTabButton,
      false,
      3000,
      Enum.KeyCode.ButtonL1,
      Enum.KeyCode.ButtonR1,
    );
    ContextActionService.BindActionAtPriority(
      'UiScroll',
      onRightStick,
      false,
      3000,
      Enum.KeyCode.Thumbstick2,
    );
    return;
  }
  ContextActionService.UnbindAction('UiBack');
  ContextActionService.UnbindAction('UiTabs');
  ContextActionService.UnbindAction('UiScroll');
  rightStickY = 0;
  if (isGamepadCursorOn()) {
    pcall(() => {
      return GamepadService.DisableGamepadCursor();
    });
  }
}

function openModal(frame: GuiObject) {
  if (stack.includes(frame)) {
    return;
  }
  frame.SelectionGroup = true;
  frame.SelectionBehaviorUp = Enum.SelectionBehavior.Stop;
  frame.SelectionBehaviorDown = Enum.SelectionBehavior.Stop;
  frame.SelectionBehaviorLeft = Enum.SelectionBehavior.Stop;
  frame.SelectionBehaviorRight = Enum.SelectionBehavior.Stop;
  stack.push(frame);
  syncBindings();
  if (!optionsOf.get(frame)?.silent) {
    Sfx.play('ui.open', {
      volume: 0.4,
    });
  }
  const fit = frame.FindFirstChild('Fit');
  if (fit && fit.IsA('UIScale')) {
    const target = screenScale();
    fit.Scale = target * 0.9;
    TweenService.Create(
      fit,
      new TweenInfo(0.2, Enum.EasingStyle.Back, Enum.EasingDirection.Out),
      {
        Scale: target,
      },
    ).Play();
  }
  task.defer(selectInside, frame);
}

function closeModal(frame: GuiObject) {
  const index = stack.indexOf(frame);
  if (index < 0) {
    return;
  }
  stack.remove(index);
  const selected = GuiService.SelectedObject;
  if (selected && selected.IsDescendantOf(frame)) {
    GuiService.SelectedObject = undefined;
  }
  syncBindings();
  if (!optionsOf.get(frame)?.silent) {
    Sfx.play('ui.close', {
      volume: 0.35,
    });
  }
  const below = topModal();
  if (below) {
    task.defer(selectInside, below);
  }
}

// Registra `frame` como modal: entra en la pila cuando se hace visible y sale al ocultarse.
export function registerModal(frame: GuiObject, options: ModalOptions = {}) {
  optionsOf.set(frame, options);
  frame.GetPropertyChangedSignal('Visible').Connect(() => {
    return frame.Visible ? openModal(frame) : closeModal(frame);
  });
  frame.Destroying.Connect(() => {
    closeModal(frame);
    optionsOf.delete(frame);
    tabsOf.delete(frame);
  });
  if (frame.Visible) {
    openModal(frame);
  }
}

// Con mando, al cambiar de dispositivo con un panel abierto, elegir su primer botón.
InputModeChanged.connect((mode) => {
  const frame = topModal();
  if (mode === 'gamepad' && frame) {
    selectInside(frame);
  }
});

// El cursor libre del mando y la selección de botones no conviven: al encenderlo se suelta la
// selección; al apagarlo con un panel abierto, se vuelve a elegir.
GamepadService.GetPropertyChangedSignal('GamepadCursorEnabled').Connect(() => {
  const frame = topModal();
  if (isGamepadCursorOn()) {
    GuiService.SelectedObject = undefined;
  } else if (frame) {
    task.defer(selectInside, frame);
  }
});
