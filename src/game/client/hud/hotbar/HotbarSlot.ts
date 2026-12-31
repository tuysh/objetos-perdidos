// Una ranura de la barra: la herramienta en 3D (gira si la tienes en la mano), cuántas quedan,
// la tecla que la elige y, con mando, RT si es la que está en la mano.
import { Players } from '@rbxts/services';
import { inputMode } from 'common/client/Input';
import * as Ui from 'common/client/ui';
import { Colors, Fonts } from 'common/shared/Theme';
import * as DigLook from 'game/shared/appearances/Dig';
import * as ItemsLook from 'game/shared/appearances/Items';
import { readPlayer } from 'game/shared/WorldState';
import { equip, findTool, isEquipped, SHOVEL } from './PlayerTools';

export const SLOT_SIZE = 66;
const SPIN_PER_SECOND = 1.2; // El giro de 0,02 radianes por cuadro a 60 Hz.
const CAMERA_FIELD_OF_VIEW = 30;

// El modelo 3D que se ve dentro de la ranura (anclado, con su pivote en el centro).
function buildIconModel(kind: string): Model {
  const model = new Instance('Model');

  if (kind === SHOVEL) {
    const shovel = DigLook.shovel('Icono');
    for (const descendant of shovel.GetDescendants()) {
      if (descendant.IsA('BasePart')) {
        descendant.Anchored = true;
        descendant.Parent = model;
      }
    }
    shovel.Destroy();
    const tilted = CFrame.Angles(0, 0, math.rad(35));
    model.WorldPivot = tilted;
    model.PivotTo(tilted);
    return model;
  }

  const item = ItemsLook.build(kind, CFrame.identity, 2.2);
  for (const child of item.GetChildren()) {
    child.Parent = model;
  }
  item.Destroy();
  const [center] = model.GetBoundingBox();
  model.WorldPivot = new CFrame(center.Position);
  return model;
}

// Cámara a la distancia justa para que el modelo llene la ranura, mirándolo un poco desde arriba.
function aimCameraAt(camera: Camera, model: Model) {
  const [center, size] = model.GetBoundingBox();
  const halfAngle = math.rad(CAMERA_FIELD_OF_VIEW / 2);
  const distance = (size.Magnitude / (2 * math.tan(halfAngle))) * 0.9;
  const direction = new Vector3(0.55, 0.45, -1).Unit;
  camera.CFrame = CFrame.lookAt(center.Position.add(direction.mul(distance)), center.Position);
}

export class HotbarSlot {
  readonly kind: string;
  private readonly frame: Frame;
  private readonly stroke: UIStroke;
  private readonly countLabel: TextLabel;
  private readonly model: Model;
  private readonly useGlyph: Frame;

  constructor(parent: Instance, index: number, kind: string, key: Enum.KeyCode) {
    this.kind = kind;
    const order = index + 1;

    this.frame = Ui.card(
      { Name: `Slot${order}`, Size: UDim2.fromOffset(SLOT_SIZE, SLOT_SIZE), LayoutOrder: order },
      parent,
    );
    this.stroke = this.frame.FindFirstChildOfClass('UIStroke')!;
    this.model = this.buildView();

    this.countLabel = Ui.label(
      {
        Size: UDim2.fromOffset(32, 18),
        Position: new UDim2(1, -4, 1, -3),
        AnchorPoint: new Vector2(1, 1),
        TextXAlignment: Enum.TextXAlignment.Right,
        FontFace: Fonts.bodyBold,
        ZIndex: 3,
      },
      this.frame,
    );

    Ui.glyph(
      key,
      undefined,
      { Size: UDim2.fromOffset(0, 20), Position: UDim2.fromOffset(-6, -6), ZIndex: 4 },
      this.frame,
    );
    this.useGlyph = Ui.glyph(
      undefined,
      Enum.KeyCode.ButtonR2,
      {
        Size: UDim2.fromOffset(0, 20),
        Position: new UDim2(1, 6, 0, -6),
        AnchorPoint: new Vector2(1, 0),
        ZIndex: 4,
      },
      this.frame,
    );

    // Tocar la ranura la elige; con ratón, tocarla otra vez la guarda.
    Ui.clickArea(this.frame, () => {
      if (!Ui.isModalOpen()) equip(kind, inputMode() !== 'touch');
    });
  }

  private buildView(): Model {
    const view = Ui.make(
      'ViewportFrame',
      {
        Size: new UDim2(1, -8, 1, -8),
        Position: UDim2.fromOffset(4, 4),
        BackgroundTransparency: 1,
        Ambient: Color3.fromRGB(200, 190, 200),
        LightColor: Color3.fromRGB(255, 245, 235),
        LightDirection: new Vector3(-1, -1, -1),
      },
      this.frame,
    );
    const model = buildIconModel(this.kind);
    model.Parent = view;
    const camera = Ui.make('Camera', { FieldOfView: CAMERA_FIELD_OF_VIEW }, view);
    aimCameraAt(camera, model);
    view.CurrentCamera = camera;
    return model;
  }

  isOwned(): boolean {
    return findTool(this.kind) !== undefined;
  }

  refresh() {
    const owned = this.isOwned();
    const inHand = isEquipped(this.kind);

    // La pala no se gasta: no lleva número.
    if (this.kind === SHOVEL) {
      this.countLabel.Text = '';
    } else {
      this.countLabel.Text = `×${readPlayer(Players.LocalPlayer, `Item_${this.kind}`) ?? 0}`;
    }

    if (inHand) {
      this.frame.BackgroundColor3 = Colors.butter;
    } else if (owned) {
      this.frame.BackgroundColor3 = Colors.paper;
    } else {
      this.frame.BackgroundColor3 = Colors.paperDim;
    }
    this.frame.BackgroundTransparency = owned ? 0 : 0.35;
    this.stroke.Color = inHand ? Colors.rose : Colors.ink;
    this.stroke.Thickness = inHand ? 3 : 2;
    this.useGlyph.Visible = inHand && inputMode() === 'gamepad';
    return inHand;
  }

  spin(dt: number) {
    this.model.PivotTo(this.model.GetPivot().mul(CFrame.Angles(0, SPIN_PER_SECOND * dt, 0)));
  }
}
