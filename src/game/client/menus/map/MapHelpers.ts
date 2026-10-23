// Constantes, tipos de estado, coordenadas y primitivas de dibujo compartidas entre el mapa
// grande, el minimapa y las banderitas del mundo.
import { Players } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import { Colors, Fonts, textColorOn } from 'common/shared/Theme';
import * as Config from 'game/shared/Config';
import type { MapMarker } from 'game/shared/Remotes';
import { readCharacter, readWorld } from 'game/shared/WorldState';

export const MAP_SIZE = Config.MAP_SIZE;
export const HALF_MAP = MAP_SIZE / 2;
export const GROUND_CELLS = 32; // una casilla por cuadro del suelo (Ground.CELL)
export const GRID_DIVISIONS = 8; // casillas con nombre: A–H × 1–8
export const FLASH_LIFETIME = 420; // segundos que un destello visto se queda en el mapa

const TEAM_COLORS: Color3[] = [
  Colors.rose,
  Colors.sky,
  Colors.mint,
  Colors.butter,
  Colors.lavender,
  Colors.peach,
];

export interface FlashRecord {
  position: Vector3;
  time: number;
  bright: boolean;
}

export interface FixedThingRecord {
  position: Vector3;
  label: string;
}

export interface MapZoneRecord {
  position: Vector3;
  radius: number;
  untilTime: number;
}

// Estado compartido de lo que sabe el mapa en el cliente.
export interface MapState {
  markers: MapMarker[];
  dugHoles: Vector3[];
  flashes: FlashRecord[];
  things: Map<string, FixedThingRecord>;
  places: Map<Instance, Vector3 | undefined>;
  zone?: MapZoneRecord;
  dirty: boolean;
}

export function createMapState(): MapState {
  return {
    markers: [],
    dugHoles: [],
    flashes: [],
    things: new Map(),
    places: new Map(),
    zone: undefined,
    dirty: true,
  };
}

export function playerColor(targetPlayer: Player): Color3 {
  const character = targetPlayer.Character;
  const tint = character ? readCharacter(character, 'Tint') : undefined;
  if (tint !== undefined) {
    return tint;
  }
  const index = math.max(0, Players.GetPlayers().indexOf(targetPlayer));
  return TEAM_COLORS[index % TEAM_COLORS.size()];
}

export function ownerColor(userId: number): Color3 {
  const owner = Players.GetPlayerByUserId(userId);
  return owner ? playerColor(owner) : Colors.inkSoft;
}

// La raíz (HumanoidRootPart) de un jugador vivo.
export function aliveRootOf(targetPlayer: Player): BasePart | undefined {
  const character = targetPlayer.Character;
  if (!character) {
    return undefined;
  }
  const humanoid = character.FindFirstChildOfClass('Humanoid');
  const root = character.FindFirstChild('HumanoidRootPart');
  if (root && root.IsA('BasePart') && humanoid && humanoid.Health > 0) {
    return root;
  }
  return undefined;
}

export function inField(position: Vector3): boolean {
  return math.max(math.abs(position.X), math.abs(position.Z)) <= HALF_MAP + 50;
}

// "C4": la casilla del mapa donde cae `position`.
export function cellName(position: Vector3): string {
  const col = math.clamp(
    math.floor(((position.X + HALF_MAP) / MAP_SIZE) * GRID_DIVISIONS),
    0,
    GRID_DIVISIONS - 1,
  );
  const row = math.clamp(
    math.floor(((position.Z + HALF_MAP) / MAP_SIZE) * GRID_DIVISIONS),
    0,
    GRID_DIVISIONS - 1,
  );
  return `${string.char(65 + col)}${row + 1}`;
}

export function uvOf(x: number, z: number): Vector2 {
  return new Vector2(x / MAP_SIZE + 0.5, z / MAP_SIZE + 0.5);
}

export function scalePositionAt(x: number, z: number): UDim2 {
  return UDim2.fromScale(x / MAP_SIZE + 0.5, z / MAP_SIZE + 0.5);
}

