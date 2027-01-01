// Minimapa circular siempre a la vista, arriba a la derecha. Gira con la cámara (arriba = hacia
// donde miras): tú al centro; el refugio, tu equipo, tus marcas y los bultos se quedan en el borde
// cuando están lejos. Con la Estática, la Noche Ciega o fuera del campo, no hay señal.
//
// Los iconos se reutilizan: cada uno tiene una clave ("refuge", "dug3", "p12345"...). En cada
// cuadro se colocan los que siguen existiendo y al final se borran los que no se usaron.
import { Players, Workspace } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import { Colors, Fonts } from 'common/shared/Theme';
import { hudLayout } from 'game/client/hud/SurvivalLayout';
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

const DIAMETER = 150;
const RANGE = 120; // studs del centro al borde del minimapa
const EDGE_MARGIN = 11;
const STATIC_BAR_COUNT = 7;
const COPY = SystemLines.mapUi;

// Hacia dónde mira la cámara (en el suelo) y desde dónde se dibuja el minimapa.
interface MinimapView {
  center: Vector3;
  look: Vector3;
  right: Vector3;
}

function currentView(camera: Camera): MinimapView {
  const flatLook = new Vector3(camera.CFrame.LookVector.X, 0, camera.CFrame.LookVector.Z);
  const look = flatLook.Magnitude > 0.01 ? flatLook.Unit : new Vector3(0, 0, -1);
  const root = aliveRootOf(Players.LocalPlayer);
  return {
    center: root ? root.Position : camera.CFrame.Position,
    look,
    right: new Vector3(-look.Z, 0, look.X),
  };
}

