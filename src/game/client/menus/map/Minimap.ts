// Minimapa circular siempre a la vista, arriba a la derecha. Gira con la cámara (arriba = hacia
// donde miras): tú al centro; el refugio, tu equipo, tus marcas y los bultos se quedan en el borde
// cuando están lejos. Con la Estática, la Noche Ciega o fuera del campo, no hay señal.
import { Players, Workspace } from '@rbxts/services';
import { isTenFoot } from 'common/client/Input';
import * as Ui from 'common/client/ui';
import { Colors, Fonts } from 'common/shared/Theme';
import * as Config from 'game/shared/Config';
import * as MapIcons from 'game/shared/MapIcons';
import { SystemLines } from 'game/shared/story/SystemLines';
import {
  aliveRootOf,
  drawBadge,
  drawDot,
  drawMapIcon,
  drawMarkerDot,
  hasNoSignal,
  inField,
  type MapState,
  playerColor,
} from './MapHelpers';

const MINI_DIAMETER = 150;
const MINI_RANGE = 120; // studs del centro al borde del minimapa
const COPY = SystemLines.mapUi;

// Proyecta `worldPos` en el minimapa (arriba = hacia donde mira la cámara).
// Si `clampToEdge` es true y queda lejos, se pega al borde; si es false, devuelve undefined.
function projectToMinimap(
  worldPos: Vector3,
  selfPos: Vector3,
  cameraRight: Vector3,
  cameraLook: Vector3,
  clampToEdge: boolean,
): UDim2 | undefined {
  const delta = new Vector3(worldPos.X - selfPos.X, 0, worldPos.Z - selfPos.Z);
  const radius = MINI_DIAMETER / 2;
  let offset = new Vector2(delta.Dot(cameraRight), -delta.Dot(cameraLook)).mul(
    radius / MINI_RANGE,
  );
  const maxRadius = radius - 11;
  if (offset.Magnitude > maxRadius) {
    if (!clampToEdge) {
      return undefined;
    }
    offset = offset.Unit.mul(maxRadius);
  }
  return new UDim2(0.5, offset.X, 0.5, offset.Y);
}

export class Minimap {
  readonly frame: Frame;
  private readonly iconsLayer: Frame;
  private readonly staticLayer: Frame;
  private readonly iconPool = new Map<string, GuiObject>();
  private readonly usedKeys = new Set<string>();
  private readonly placeKeys = new Map<Instance, string>();
  private nextPlaceId = 0;

  constructor(gui: ScreenGui, onOpenMap: () => void) {
    this.frame = Ui.make(
      'Frame',
      {
        Name: 'Minimap',
        Size: UDim2.fromOffset(MINI_DIAMETER, MINI_DIAMETER),
        Position: isTenFoot()
          ? new UDim2(1, -24, 0, 160)
          : new UDim2(1, -14, 0, 136),
        AnchorPoint: new Vector2(1, 0),
        BackgroundColor3: Colors.paper,
        BackgroundTransparency: 0.12,
      },
      gui,
    );
    Ui.round(this.frame, 0, 0.5);
    Ui.outline(this.frame, Colors.ink, 2.5);

    const innerRing = Ui.make(
      'Frame',
      {
        Size: UDim2.fromScale(0.5, 0.5),
        Position: UDim2.fromScale(0.5, 0.5),
        AnchorPoint: new Vector2(0.5, 0.5),
        BackgroundTransparency: 1,
        Interactable: false,
      },
      this.frame,
    );
    Ui.round(innerRing, 0, 0.5);
    Ui.make(
      'UIStroke',
      {
        Color: Colors.inkSoft,
        Thickness: 1,
        Transparency: 0.6,
      },
      innerRing,
    );
    Ui.fitToScreen(this.frame);

    this.iconsLayer = Ui.make(
      'Frame',
      {
        Size: UDim2.fromScale(1, 1),
        BackgroundTransparency: 1,
        Interactable: false,
      },
      this.frame,
    );

    const selfArrow = drawMapIcon('arrow', Colors.sky, 16, this.frame, 6);
    selfArrow.Position = UDim2.fromScale(0.5, 0.5);

    // Sin señal: rayas de estática que saltan
    this.staticLayer = Ui.make(
      'Frame',
      {
        Size: UDim2.fromScale(1, 1),
        BackgroundTransparency: 1,
        Visible: false,
        Interactable: false,
        ZIndex: 7,
      },
      this.frame,
    );
    for (let i = 0; i < 7; i++) {
      Ui.make(
        'Frame',
        {
          Size: new UDim2(0.8, 0, 0, 3),
          AnchorPoint: new Vector2(0.5, 0.5),
          BackgroundColor3: Colors.inkSoft,
          BackgroundTransparency: 0.4,
          BorderSizePixel: 0,
          ZIndex: 7,
        },
        this.staticLayer,
      );
    }
    Ui.label(
      {
        Name: 'Text',
        Text: COPY.static,
        Size: new UDim2(0.8, 0, 0, 20),
        Position: UDim2.fromScale(0.5, 0.72),
        AnchorPoint: new Vector2(0.5, 0.5),
        FontFace: Fonts.typewriter,
        TextColor3: Colors.inkSoft,
        ZIndex: 8,
      },
      this.staticLayer,
    );

    // Tocarlo (o elegirlo con mando) abre el mapa
    const openButton = Ui.make(
      'TextButton',
      {
        Size: UDim2.fromScale(1, 1),
        BackgroundTransparency: 1,
        Text: '',
        AutoButtonColor: false,
        Selectable: true,
        SelectionImageObject: Ui.SELECTION_FRAME,
        ZIndex: 9,
      },
      this.frame,
    );
    openButton.Activated.Connect(onOpenMap);

    Ui.glyph(
      Enum.KeyCode.M,
      Enum.KeyCode.DPadDown,
      {
        Size: UDim2.fromOffset(0, 24),
        Position: new UDim2(0, 2, 1, -2),
        AnchorPoint: new Vector2(0, 1),
        ZIndex: 9,
      },
      this.frame,
    );
  }

