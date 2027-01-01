// Tablero del mapa grande: el campo dibujado con sus colinas y flores en casillas A–H × 1–8,
// los hoyos cavados, los destellos vistos, los lugares del día, los bultos, las marcas de todos y
// la posición de cada jugador. Al lado o debajo, la lista del equipo y la leyenda (MapSidebar.ts);
// con mando, la mira (MapGamepadCursor.ts).
import { Players, Workspace } from '@rbxts/services';
import { inputMode } from 'common/client/Input';
import * as Ui from 'common/client/ui';
import { Colors, Fonts } from 'common/shared/Theme';
import * as Config from 'game/shared/Config';
import * as Ground from 'game/shared/Ground';
import * as MapIcons from 'game/shared/MapIcons';
import { SystemLines } from 'game/shared/story/SystemLines';
import { MapGamepadCursor } from './MapGamepadCursor';
import {
  addCaption,
  aliveRootOf,
  drawBadge,
  drawDot,
  drawMapIcon,
  drawMarkerDot,
  FLASH_LIFETIME,
  GRID_DIVISIONS,
  GROUND_CELLS,
  HALF_MAP,
  inField,
  MAP_SIZE,
  type MapState,
  playerColor,
  scalePositionAt,
} from './MapHelpers';
import { MapSidebar } from './MapSidebar';

const PANEL_MAX = new Vector2(940, 660);
const SIDE_COLUMN_WIDTH = 230;
const HINT_HEIGHT = 24; // medidas de interfaz (no están en el anexo)
const GAP = 10;
const MIN_LEGEND = 88;
const COPY = SystemLines.mapUi;
const GRASS_WHILE_PAINTING = Color3.fromRGB(176, 226, 168);

// Una capa transparente que cubre todo el mapa (para agrupar lo que se dibuja encima).
function makeLayer(parent: Frame, zIndex: number): Frame {
  return Ui.make(
    'Frame',
    { Size: UDim2.fromScale(1, 1), BackgroundTransparency: 1, Interactable: false, ZIndex: zIndex },
    parent,
  );
}

// Un círculo en el mapa de `radius` studs alrededor de (x, z).
function makeMapCircle(parent: Frame, x: number, z: number, radius: number, color: Color3): Frame {
  const diameter = (radius * 2) / MAP_SIZE;
  const circle = Ui.make(
    'Frame',
    {
      Size: UDim2.fromScale(diameter, diameter),
      AnchorPoint: new Vector2(0.5, 0.5),
      Position: scalePositionAt(x, z),
      BackgroundColor3: color,
      Interactable: false,
      ZIndex: 2,
    },
    parent,
  );
  Ui.round(circle, 0, 0.5);
  return circle;
}

// El campo pintado: el color de cada cuadro y sus colinas (más claro de cara al noroeste).
function paintGround(parent: Instance) {
  Ground.waitSeed();
  const cellSize = MAP_SIZE / GROUND_CELLS;
  for (let i = 0; i < GROUND_CELLS; i++) {
    for (let j = 0; j < GROUND_CELLS; j++) {
      const x = -HALF_MAP + (i + 0.5) * cellSize;
      const z = -HALF_MAP + (j + 0.5) * cellSize;
      const height = Ground.heightAt(x, z);
      const northwestHeight = Ground.heightAt(x - cellSize / 2, z - cellSize / 2);
      const shade = math.clamp(1 + (height - northwestHeight) * 0.035, 0.82, 1.15);
      const color = Ground.colorAt(new Vector3(x, height, z));

      Ui.make(
        'Frame',
        {
          Size: new UDim2(1 / GROUND_CELLS, 1, 1 / GROUND_CELLS, 1),
          Position: UDim2.fromScale(i / GROUND_CELLS, j / GROUND_CELLS),
          BackgroundColor3: new Color3(
            math.min(1, color.R * shade),
            math.min(1, color.G * shade),
            math.min(1, color.B * shade),
          ),
          BorderSizePixel: 0,
        },
        parent,
      );
    }
    if (i % 8 === 7) {
      task.wait(); // de a poco, para no trabar el juego
    }
  }
}