// Dónde cae `worldPosition` en el minimapa. Si queda fuera del círculo: con `pinToEdge` se pega al
// borde; sin él, devuelve undefined (no se dibuja).
function project(view: MinimapView, worldPosition: Vector3, pinToEdge: boolean): UDim2 | undefined {
  const offset3d = new Vector3(worldPosition.X - view.center.X, 0, worldPosition.Z - view.center.Z);
  const radius = DIAMETER / 2;
  let offset = new Vector2(offset3d.Dot(view.right), -offset3d.Dot(view.look)).mul(radius / RANGE);
  const maxRadius = radius - EDGE_MARGIN;
  if (offset.Magnitude > maxRadius) {
    if (!pinToEdge) {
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
  private readonly icons = new Map<string, GuiObject>();
  private readonly iconsUsedThisFrame = new Set<string>();
  private readonly placeKeys = new Map<Instance, string>();
  private nextPlaceId = 0;

  constructor(gui: ScreenGui, onOpenMap: () => void) {
    this.frame = this.buildCircle(gui);
    this.iconsLayer = Ui.make(
      'Frame',
      { Size: UDim2.fromScale(1, 1), BackgroundTransparency: 1, Interactable: false },
      this.frame,
    );
    const selfArrow = drawMapIcon('arrow', Colors.sky, 16, this.frame, 6);
    selfArrow.Position = UDim2.fromScale(0.5, 0.5);
    this.staticLayer = this.buildNoSignal();
    this.buildOpenButton(onOpenMap);
  }

  // ---------- Construcción ----------

  // El círculo de papel con un anillo interior tenue (la mitad del alcance).
  private buildCircle(gui: ScreenGui): Frame {
    const circle = Ui.make(
      'Frame',
      {
        Name: 'Minimap',
        Size: UDim2.fromOffset(DIAMETER, DIAMETER),
        AnchorPoint: new Vector2(1, 0),
        BackgroundColor3: Colors.paper,
        BackgroundTransparency: 0.12,
      },
      gui,
    );
    Ui.round(circle, 0, 0.5);
    Ui.outline(circle, Colors.ink, 2.5);

    const innerRing = Ui.make(
      'Frame',
      {
        Size: UDim2.fromScale(0.5, 0.5),
        Position: UDim2.fromScale(0.5, 0.5),
        AnchorPoint: new Vector2(0.5, 0.5),
        BackgroundTransparency: 1,
        Interactable: false,
      },
      circle,
    );
    Ui.round(innerRing, 0, 0.5);
    Ui.make('UIStroke', { Color: Colors.inkSoft, Thickness: 1, Transparency: 0.6 }, innerRing);
    const zoom = Ui.make('UIScale', { Name: 'Fit' }, circle);
    Ui.watchArea(gui, (area) => {
      const { map } = hudLayout(area);
      zoom.Scale = map.diameter / DIAMETER;
      circle.Position = new UDim2(1, -map.right, 0, map.top);
    });
    return circle;
  }

  // Sin señal: rayas de estática que saltan y el aviso.
  private buildNoSignal(): Frame {
    const layer = Ui.make(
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
    for (let i = 0; i < STATIC_BAR_COUNT; i++) {
      Ui.make(
        'Frame',
        {
          Size: new UDim2(0.8, 0, 0, 3),
          Position: UDim2.fromScale(0.5, (i + 1) / (STATIC_BAR_COUNT + 1)),
          AnchorPoint: new Vector2(0.5, 0.5),
          BackgroundColor3: Colors.inkSoft,
          BackgroundTransparency: 0.4,
          BorderSizePixel: 0,
          ZIndex: 7,
        },
        layer,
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
      layer,
    );
    return layer;
  }

  // Tocarlo (o elegirlo con mando) abre el mapa grande; M / ↓ también.
  private buildOpenButton(onOpenMap: () => void) {
    const button = Ui.make(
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
    button.Activated.Connect(onOpenMap);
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

  // ---------- Para MapUi ----------

  // Las marcas cambiaron: se rehacen todas (sus colores dependen de quién las puso).
  clearMarkerIcons() {
    for (const [key, icon] of this.icons) {
      if (key.sub(1, 4) === 'mark') {
        icon.Destroy();
        this.icons.delete(key);
      }
    }
  }

  forgetPlace(place: Instance) {
    this.placeKeys.delete(place);
  }

  // ---------- Cada cuadro ----------

  step(state: MapState, localPlayer: Player) {
    const camera = Workspace.CurrentCamera;
    if (!camera) {
      return;
    }

    const noSignal = hasNoSignal(localPlayer);
    this.staticLayer.Visible = noSignal;
    this.iconsLayer.Visible = !noSignal;
    if (noSignal) {
      if (!Ui.reducedMotion()) this.jumpStaticBars();
      return;
    }

    const view = currentView(camera);
    this.placeFixedIcons(view);
    this.placeDugHoles(view, state);
    this.placeFlashes(view, state);
    this.placeTaggedPlaces(view, state);
    this.placeThings(view, state);
    this.placeMarkers(view, state);
    this.placeTeammates(view);
    this.removeUnusedIcons();
  }

  private jumpStaticBars() {
    for (const bar of this.staticLayer.GetChildren()) {
      if (bar.IsA('Frame')) {
        bar.Position = UDim2.fromScale(0.5, math.random());
      }
    }
  }

  // Pone el icono `key` (creándolo con `create` la primera vez) donde cae `worldPosition`.
  private placeIcon(
    view: MinimapView,
    key: string,
    worldPosition: Vector3,
    pinToEdge: boolean,
    create: () => GuiObject,
  ) {
    const position = project(view, worldPosition, pinToEdge);
    if (!position) {
      return;
    }
    let icon = this.icons.get(key);
    if (!icon) {
      icon = create();
      this.icons.set(key, icon);
    }
    icon.Visible = true;
    icon.Position = position;
    this.iconsUsedThisFrame.add(key);
  }

  // El norte (siempre en el borde) y el refugio.
  private placeFixedIcons(view: MinimapView) {
    const farNorth = view.center.add(new Vector3(0, 0, -10000));
    this.placeIcon(view, 'N', farNorth, true, () => drawBadge('N', Colors.ink, 15, this.iconsLayer, 5));
    this.placeIcon(view, 'refuge', Config.REFUGE_CENTER, true, () =>
      drawMapIcon('house', Colors.rose, 16, this.iconsLayer, 4),
    );
  }

  private placeDugHoles(view: MinimapView, state: MapState) {
    state.dugHoles.forEach((hole, index) => {
      this.placeIcon(view, `dug${index}`, hole, false, () => {
        const dot = drawDot(Colors.inkSoft, 5, this.iconsLayer, 2);
        dot.BackgroundTransparency = 0.25;
        return dot;
      });
    });
  }

  private placeFlashes(view: MinimapView, state: MapState) {
    for (const flash of state.flashes) {
      this.placeIcon(view, `flash${flash.time}`, flash.position, false, () =>
        drawMapIcon('sparkle', Colors.butter, 13, this.iconsLayer, 3),
      );
    }
  }

  private placeTaggedPlaces(view: MinimapView, state: MapState) {
    for (const [place, position] of state.places) {
      const kind = MapIcons.kindOf(place);
      if (!kind || !position) {
        continue;
      }
      this.placeIcon(view, this.keyForPlace(place), position, false, () =>
        drawBadge(kind.letter, kind.color, 14, this.iconsLayer, 3),
      );
    }
  }

  private keyForPlace(place: Instance): string {
    let key = this.placeKeys.get(place);
    if (key === undefined) {
      this.nextPlaceId += 1;
      key = `place${this.nextPlaceId}`;
      this.placeKeys.set(place, key);
    }
    return key;
  }

  private placeThings(view: MinimapView, state: MapState) {
    for (const [key, thing] of state.things) {
      this.placeIcon(view, `thing${key}`, thing.position, true, () =>
        drawMapIcon('sparkle', Colors.lavender, 14, this.iconsLayer, 4),
      );
    }
  }

  // Tus marcas se quedan en el borde; las de los demás solo se ven si están cerca.
  private placeMarkers(view: MinimapView, state: MapState) {
    const myUserId = Players.LocalPlayer.UserId;
    for (const marker of state.markers) {
      const isMine = marker.ownerId === myUserId;
      const key = `mark${marker.ownerId}_${marker.index}`;
      this.placeIcon(view, key, new Vector3(marker.x, 0, marker.z), isMine, () =>
        drawMarkerDot(marker, myUserId, 12, this.iconsLayer, 4),
      );
    }
  }

  private placeTeammates(view: MinimapView) {
    for (const other of Players.GetPlayers()) {
      if (other === Players.LocalPlayer) {
        continue;
      }
      const root = aliveRootOf(other);
      if (root && inField(root.Position)) {
        this.placeIcon(view, `p${other.UserId}`, root.Position, true, () =>
          drawDot(playerColor(other), 10, this.iconsLayer, 5),
        );
      }
    }
  }

  private removeUnusedIcons() {
    for (const [key, icon] of this.icons) {
      if (!this.iconsUsedThisFrame.has(key)) {
        icon.Destroy();
        this.icons.delete(key);
      }
    }
    this.iconsUsedThisFrame.clear();
  }
}
