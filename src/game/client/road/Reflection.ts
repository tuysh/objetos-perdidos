import { block } from 'game/shared/appearances/road/Parts';
import { reflections } from './baked/Reflections';
import { readImage } from './Resources';

// El servidor intercambia el modelo entero al girarlo. La imagen solo vive cerca
// del accidente y la aguja física sigue visible sobre cualquiera de las tres vistas.
export class Reflection {
  private target?: Instance;
  private panel?: Part;
  private readonly images: EditableImage[] = [];
  private readonly hidden = new Map<BasePart, number>();
  private added?: RBXScriptConnection;

  private clear() {
    this.added?.Disconnect();
    this.panel?.Destroy();
    for (const image of this.images) image.Destroy();
    this.images.clear();
    for (const [part, alpha] of this.hidden) if (part.Parent) part.LocalTransparencyModifier = alpha;
    this.hidden.clear();
  }

  update(mirror?: Instance) {
    if (this.target === mirror) return;
    this.clear();
    this.target = undefined;
    const disk = mirror?.FindFirstChild('Glass');
    const angle = mirror?.GetAttribute('Angle');
    if (!mirror || !disk?.IsA('BasePart') || !typeIs(angle, 'number')) return;
    this.target = mirror;
    task.defer(() => {
      if (this.target !== mirror || !disk.Parent) return;
      const [ok] = pcall(() => {
        const content = readImage(320, reflections[angle], this.images);
        const cf = disk.CFrame.mul(CFrame.Angles(0, -math.pi / 2, 0)).mul(new CFrame(0, 0, 0.22));
        const panel = block(mirror, 'Vista', cf, new Vector3(5.37, 5.37, 0.01), new Color3(1, 1, 1));
        this.panel = panel;
        panel.Transparency = 1;
        panel.CastShadow = false;
        const screen = new Instance('SurfaceGui');
        screen.Face = Enum.NormalId.Back;
        screen.CanvasSize = new Vector2(320, 320);
        screen.LightInfluence = 0.14;
        const label = new Instance('ImageLabel');
        label.Size = UDim2.fromScale(1, 1);
        label.BackgroundTransparency = 1;
        label.ImageContent = content;
        const edge = new Instance('UICorner');
        edge.CornerRadius = new UDim(0.5, 0);
        edge.Parent = label;
        label.Parent = screen;
        screen.Parent = panel;
        const paint = new Set(['Slope', 'Reflection', 'Stripe', 'Silhouette', 'Rail', 'Boulder']);
        const hide = (p: Instance) => {
          if (!p.IsA('BasePart') || !paint.has(p.Name) || this.hidden.has(p)) return;
          this.hidden.set(p, p.LocalTransparencyModifier);
          p.LocalTransparencyModifier = 1;
        };
        this.added = mirror.ChildAdded.Connect(hide);
        for (const part of mirror.GetChildren()) hide(part);
      });
      if (!ok) this.clear();
    });
  }
}