export function placePosition(place: Instance): Vector3 | undefined {
  if (place.IsA('BasePart')) {
    return place.Position;
  }
  if (place.IsA('Model') && place.FindFirstChildWhichIsA('BasePart', true)) {
    const [boundingCFrame] = place.GetBoundingBox();
    return boundingCFrame.Position;
  }
  return undefined;
}

// Con la Estática, la Noche Ciega o fuera del campo, el minimapa pierde la señal.
export function hasNoSignal(localPlayer: Player): boolean {
  const root = aliveRootOf(localPlayer);
  if (root && !inField(root.Position)) {
    return true;
  }
  if (readWorld('DayEvent') === 'Estatica') {
    return true;
  }
  const conds = readWorld('NightConds');
  return (
    readWorld('Phase') !== 'Day' &&
    conds !== undefined &&
    conds.find('Ciega', 1, true)[0] !== undefined
  );
}

// --- Piezas de dibujo ---

export function drawDot(
  color: Color3,
  size: number,
  parent: Instance,
  zIndex = 3,
): Frame {
  const frame = Ui.make(
    'Frame',
    {
      Size: UDim2.fromOffset(size, size),
      AnchorPoint: new Vector2(0.5, 0.5),
      BackgroundColor3: color,
      ZIndex: zIndex,
    },
    parent,
  );
  Ui.round(frame, 0, 0.5);
  Ui.outline(frame, Colors.ink, 1.5);
  return frame;
}

export function drawMapIcon(
  kind: Ui.IconKind,
  color: Color3,
  size: number,
  parent: Instance,
  zIndex = 3,
): Frame {
  const iconFrame = Ui.icon(kind, size, color, parent);
  iconFrame.ZIndex = zIndex;
  return iconFrame;
}

// Insignia: un círculo de color con una letra (lugares del día, la N del norte).
export function drawBadge(
  letter: string,
  color: Color3,
  size: number,
  parent: Instance,
  zIndex = 3,
): Frame {
  const dot = drawDot(color, size, parent, zIndex);
  Ui.label(
    {
      Text: letter,
      Size: UDim2.fromScale(0.75, 0.75),
      Position: UDim2.fromScale(0.5, 0.5),
      AnchorPoint: new Vector2(0.5, 0.5),
      TextColor3: textColorOn(color),
      FontFace: Fonts.bodyBold,
      ZIndex: zIndex,
    },
    dot,
  );
  return dot;
}

// Nombre chiquito bajo un icono.
export function addCaption(text: string, under: GuiObject) {
  if (text === '') {
    return;
  }
  const captionLabel = Ui.label(
    {
      Text: text,
      Size: UDim2.fromOffset(0, 14),
      AutomaticSize: Enum.AutomaticSize.X,
      Position: new UDim2(0.5, 0, 1, 1),
      AnchorPoint: new Vector2(0.5, 0),
      TextScaled: false,
      TextSize: 12,
      FontFace: Fonts.bodyBold,
      ZIndex: under.ZIndex,
    },
    under,
  );
  Ui.make(
    'UIStroke',
    {
      Color: Colors.paper,
      Thickness: 2,
    },
    captionLabel,
  );
}

// Marca numerada (1..N en pantalla; `marker.index` va desde 0) con el color de quien la puso.
export function drawMarkerDot(
  marker: MapMarker,
  localUserId: number,
  size: number,
  parent: Instance,
  zIndex: number,
): Frame {
  const color = ownerColor(marker.ownerId);
  const dot = drawDot(color, size, parent, zIndex);
  Ui.label(
    {
      Text: tostring(marker.index + 1),
      Size: UDim2.fromScale(0.8, 0.8),
      Position: UDim2.fromScale(0.5, 0.5),
      AnchorPoint: new Vector2(0.5, 0.5),
      TextColor3: textColorOn(color),
      FontFace: Fonts.bodyBold,
      ZIndex: zIndex,
    },
    dot,
  );
  const stroke = dot.FindFirstChildOfClass('UIStroke');
  if (stroke && marker.ownerId === localUserId) {
    stroke.Thickness = 2.5; // las tuyas, con el borde más grueso
  }
  return dot;
}
