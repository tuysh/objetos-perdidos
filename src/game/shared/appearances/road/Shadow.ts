import { Colors } from 'common/shared/Theme';
import { road } from 'game/shared/road/Route';
import { block } from './Parts';
import { profile } from './Pursuer';

// Medidas de la silueta de Blender en studs. El plano deja margen para
// los dedos, la penumbra y el interior de las curvas (no está en el anexo).
const WIDTH = 16,
  HEIGHT = 20;
const SPAN = 150;
const curves = profile.split('\n').map((line) => line.split(' ').map((v) => tonumber(v)!));

function ink(parent: Frame | SurfaceGui, alpha: number) {
  const paint = new Instance('ImageLabel');
  paint.Name = 'Ink';
  paint.AnchorPoint = new Vector2(0.5, 0.5);
  paint.BackgroundTransparency = 1;
  paint.Image = 'rbxasset://textures/particles/smoke_main.dds';
  paint.ImageColor3 = Colors.void;
  paint.ImageTransparency = alpha;
  paint.Interactable = false;
  paint.Parent = parent;
  return paint;
}

// Un trazo solapa los extremos de los dos vecinos. La segunda pasada
// oscurece el centro sin dibujar un contorno duro en la calzada.
class Stroke {
  private readonly core: ImageLabel;
  private readonly edge: ImageLabel;

  constructor(
    parent: Frame | SurfaceGui,
    private readonly floor: boolean,
  ) {
    this.edge = ink(parent, floor ? 0.42 : 0.18);
    this.core = ink(parent, floor ? 0.14 : 0);
  }

  draw(a: Vector2, b: Vector2, radius: number, stretch: number) {
    const center = a.add(b).mul(0.5);
    const diff = b.sub(a);
    const length = diff.Magnitude * 1.6 + radius * (1 + stretch);
    const width = this.floor ? SPAN : WIDTH,
      height = this.floor ? SPAN : HEIGHT;
    const position = UDim2.fromScale(0.5 + center.X / width, 0.5 + center.Y / height);
    const rotation = math.deg(math.atan2(diff.Y, diff.X));
    this.core.Position = this.edge.Position = position;
    this.core.Rotation = this.edge.Rotation = rotation;
    this.core.Size = UDim2.fromScale(length / width, (3.4 * radius) / height);
    this.edge.Size = UDim2.fromScale((length * 1.18) / width, (5.1 * radius) / height);
  }
}

export class Shadow {
  private readonly ground: Part;
  private readonly shade: Stroke[] = [];
  private readonly figure: Stroke[] = [];
  private next = 0;

  constructor(group: Model, card: Frame) {
    const plane = block(group, 'Penumbra', CFrame.identity, new Vector3(SPAN, SPAN, 0.01), Colors.void);
    plane.Transparency = 1;
    plane.CastShadow = false;
    this.ground = plane;
    const canvas = new Instance('SurfaceGui');
    canvas.Face = Enum.NormalId.Back;
    canvas.SizingMode = Enum.SurfaceGuiSizingMode.FixedSize;
    canvas.CanvasSize = new Vector2(1536, 1536);
    canvas.LightInfluence = 0;
    canvas.MaxDistance = SPAN;
    canvas.Parent = plane;
    for (const points of curves) {
      for (let i = 3; i < points.size(); i += 3) {
        this.shade.push(new Stroke(canvas, true));
        this.figure.push(new Stroke(card, false));
      }
    }
  }

  update(d: number, pressure: number, reduced: boolean) {
    const now = os.clock();
    const t = reduced ? 0 : now;
    const reach = 4.8 + 0.63 * math.sin(t * 2.1) + pressure * 0.74;
    const start = road(d).Position,
      ahead = road(d + 100).Position;
    const center = start.Lerp(ahead, 0.5).add(Vector3.yAxis.mul(0.065));
    const base = CFrame.lookAt(center, center.add(ahead.sub(start))).mul(CFrame.Angles(-math.pi / 2, 0, 0));
    this.ground.CFrame = base;
    // El lienzo acompaña cada fotograma. Solo se repinta el perfil a 24 Hz.
    if (now < this.next) return;
    this.next = now + 1 / 24;
    let index = 0;
    for (const points of curves) {
      let last: Vector2 | undefined, foot: Vector2 | undefined;
      for (let i = 0; i < points.size(); i += 3) {
        const h = points[i + 1],
          x = points[i];
        const sway = reduced ? 0 : math.sin(t * 2.6 + h * 0.26) * h * 0.033;
        const arm = math.clamp((math.abs(x) - 3) / 2, 0, 1);
        const lift = reduced ? 0 : arm * math.sin(t * 3.7 + math.sign(x) * 1.3);
        const side = x + sway + lift * 0.42;
        const front = new Vector2(-side, HEIGHT / 2 - h - lift);
        const axis = road(d + (h + lift * 0.42) * reach);
        const localPoint = base.PointToObjectSpace(
          axis.PointToWorldSpace(new Vector3(side * (1.16 + pressure * 0.56), 0, 0)),
        );
        const ground = new Vector2(localPoint.X, -localPoint.Y);
        if (last && foot) {
          const radius = (points[i - 1] + points[i + 2]) / 2;
          this.figure[index].draw(last, front, radius, 1);
          this.shade[index].draw(foot, ground, radius * (1.24 + pressure * 0.46), reach);
          index++;
        }
        last = front;
        foot = ground;
      }
    }
  }
}