// Las líneas de las casillas y sus nombres: letras arriba (A–H) y números a la izquierda (1–8).
function drawGrid(mapFrame: Frame) {
  const gridProps = {
    BackgroundColor3: Colors.paper,
    BackgroundTransparency: 0.55,
    BorderSizePixel: 0,
    Interactable: false,
    ZIndex: 2,
  };
  const labelProps = {
    Size: UDim2.fromOffset(12, 13),
    AnchorPoint: new Vector2(0.5, 0.5),
    TextColor3: Colors.ink,
    FontFace: Fonts.bodyBold,
    Interactable: false,
    ZIndex: 2,
  };

  for (let k = 0; k < GRID_DIVISIONS; k++) {
    const fraction = k / GRID_DIVISIONS;
    // Reservar la esquina para que A y 1 se distingan en las ocho columnas, incluso en móvil.
    const center = (k + 0.5) / GRID_DIVISIONS;
    const corner = k === 0 ? 10 : 0;
    if (k > 0) {
      Ui.make(
        'Frame',
        { ...gridProps, Size: new UDim2(0, 1, 1, 0), Position: UDim2.fromScale(fraction, 0) },
        mapFrame,
      );
      Ui.make(
        'Frame',
        { ...gridProps, Size: new UDim2(1, 0, 0, 1), Position: UDim2.fromScale(0, fraction) },
        mapFrame,
      );
    }
    Ui.label(
      {
        ...labelProps,
        Text: string.char(65 + k),
        Position: new UDim2(center, corner, 0, 9),
      },
      mapFrame,
    );
    Ui.label(
      {
        ...labelProps,
        Text: tostring(k + 1),
        Position: new UDim2(0, 9, center, corner),
      },
      mapFrame,
    );
  }
}

export class MapCanvas {
  readonly panelFrame: Frame;
  readonly mapFrame: Frame;

  private readonly ground: Frame;
  private painted = false;
  private readonly staticLayer: Frame;
  private readonly peopleLayer: Frame;
  private readonly selfArrow: Frame;
  private readonly peopleDots = new Map<Player, Frame>();
  private readonly hintLabel: TextLabel;
  private readonly sidebar: MapSidebar;
  private readonly cursor: MapGamepadCursor;

  constructor(gui: ScreenGui, onMarkAtUv: (uv: Vector2) => void) {
    const { frame, body } = Ui.panel(gui, COPY.title, PANEL_MAX, {
      selectFirst: false,
      separateCursor: true,
    });
    this.panelFrame = frame;

    const content = Ui.make(
      'Frame',
      { Size: body.Size, Position: body.Position, BackgroundTransparency: 1 },
      this.panelFrame,
    );

    this.mapFrame = this.buildMapFrame(content);
    this.ground = makeLayer(this.mapFrame, 1);
    drawGrid(this.mapFrame);
    this.drawRefuge();
    this.staticLayer = makeLayer(this.mapFrame, 3);
    this.peopleLayer = makeLayer(this.mapFrame, 6);
    this.selfArrow = drawMapIcon('arrow', Colors.sky, 20, this.peopleLayer, 7);
    this.cursor = new MapGamepadCursor(this.mapFrame, onMarkAtUv);

    this.hintLabel = Ui.label(
      {
        Name: 'Hint',
        TextXAlignment: Enum.TextXAlignment.Center,
        TextColor3: Colors.inkSoft,
        FontFace: Fonts.bodyBold,
      },
      content,
    );
    Ui.make('UITextSizeConstraint', { MaxTextSize: 17 }, this.hintLabel);
    this.sidebar = new MapSidebar(body);
    // El tamaño es el del panel sin animar. El zoom de apertura no debe recolocar el tablero.
    const place = (area: Vector2) => {
      const width = math.min(area.X * frame.Size.X.Scale, PANEL_MAX.X) + content.Size.X.Offset;
      const height = math.min(area.Y * frame.Size.Y.Scale, PANEL_MAX.Y) + content.Size.Y.Offset;
      if (width > 0 && height > 0) this.layout(content, body, math.floor(width), math.floor(height));
    };
    Ui.watchArea(gui, place);
    frame.GetPropertyChangedSignal('Size').Connect(() => place(gui.AbsoluteSize));

    this.connectClicks(onMarkAtUv);
  }

  // ---------- Construcción ----------

