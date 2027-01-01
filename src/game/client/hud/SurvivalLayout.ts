// Geometría en píxeles de la zona segura. Las capas de estado, mapa y controles tienen distintos
// órdenes de dibujo pero reservan el mismo espacio. Medidas de interfaz (no están en el anexo).
import { inputMode, isTenFoot } from 'common/client/Input';
import * as Ui from 'common/client/ui';
import { isHardMode } from 'game/client/Mode';

const GAP = 8;
const ICON_BUTTON = 46;
const MAP_SIZE = 150;

export function useButton(area: Vector2) {
  const small = math.min(area.X, area.Y) < 500;
  const side = small ? 60 : 84;
  const top = math.max(118, area.Y - (small ? 108 : 166) - side);
  return { side, top };
}

interface Shortcut {
  top: number;
  right: number;
  width: number;
  height: number;
  compact: boolean;
}

// En una pantalla baja el mapa y los accesos se ponen juntos debajo de la vida.
function shortcuts(
  area: Vector2,
  top: number,
  edge: number,
  scale: number,
  hard: boolean,
  sideWidth: number,
) {
  const touch = inputMode() === 'touch';
  const limit = touch ? useButton(area).top : area.Y - 80;
  const room = limit - top - GAP;
  const diameter = math.round(MAP_SIZE * scale);
  const height = math.max(touch ? ICON_BUTTON : 32, math.round(38 * scale));
  const rows = hard ? 2 : 1;
  const column = diameter + rows * (height + GAP);
  const compact = room < column;
  const width = compact ? ICON_BUTTON : math.max(102, diameter);
  const collection: Shortcut = { top, right: edge, width, height: compact ? ICON_BUTTON : height, compact };
  const ghost = { ...collection };
  const map = { top, right: edge, diameter };
  if (!compact) {
    ghost.top += height + GAP;
    map.top += rows * (height + GAP);
    return { collection, ghost, map };
  }

  const horizontal = hard && room < ICON_BUTTON * 2 + GAP;
  if (horizontal) ghost.right += ICON_BUTTON + GAP;
  else ghost.top += ICON_BUTTON + GAP;
  map.right = (hard ? ghost.right : edge) + ICON_BUTTON + GAP;
  map.diameter = math.max(ICON_BUTTON, math.min(diameter, room, sideWidth - (map.right - edge)));
  return { collection, ghost, map };
}

export function hudLayout(area: Vector2) {
  const hard = isHardMode();
  const edge = isTenFoot() ? 22 : 8;
  const inner = area.X - 2 * edge;
  const short = area.Y < 380;
  const across = short ? (inner - 2 * GAP) / (236 + 230 + 222 + 20) : (inner - GAP) / 450;
  const scale = math.min(Ui.screenScale(), math.max(0.5, across));
  const stats = inner >= 850 * scale ? 250 : 236;
  const iconsWidth = 3 * ICON_BUTTON + 2 * GAP;
  const vitals = short ? math.max(230, math.ceil(iconsWidth / scale)) : 210;
  const available = math.floor((inner - 2 * GAP) / scale) - stats - vitals - 20;
  const stacked = available < (short ? 174 : 222);
  const clockWidth = math.min(330, stacked ? math.floor(inner / scale) - 20 : available);
  const center = math.round((area.X + (stacked ? 0 : (stats - vitals) * scale)) / 2);
  const lampTop = edge + math.ceil(92 * scale) + GAP;
  const sideTop = stacked ? lampTop + (hard ? math.ceil(24 * scale) + GAP : 0) : edge;
  const actionsTop = sideTop + math.ceil(62 * scale) + GAP;
  const actions = shortcuts(area, actionsTop, edge, scale, hard, math.floor(vitals * scale));
  return { edge, scale, sideTop, stats, vitals, center, clockWidth, lampTop, ...actions };
}

export function collectionPosition(area: Vector2) {
  return hudLayout(area).collection;
}

export function placeStatus(gui: ScreenGui, card: Frame, kind: 'Stats' | 'Vitals' | 'Clock' | 'Lamp') {
  const zoom = Ui.make('UIScale', { Name: 'Fit' }, card);
  card.Name = kind;
  Ui.watchArea(gui, (area) => {
    const h = hudLayout(area);
    zoom.Scale = h.scale;
    if (kind === 'Stats') {
      card.Size = UDim2.fromOffset(h.stats, 90);
      card.Position = UDim2.fromOffset(h.edge, h.sideTop);
    } else if (kind === 'Vitals') {
      card.Size = UDim2.fromOffset(h.vitals, 62);
      card.Position = new UDim2(1, -h.edge, 0, h.sideTop);
    } else if (kind === 'Clock') {
      card.Size = UDim2.fromOffset(h.clockWidth, 58);
      card.Position = UDim2.fromOffset(h.center, h.edge);
    } else {
      card.Position = UDim2.fromOffset(h.center, h.lampTop);
    }
  });
}
