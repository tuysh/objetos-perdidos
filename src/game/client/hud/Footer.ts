// El detector y los avisos quedan por encima de las herramientas y de la última fila táctil.
// Los márgenes y el ancho estimado de las leyendas son medidas de interfaz (no están en el anexo).
import { inputMode } from 'common/client/Input';
import * as Ui from 'common/client/ui';
import { Signal } from 'common/shared/Signal';
import { isHardMode } from '../Mode';
import { toolBounds } from './hotbar/ToolStrip';

const GAP = 8;
const HINTS = 452;
const DETECTOR = 240;

const moved = new Signal();
let touchHeight = 0;

export function reserveControls(height: number) {
  if (touchHeight === height) return;
  touchHeight = height;
  moved.fire();
}

function footer(area: Vector2) {
  const tools = toolBounds(area);
  const touch = inputMode() === 'touch';
  const scale = Ui.screenScale();
  const base = tools.bottom + tools.height + GAP;
  const compact = area.X < (HINTS * 2 + DETECTOR) * scale + 4 * GAP;
  const hintScale = math.min(scale, (area.X - GAP * 2) / HINTS);
  const hints = compact ? math.ceil(36 * hintScale) + GAP : 0;
  const extra = touch ? touchHeight : hints;
  const bottom = base + (isHardMode() ? extra : 0);
  return { base, bottom, compact, hintScale, scale, area };
}

export function watchFooter(gui: ScreenGui, layout: (info: ReturnType<typeof footer>) => void) {
  let size: Vector2 | undefined;
  Ui.watchArea(gui, (area) => {
    size = area;
    layout(footer(area));
  });
  const link = moved.connect(() => {
    if (size) layout(footer(size));
  });
  gui.Destroying.Connect(() => link.disconnect());
}