  private layout(content: Frame, body: ScrollingFrame, width: number, height: number) {
    const stacked = height >= width;
    const short = !stacked && height < 280;
    const legend = math.min(SIDE_COLUMN_WIDTH, math.floor(width * 0.36));
    const fieldWidth = stacked ? width : width - legend - GAP;
    const fieldHeight = stacked ? height - MIN_LEGEND - GAP : height;
    const side = math.max(1, math.min(fieldWidth - 6, fieldHeight - (short ? 6 : HINT_HEIGHT + GAP)));
    const x = math.floor((fieldWidth - side) / 2);
    const y = stacked || short ? 3 : math.max(3, math.floor((fieldHeight - side - HINT_HEIGHT) / 2));
    this.mapFrame.Size = UDim2.fromOffset(side, side);
    this.mapFrame.Position = UDim2.fromOffset(x, y);
    const left = stacked ? 0 : width - legend;
    const top = stacked ? y + side + HINT_HEIGHT + GAP : short ? HINT_HEIGHT + GAP : 0;
    this.hintLabel.Size = UDim2.fromOffset(short ? legend : fieldWidth, HINT_HEIGHT);
    this.hintLabel.Position = UDim2.fromOffset(short ? left : 0, short ? 0 : y + side + 4);
    this.hintLabel.TextWrapped = short;
    body.Position = UDim2.fromOffset(content.Position.X.Offset + left, content.Position.Y.Offset + top);
    body.Size = UDim2.fromOffset(width - left, math.max(1, height - top));
  }

  private buildMapFrame(content: Frame): Frame {
    const mapFrame = Ui.make(
      'Frame',
      {
        Name: 'Field',
        BackgroundColor3: GRASS_WHILE_PAINTING,
        ClipsDescendants: true,
        Active: true,
      },
      content,
    );
    Ui.round(mapFrame, 12);
    Ui.outline(mapFrame, Colors.ink, 2.5);
    return mapFrame;
  }

  // El refugio: un círculo rosa con la casita y su nombre.
  private drawRefuge() {
    const center = Config.REFUGE_CENTER;
    const circle = makeMapCircle(this.mapFrame, center.X, center.Z, Config.REFUGE_RADIUS, Colors.pink);
    circle.BackgroundTransparency = 0.2;
    Ui.make('UIStroke', { Color: Colors.rose, Thickness: 2 }, circle);
    const house = drawMapIcon('house', Colors.paper, 18, circle, 3);
    house.Position = UDim2.fromScale(0.5, 0.5);
    addCaption(COPY.refuge, house);
  }

  // Clic o toque en el mapa: pone o borra una marca ahí.
  private connectClicks(onMarkAtUv: (uv: Vector2) => void) {
    this.mapFrame.InputBegan.Connect((input) => {
      const isClick =
        input.UserInputType === Enum.UserInputType.MouseButton1 ||
        input.UserInputType === Enum.UserInputType.Touch;
      const size = this.mapFrame.AbsoluteSize;
      if (!isClick || size.X <= 0 || size.Y <= 0) {
        return;
      }
      const relative = new Vector2(input.Position.X, input.Position.Y).sub(this.mapFrame.AbsolutePosition);
      onMarkAtUv(new Vector2(relative.X / size.X, relative.Y / size.Y));
    });
  }

  // ---------- Al abrir ----------

  // La mira del mando empieza donde estás tú.
  onOpened() {
    if (!this.painted) {
      this.painted = true;
      task.spawn(paintGround, this.ground);
    }
    Ui.waitForFonts();
    const root = aliveRootOf(Players.LocalPlayer);
    if (root) {
      this.cursor.moveTo(
        new Vector2(
          math.clamp(root.Position.X / MAP_SIZE + 0.5, 0, 1),
          math.clamp(root.Position.Z / MAP_SIZE + 0.5, 0, 1),
        ),
      );
    } else {
      this.cursor.moveTo(new Vector2(0.5, 0.5));
    }
    this.updateHint();
    this.drawTeamList();
  }

  updateHint() {
    const mode = inputMode();
    if (mode === 'gamepad') {
      this.hintLabel.Text = COPY.hintPad;
    } else if (mode === 'touch') {
      this.hintLabel.Text = COPY.hintTouch;
    } else {
      this.hintLabel.Text = COPY.hint;
    }
    this.cursor.refreshVisibility();
  }

  bindGamepadControls(enabled: boolean) {
    this.cursor.setEnabled(enabled);
  }

  drawTeamList() {
    this.sidebar.drawTeam();
  }

  // ---------- Lo que cambia poco ----------

  // Rehace hoyos, destellos, lugares, bultos, marcas y la zona del noticiero.
  redrawStatic(state: MapState) {
    state.dirty = false;
    this.staticLayer.ClearAllChildren();
    this.drawDugHoles(state);
    this.drawFlashes(state);
    this.drawPlaces(state);
    this.drawThings(state);
    this.drawMarkers(state);
    this.drawNewsZone(state);
  }

