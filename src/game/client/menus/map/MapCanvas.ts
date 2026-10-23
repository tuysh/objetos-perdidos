// Tablero del mapa grande: el campo dibujado con sus colinas y flores en casillas A–H × 1–8,
// los hoyos cavados, los destellos vistos, los lugares del día, los bultos, las marcas de todos,
// la posición de cada jugador y la columna lateral del equipo y la leyenda.
import {
  ContextActionService,
  GuiService,
  Players,
  UserInputService,
  Workspace,
} from '@rbxts/services';
import { inputMode, isGamepadCursorOn } from 'common/client/Input';
import * as Ui from 'common/client/ui';
import { Colors, Fonts } from 'common/shared/Theme';
import * as Config from 'game/shared/Config';
import * as Ground from 'game/shared/Ground';
import * as MapIcons from 'game/shared/MapIcons';
import { SystemLines } from 'game/shared/story/SystemLines';
import {
  addCaption,
  aliveRootOf,
  cellName,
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

const SIDE_COLUMN_WIDTH = 230;
const CURSOR_SPEED = 0.55; // fracción del mapa por segundo con el stick al fondo
const COPY = SystemLines.mapUi;

interface LegendEntry {
  icon: Ui.IconKind;
  color: Color3;
  text: string;
  size: number;
}

const LEGEND_ITEMS: LegendEntry[] = [
  {
    icon: 'house',
    color: Colors.rose,
    text: COPY.keys.refuge,
    size: 16,
  },
  {
    icon: 'dot',
    color: Colors.rose,
    text: COPY.keys.marks,
    size: 16,
  },
  {
    icon: 'sparkle',
    color: Colors.butter,
    text: COPY.keys.flashes,
    size: 16,
  },
  {
    icon: 'dot',
    color: Colors.inkSoft,
    text: COPY.keys.dug,
    size: 9,
  },
  {
    icon: 'sparkle',
    color: Colors.lavender,
    text: COPY.keys.things,
    size: 16,
  },
];

// El campo pintado: el color de cada cuadro y sus colinas (más claro de cara al noroeste).
function drawGroundTiles(parent: Instance) {
  Ground.waitSeed();
  const step = MAP_SIZE / GROUND_CELLS;
  for (let i = 0; i < GROUND_CELLS; i++) {
    for (let j = 0; j < GROUND_CELLS; j++) {
      const x = -HALF_MAP + (i + 0.5) * step;
      const z = -HALF_MAP + (j + 0.5) * step;
      const height = Ground.heightAt(x, z);
      const baseColor = Ground.colorAt(new Vector3(x, height, z));
      const neighborHeight = Ground.heightAt(x - step / 2, z - step / 2);
      const shade = math.clamp(
        1 + (height - neighborHeight) * 0.035,
        0.82,
        1.15,
      );

      Ui.make(
        'Frame',
        {
          Size: new UDim2(1 / GROUND_CELLS, 1, 1 / GROUND_CELLS, 1),
          Position: UDim2.fromScale(i / GROUND_CELLS, j / GROUND_CELLS),
          BackgroundColor3: new Color3(
            math.min(1, baseColor.R * shade),
            math.min(1, baseColor.G * shade),
            math.min(1, baseColor.B * shade),
          ),
          BorderSizePixel: 0,
        },
        parent,
      );
    }
    if (i % 8 === 7) {
      task.wait(); // sin trabar el primer cuadro
    }
  }
}

function buildGridOverlay(mapFrame: Frame) {
  for (let k = 0; k < GRID_DIVISIONS; k++) {
    if (k > 0) {
      for (const isVertical of [
        true,
        false,
      ]) {
        Ui.make(
          'Frame',
          {
            Size: isVertical ? new UDim2(0, 1, 1, 0) : new UDim2(1, 0, 0, 1),
            Position: isVertical
              ? UDim2.fromScale(k / GRID_DIVISIONS, 0)
              : UDim2.fromScale(0, k / GRID_DIVISIONS),
            BackgroundColor3: Colors.paper,
            BackgroundTransparency: 0.55,
            BorderSizePixel: 0,
            Interactable: false,
            ZIndex: 2,
          },
          mapFrame,
        );
      }
    }
    Ui.label(
      {
        Text: string.char(65 + k),
        Size: new UDim2(1 / GRID_DIVISIONS, 0, 0, 16),
        Position: new UDim2(k / GRID_DIVISIONS, 0, 0, 3),
        TextTransparency: 0.35,
        FontFace: Fonts.bodyBold,
        Interactable: false,
        ZIndex: 2,
      },
      mapFrame,
    );
    Ui.label(
      {
        Text: tostring(k + 1),
        Size: new UDim2(0, 16, 1 / GRID_DIVISIONS, 0),
        Position: new UDim2(0, 4, k / GRID_DIVISIONS, 0),
        TextTransparency: 0.35,
        FontFace: Fonts.bodyBold,
        Interactable: false,
        ZIndex: 2,
      },
      mapFrame,
    );
  }
}

export class MapCanvas {
  readonly panelFrame: Frame;
  readonly mapFrame: Frame;

  private readonly staticLayer: Frame;
  private readonly peopleLayer: Frame;
  private readonly selfArrow: Frame;
  private readonly cursorFrame: Frame;
  private readonly hintLabel: TextLabel;
  private readonly teamList: Frame;
  private readonly peopleDots = new Map<Player, Frame>();

  private leftStick = Vector2.zero;
  private rightStick = Vector2.zero;
  private cursorUv = new Vector2(0.5, 0.5);

  constructor(
    gui: ScreenGui,
    private readonly localPlayer: Player,
    private readonly onMarkAtUv: (uv: Vector2) => void,
  ) {
    const { frame, body } = Ui.panel(gui, COPY.title, new Vector2(940, 660), {
      selectFirst: false,
    });
    this.panelFrame = frame;
    body.Visible = false;

    const contentArea = Ui.make(
      'Frame',
      {
        Size: new UDim2(1, -22, 1, -64),
        Position: UDim2.fromOffset(11, 56),
        BackgroundTransparency: 1,
      },
      this.panelFrame,
    );

    this.mapFrame = Ui.make(
      'Frame',
      {
        Size: new UDim2(1, -SIDE_COLUMN_WIDTH - 14, 1, -28),
        BackgroundColor3: Color3.fromRGB(176, 226, 168), // mientras se pinta el campo
        ClipsDescendants: true,
        Active: true,
      },
      contentArea,
    );
    Ui.make(
      'UIAspectRatioConstraint',
      {
        AspectRatio: 1,
      },
      this.mapFrame,
    );
    Ui.round(this.mapFrame, 12);
    Ui.outline(this.mapFrame, Colors.ink, 2.5);

    const groundLayer = Ui.make(
      'Frame',
      {
        Size: UDim2.fromScale(1, 1),
        BackgroundTransparency: 1,
        Interactable: false,
      },
      this.mapFrame,
    );
    task.spawn(drawGroundTiles, groundLayer);

    buildGridOverlay(this.mapFrame);

    const refugeCircle = Ui.make(
      'Frame',
      {
        Size: UDim2.fromScale(
          (Config.REFUGE_RADIUS * 2) / MAP_SIZE,
          (Config.REFUGE_RADIUS * 2) / MAP_SIZE,
        ),
        AnchorPoint: new Vector2(0.5, 0.5),
        Position: scalePositionAt(
          Config.REFUGE_CENTER.X,
          Config.REFUGE_CENTER.Z,
        ),
        BackgroundColor3: Colors.pink,
        BackgroundTransparency: 0.2,
        Interactable: false,
        ZIndex: 2,
      },
      this.mapFrame,
    );
    Ui.round(refugeCircle, 0, 0.5);
    Ui.make(
      'UIStroke',
      {
        Color: Colors.rose,
        Thickness: 2,
      },
      refugeCircle,
    );
    const houseIcon = drawMapIcon('house', Colors.paper, 18, refugeCircle, 3);
    houseIcon.Position = UDim2.fromScale(0.5, 0.5);
    addCaption(COPY.refuge, houseIcon);

    this.staticLayer = Ui.make(
      'Frame',
      {
        Size: UDim2.fromScale(1, 1),
        BackgroundTransparency: 1,
        Interactable: false,
        ZIndex: 3,
      },
      this.mapFrame,
    );

    this.peopleLayer = Ui.make(
      'Frame',
      {
        Size: UDim2.fromScale(1, 1),
        BackgroundTransparency: 1,
        Interactable: false,
        ZIndex: 6,
      },
      this.mapFrame,
    );
    this.selfArrow = drawMapIcon('arrow', Colors.sky, 20, this.peopleLayer, 7);

    this.mapFrame.InputBegan.Connect((input) => {
      if (
        input.UserInputType !== Enum.UserInputType.MouseButton1 &&
        input.UserInputType !== Enum.UserInputType.Touch
      ) {
        return;
      }
      const relative = new Vector2(input.Position.X, input.Position.Y).sub(
        this.mapFrame.AbsolutePosition,
      );
      const size = this.mapFrame.AbsoluteSize;
      if (size.X > 0 && size.Y > 0) {
        this.onMarkAtUv(new Vector2(relative.X / size.X, relative.Y / size.Y));
      }
    });

    // Cursor del mando: una mira de tinta
    this.cursorFrame = Ui.make(
      'Frame',
      {
        Size: UDim2.fromOffset(26, 26),
        AnchorPoint: new Vector2(0.5, 0.5),
        BackgroundTransparency: 1,
        Interactable: false,
        ZIndex: 8,
        Visible: false,
      },
      this.mapFrame,
    );
    for (const barSize of [
      UDim2.fromOffset(26, 3),
      UDim2.fromOffset(3, 26),
    ]) {
      Ui.make(
        'Frame',
        {
          Size: barSize,
          AnchorPoint: new Vector2(0.5, 0.5),
          Position: UDim2.fromScale(0.5, 0.5),
          BackgroundColor3: Colors.ink,
          BorderSizePixel: 0,
          ZIndex: 8,
        },
        this.cursorFrame,
      );
    }
    const cursorRing = Ui.make(
      'Frame',
      {
        Size: UDim2.fromOffset(14, 14),
        AnchorPoint: new Vector2(0.5, 0.5),
        Position: UDim2.fromScale(0.5, 0.5),
        BackgroundTransparency: 1,
        ZIndex: 8,
      },
      this.cursorFrame,
    );
    Ui.round(cursorRing, 0, 0.5);
    Ui.make(
      'UIStroke',
      {
        Color: Colors.rose,
        Thickness: 2.5,
      },
      cursorRing,
    );

    this.hintLabel = Ui.label(
      {
        Size: new UDim2(1, -SIDE_COLUMN_WIDTH - 14, 0, 20),
        Position: new UDim2(0, 0, 1, -20),
        TextXAlignment: Enum.TextXAlignment.Left,
        TextColor3: Colors.inkSoft,
        FontFace: Fonts.bodyBold,
      },
      contentArea,
    );

    // Columna lateral: el equipo y qué es qué
    const sideColumn = Ui.make(
      'Frame',
      {
        Size: new UDim2(0, SIDE_COLUMN_WIDTH, 1, 0),
        Position: UDim2.fromScale(1, 0),
        AnchorPoint: new Vector2(1, 0),
        BackgroundTransparency: 1,
      },
      contentArea,
    );
    Ui.listLayout(sideColumn, 6);

    Ui.label(
      {
        Text: COPY.team,
        Size: new UDim2(1, 0, 0, 26),
        LayoutOrder: 1,
        TextXAlignment: Enum.TextXAlignment.Left,
        FontFace: Fonts.title,
        TextColor3: Colors.rose,
      },
      sideColumn,
    );

    this.teamList = Ui.make(
      'Frame',
      {
        Size: new UDim2(1, 0, 0, 0),
        AutomaticSize: Enum.AutomaticSize.Y,
        LayoutOrder: 2,
        BackgroundTransparency: 1,
      },
      sideColumn,
    );
    Ui.listLayout(this.teamList, 2);

    Ui.label(
      {
        Text: COPY.legend,
        Size: new UDim2(1, 0, 0, 26),
        LayoutOrder: 3,
        TextXAlignment: Enum.TextXAlignment.Left,
        FontFace: Fonts.title,
        TextColor3: Colors.rose,
      },
      sideColumn,
    );

    LEGEND_ITEMS.forEach((entry, index) => {
      const row = Ui.make(
        'Frame',
        {
          Size: new UDim2(1, 0, 0, 20),
          LayoutOrder: 4 + index,
          BackgroundTransparency: 1,
        },
        sideColumn,
      );
      const legendIcon = drawMapIcon(entry.icon, entry.color, entry.size, row);
      legendIcon.Position = new UDim2(0, 10, 0.5, 0);
      Ui.label(
        {
          Text: entry.text,
          Size: new UDim2(1, -26, 1, 0),
          Position: UDim2.fromOffset(24, 0),
          TextXAlignment: Enum.TextXAlignment.Left,
          TextColor3: Colors.inkSoft,
        },
        row,
      );
    });
  }

  onOpened() {
    Ui.waitForFonts();
    const root = aliveRootOf(this.localPlayer);
    if (root) {
      this.cursorUv = new Vector2(
        math.clamp(root.Position.X / MAP_SIZE + 0.5, 0, 1),
        math.clamp(root.Position.Z / MAP_SIZE + 0.5, 0, 1),
      );
    } else {
      this.cursorUv = new Vector2(0.5, 0.5);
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
    this.cursorFrame.Visible = mode === 'gamepad' && !isGamepadCursorOn();
  }

  // Con el mapa abierto y mando: el stick mueve la mira del mapa y A pone/borra marca.
  // Si el jugador encendió el cursor virtual de Roblox (botón de Vista), A marca donde apunta.
  bindGamepadControls(enabled: boolean) {
    if (!enabled) {
      ContextActionService.UnbindAction('MapCursor');
      this.leftStick = Vector2.zero;
      this.rightStick = Vector2.zero;
      return;
    }

    ContextActionService.BindActionAtPriority(
      'MapCursor',
      (_action, state, input) => {
        if (isGamepadCursorOn()) {
          this.leftStick = Vector2.zero;
          this.rightStick = Vector2.zero;
          if (
            input.KeyCode === Enum.KeyCode.ButtonA &&
            state === Enum.UserInputState.Begin
          ) {
            const [guiInset] = GuiService.GetGuiInset();
            const cursorPos = UserInputService.GetMouseLocation().sub(guiInset);
            const mapSize = this.mapFrame.AbsoluteSize;
            if (mapSize.X > 0 && mapSize.Y > 0) {
              const relative = cursorPos.sub(this.mapFrame.AbsolutePosition);
              const uv = new Vector2(
                relative.X / mapSize.X,
                relative.Y / mapSize.Y,
              );
              if (uv.X >= 0 && uv.X <= 1 && uv.Y >= 0 && uv.Y <= 1) {
                this.onMarkAtUv(uv);
                return Enum.ContextActionResult.Sink;
              }
            }
          }
          return Enum.ContextActionResult.Pass;
        }

        if (input.KeyCode === Enum.KeyCode.Thumbstick1) {
          const pos = input.Position;
          this.leftStick =
            state === Enum.UserInputState.End ||
            state === Enum.UserInputState.Cancel
              ? Vector2.zero
              : new Vector2(pos.X, -pos.Y);
        } else if (input.KeyCode === Enum.KeyCode.Thumbstick2) {
          const pos = input.Position;
          this.rightStick =
            state === Enum.UserInputState.End ||
            state === Enum.UserInputState.Cancel
              ? Vector2.zero
              : new Vector2(pos.X, -pos.Y);
        } else if (
          input.KeyCode === Enum.KeyCode.ButtonA &&
          state === Enum.UserInputState.Begin
        ) {
          this.onMarkAtUv(this.cursorUv);
        }
        return Enum.ContextActionResult.Sink;
      },
      false,
      3000,
      Enum.KeyCode.Thumbstick1,
      Enum.KeyCode.Thumbstick2,
      Enum.KeyCode.ButtonA,
    );
  }

  // Rehace lo que cambia poco: hoyos, destellos, lugares, bultos, marcas y la zona del noticiero.
  redrawStatic(state: MapState) {
    state.dirty = false;
    this.staticLayer.ClearAllChildren();

    for (const holePos of state.dugHoles) {
      const dot = drawDot(Colors.inkSoft, 6, this.staticLayer, 2);
      dot.Position = scalePositionAt(holePos.X, holePos.Z);
      dot.BackgroundTransparency = 0.25;
    }

    const now = os.clock();
    for (const flash of state.flashes) {
      const color = flash.bright ? Colors.butter : Colors.lavender;
      const flashIcon = drawMapIcon('sparkle', color, 20, this.staticLayer, 3);
      flashIcon.Position = scalePositionAt(flash.position.X, flash.position.Z);
      Ui.tintIcon(
        flashIcon,
        color,
        math.clamp((now - flash.time) / FLASH_LIFETIME, 0, 0.7),
      );
    }

    for (const [place, pos] of state.places) {
      const rawKey = place.GetAttribute('MapIcon');
      const key = typeIs(rawKey, 'string') ? rawKey : undefined;
      const kind = key !== undefined ? MapIcons.KINDS[key] : undefined;
      if (kind && pos && key !== undefined) {
        const badge = drawBadge(
          kind.letter,
          kind.color,
          22,
          this.staticLayer,
          4,
        );
        badge.Position = scalePositionAt(pos.X, pos.Z);
        addCaption(COPY.places[key] ?? '', badge);
      }
    }

    for (const [, thing] of state.things) {
      const thingIcon = drawMapIcon(
        'sparkle',
        Colors.lavender,
        22,
        this.staticLayer,
        4,
      );
      thingIcon.Position = scalePositionAt(thing.position.X, thing.position.Z);
      addCaption(thing.label, thingIcon);
    }

    for (const marker of state.markers) {
      const dot = drawMarkerDot(
        marker,
        this.localPlayer.UserId,
        20,
        this.staticLayer,
        5,
      );
      dot.Position = scalePositionAt(marker.x, marker.z);
    }

    const zone = state.zone;
    if (zone && now < zone.untilTime) {
      const zoneCircle = Ui.make(
        'Frame',
        {
          Size: UDim2.fromScale(
            (zone.radius * 2) / MAP_SIZE,
            (zone.radius * 2) / MAP_SIZE,
          ),
          Position: scalePositionAt(zone.position.X, zone.position.Z),
          AnchorPoint: new Vector2(0.5, 0.5),
          BackgroundColor3: Colors.butter,
          BackgroundTransparency: 0.5,
          ZIndex: 2,
        },
        this.staticLayer,
      );
      Ui.round(zoneCircle, 0, 0.5);
      Ui.make(
        'UIStroke',
        {
          Color: Colors.warn,
          Thickness: 2,
          Transparency: 0.3,
        },
        zoneCircle,
      );
    }
  }

  // La columna del equipo: casilla y distancia de cada quien.
  drawTeamList() {
    Ui.clearList(this.teamList);
    const selfRoot = aliveRootOf(this.localPlayer);
    const allPlayers = Players.GetPlayers();

    allPlayers.forEach((member, index) => {
      const root = aliveRootOf(member);
      let statusText: string;
      if (!root) {
        statusText = COPY.down;
      } else if (!inField(root.Position)) {
        statusText = COPY.away;
      } else if (member === this.localPlayer || !selfRoot) {
        statusText = COPY.here(cellName(root.Position));
      } else {
        const flatDelta = root.Position.sub(selfRoot.Position).mul(
          new Vector3(1, 0, 1),
        );
        statusText = COPY.where(
          cellName(root.Position),
          math.floor(flatDelta.Magnitude),
        );
      }

      const row = Ui.make(
        'Frame',
        {
          Size: new UDim2(1, 0, 0, 40),
          LayoutOrder: member === this.localPlayer ? 0 : index + 1,
          BackgroundTransparency: 1,
        },
        this.teamList,
      );
      const dot = drawDot(playerColor(member), 16, row);
      dot.Position = new UDim2(0, 10, 0.5, 0);

      Ui.label(
        {
          Text: member === this.localPlayer ? COPY.you : member.DisplayName,
          Size: new UDim2(1, -26, 0, 20),
          Position: UDim2.fromOffset(24, 2),
          TextXAlignment: Enum.TextXAlignment.Left,
          FontFace: Fonts.bodyBold,
        },
        row,
      );
      Ui.label(
        {
          Text: statusText,
          Size: new UDim2(1, -26, 0, 16),
          Position: UDim2.fromOffset(24, 22),
          TextXAlignment: Enum.TextXAlignment.Left,
          TextColor3: root ? Colors.inkSoft : Colors.rose,
        },
        row,
      );
    });

    if (allPlayers.size() === 1) {
      Ui.label(
        {
          Text: COPY.alone,
          Size: new UDim2(1, 0, 0, 34),
          LayoutOrder: 99,
          TextWrapped: true,
          TextColor3: Colors.inkSoft,
          FontFace: Fonts.hand,
        },
        this.teamList,
      );
    }
  }

  // Cada fotograma mientras el mapa está abierto: puntos del equipo y mira del mando.
  stepOpen(dt: number, state: MapState) {
    if (state.dirty) {
      this.redrawStatic(state);
    }

    const cameraLook =
      Workspace.CurrentCamera?.CFrame.LookVector ?? new Vector3(0, 0, -1);
    for (const member of Players.GetPlayers()) {
      const root = aliveRootOf(member);
      const isVisibleOnMap = root !== undefined && inField(root.Position);
      if (member === this.localPlayer) {
        this.selfArrow.Visible = isVisibleOnMap;
        if (root && isVisibleOnMap) {
          this.selfArrow.Position = scalePositionAt(
            root.Position.X,
            root.Position.Z,
          );
          this.selfArrow.Rotation = math.deg(
            math.atan2(cameraLook.X, -cameraLook.Z),
          );
        }
        continue;
      }

      let dot = this.peopleDots.get(member);
      if (!dot) {
        dot = drawDot(playerColor(member), 14, this.peopleLayer, 6);
        addCaption(member.DisplayName, dot);
        this.peopleDots.set(member, dot);
      }
      dot.Visible = isVisibleOnMap;
      if (root && isVisibleOnMap) {
        dot.Position = scalePositionAt(root.Position.X, root.Position.Z);
        dot.BackgroundColor3 = playerColor(member);
      }
    }

    const departed: Player[] = [];
    for (const [member, dot] of this.peopleDots) {
      if (member.Parent !== Players) {
        dot.Destroy();
        departed.push(member);
      }
    }
    for (const member of departed) {
      this.peopleDots.delete(member);
    }

    this.cursorFrame.Visible =
      inputMode() === 'gamepad' && !isGamepadCursorOn();
    const stickMove =
      this.leftStick.Magnitude >= this.rightStick.Magnitude
        ? this.leftStick
        : this.rightStick;
    if (stickMove.Magnitude > 0.15) {
      const nextUv = this.cursorUv.add(stickMove.mul(CURSOR_SPEED * dt));
      this.cursorUv = new Vector2(
        math.clamp(nextUv.X, 0, 1),
        math.clamp(nextUv.Y, 0, 1),
      );
    }
    this.cursorFrame.Position = UDim2.fromScale(
      this.cursorUv.X,
      this.cursorUv.Y,
    );
  }
}