  clearMarkerIcons() {
    const keysToRemove: string[] = [];
    for (const [key, icon] of this.iconPool) {
      if (key.sub(1, 4) === 'mark') {
        icon.Destroy();
        keysToRemove.push(key);
      }
    }
    for (const key of keysToRemove) {
      this.iconPool.delete(key);
    }
  }

  forgetPlace(place: Instance) {
    this.placeKeys.delete(place);
  }

  private getOrMakeIcon(key: string, create: () => GuiObject): GuiObject {
    let icon = this.iconPool.get(key);
    if (!icon) {
      icon = create();
      this.iconPool.set(key, icon);
    }
    this.usedKeys.add(key);
    icon.Visible = true;
    return icon;
  }

  step(state: MapState, localPlayer: Player) {
    const cameraCFrame = Workspace.CurrentCamera?.CFrame;
    if (!cameraCFrame) {
      return;
    }

    const rawLook = new Vector3(
      cameraCFrame.LookVector.X,
      0,
      cameraCFrame.LookVector.Z,
    );
    const look =
      rawLook.Magnitude > 0.01 ? rawLook.Unit : new Vector3(0, 0, -1);
    const right = new Vector3(-look.Z, 0, look.X);
    const root = aliveRootOf(localPlayer);
    const selfPos = root ? root.Position : cameraCFrame.Position;

    const blind = hasNoSignal(localPlayer);
    this.staticLayer.Visible = blind;
    this.iconsLayer.Visible = !blind;
    if (blind) {
      for (const bar of this.staticLayer.GetChildren()) {
        if (bar.IsA('Frame')) {
          bar.Position = UDim2.fromScale(0.5, math.random());
        }
      }
      return;
    }

    const putIcon = (
      key: string,
      worldPos: Vector3,
      clampToEdge: boolean,
      create: () => GuiObject,
    ) => {
      const pos = projectToMinimap(worldPos, selfPos, right, look, clampToEdge);
      if (pos) {
        this.getOrMakeIcon(key, create).Position = pos;
      }
    };

    putIcon('N', selfPos.add(new Vector3(0, 0, -10000)), true, () => {
      return drawBadge('N', Colors.ink, 15, this.iconsLayer, 5);
    });
    putIcon('refuge', Config.REFUGE_CENTER, true, () => {
      return drawMapIcon('house', Colors.rose, 16, this.iconsLayer, 4);
    });

    state.dugHoles.forEach((holePos, index) => {
      putIcon(`dug${index}`, holePos, false, () => {
        const dot = drawDot(Colors.inkSoft, 5, this.iconsLayer, 2);
        dot.BackgroundTransparency = 0.25;
        return dot;
      });
    });

    for (const flash of state.flashes) {
      putIcon(`flash${flash.time}`, flash.position, false, () => {
        return drawMapIcon('sparkle', Colors.butter, 13, this.iconsLayer, 3);
      });
    }

    for (const [place, pos] of state.places) {
      const kind = MapIcons.kindOf(place);
      if (kind && pos) {
        let placeKey = this.placeKeys.get(place);
        if (placeKey === undefined) {
          this.nextPlaceId += 1;
          placeKey = `place${this.nextPlaceId}`;
          this.placeKeys.set(place, placeKey);
        }
        putIcon(placeKey, pos, false, () => {
          return drawBadge(kind.letter, kind.color, 14, this.iconsLayer, 3);
        });
      }
    }

    for (const [key, thing] of state.things) {
      putIcon(`thing${key}`, thing.position, true, () => {
        return drawMapIcon('sparkle', Colors.lavender, 14, this.iconsLayer, 4);
      });
    }

    for (const marker of state.markers) {
      const isOwnMarker = marker.ownerId === localPlayer.UserId;
      putIcon(
        `mark${marker.ownerId}_${marker.index}`,
        new Vector3(marker.x, 0, marker.z),
        isOwnMarker,
        () => {
          return drawMarkerDot(
            marker,
            localPlayer.UserId,
            12,
            this.iconsLayer,
            4,
          );
        },
      );
    }

    for (const other of Players.GetPlayers()) {
      if (other === localPlayer) {
        continue;
      }
      const otherRoot = aliveRootOf(other);
      if (otherRoot && inField(otherRoot.Position)) {
        putIcon(`p${other.UserId}`, otherRoot.Position, true, () => {
          return drawDot(playerColor(other), 10, this.iconsLayer, 5);
        });
      }
    }

    const unusedKeys: string[] = [];
    for (const [key, icon] of this.iconPool) {
      if (!this.usedKeys.has(key)) {
        icon.Destroy();
        unusedKeys.push(key);
      }
    }
    for (const key of unusedKeys) {
      this.iconPool.delete(key);
    }
    this.usedKeys.clear();
  }
}