  private drawDugHoles(state: MapState) {
    for (const hole of state.dugHoles) {
      const dot = drawDot(Colors.inkSoft, 6, this.staticLayer, 2);
      dot.Position = scalePositionAt(hole.X, hole.Z);
      dot.BackgroundTransparency = 0.25;
    }
  }

  // Los destellos se van borrando con el tiempo (hasta quedar al 70 % de transparencia).
  private drawFlashes(state: MapState) {
    const now = os.clock();
    for (const flash of state.flashes) {
      const color = flash.bright ? Colors.butter : Colors.lavender;
      const icon = drawMapIcon('sparkle', color, 20, this.staticLayer, 3);
      icon.Position = scalePositionAt(flash.position.X, flash.position.Z);
      Ui.tintIcon(icon, color, math.clamp((now - flash.time) / FLASH_LIFETIME, 0, 0.7));
    }
  }

  // Lugares que el servidor etiquetó con MapIcons.add(parte, clave): una letra en un círculo.
  private drawPlaces(state: MapState) {
    for (const [place, position] of state.places) {
      const key = place.GetAttribute('MapIcon');
      if (!typeIs(key, 'string') || !position) {
        continue;
      }
      const kind = MapIcons.KINDS[key];
      if (!kind) {
        continue;
      }
      const badge = drawBadge(kind.letter, kind.color, 22, this.staticLayer, 4);
      badge.Position = scalePositionAt(position.X, position.Z);
      addCaption(COPY.places[key] ?? '', badge);
    }
  }

  private drawThings(state: MapState) {
    for (const [, thing] of state.things) {
      const icon = drawMapIcon('sparkle', Colors.lavender, 22, this.staticLayer, 4);
      icon.Position = scalePositionAt(thing.position.X, thing.position.Z);
      addCaption(thing.label, icon);
    }
  }

  private drawMarkers(state: MapState) {
    for (const marker of state.markers) {
      const dot = drawMarkerDot(marker, Players.LocalPlayer.UserId, 20, this.staticLayer, 5);
      dot.Position = scalePositionAt(marker.x, marker.z);
    }
  }

  // La zona amarilla que anunció el noticiero, mientras dure.
  private drawNewsZone(state: MapState) {
    const zone = state.zone;
    if (!zone || os.clock() >= zone.untilTime) {
      return;
    }
    const circle = makeMapCircle(
      this.staticLayer,
      zone.position.X,
      zone.position.Z,
      zone.radius,
      Colors.butter,
    );
    circle.BackgroundTransparency = 0.5;
    Ui.make('UIStroke', { Color: Colors.warn, Thickness: 2, Transparency: 0.3 }, circle);
  }

  // ---------- Cada cuadro ----------

  // Mientras el mapa está abierto: puntos del equipo, tu flecha y la mira del mando.
  stepOpen(dt: number, state: MapState) {
    if (state.dirty) {
      this.redrawStatic(state);
    }
    this.updateSelfArrow();
    this.updateTeamDots();
    this.cursor.update(dt);
  }

  // Tu flecha apunta hacia donde mira la cámara.
  private updateSelfArrow() {
    const root = aliveRootOf(Players.LocalPlayer);
    const isOnMap = root !== undefined && inField(root.Position);
    this.selfArrow.Visible = isOnMap;
    if (!root || !isOnMap) {
      return;
    }
    const look = Workspace.CurrentCamera?.CFrame.LookVector ?? new Vector3(0, 0, -1);
    this.selfArrow.Position = scalePositionAt(root.Position.X, root.Position.Z);
    this.selfArrow.Rotation = math.deg(math.atan2(look.X, -look.Z));
  }

  private updateTeamDots() {
    for (const member of Players.GetPlayers()) {
      if (member === Players.LocalPlayer) {
        continue;
      }
      const dot = this.dotFor(member);
      const root = aliveRootOf(member);
      const isOnMap = root !== undefined && inField(root.Position);
      dot.Visible = isOnMap;
      if (root && isOnMap) {
        dot.Position = scalePositionAt(root.Position.X, root.Position.Z);
        dot.BackgroundColor3 = playerColor(member);
      }
    }

    // Los que se fueron del servidor
    for (const [member, dot] of this.peopleDots) {
      if (member.Parent !== Players) {
        dot.Destroy();
        this.peopleDots.delete(member);
      }
    }
  }

  private dotFor(member: Player): Frame {
    const existing = this.peopleDots.get(member);
    if (existing) {
      return existing;
    }
    const dot = drawDot(playerColor(member), 14, this.peopleLayer, 6);
    addCaption(member.DisplayName, dot);
    this.peopleDots.set(member, dot);
    return dot;
  }
}
