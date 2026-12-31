import { GuiService, VRService, Workspace } from '@rbxts/services';
import { Colors } from 'common/shared/Theme';
import { ROAD } from 'game/shared/Config';
import { road } from 'game/shared/road/Route';
import { block, model } from './Parts';

// La mancha se compone en el plano de imagen. Las tiras de la copia dañada
// avanzan a diez cuadros por segundo sin destellos (no está en el anexo).
const TRACKING = 10;
const ROWS = 30;
const LENGTH = 12;

function strip(parent: Frame | ScreenGui, tint: Color3, alpha: number) {
  const band = new Instance('Frame');
  band.BackgroundColor3 = tint;
  band.BackgroundTransparency = alpha;
  band.BorderSizePixel = 0;
  band.Parent = parent;
  return band;
}

export class Redaction {
  private readonly group = model(undefined, 'Mask');
  private readonly card = new Instance('Frame');
  private readonly edges: Frame[] = [];
  private readonly bands: Frame[] = [];
  private readonly ghosts: Frame[] = [];
  private readonly shadow: Part[] = [];
  private last = -1;

  constructor(private readonly layer: ScreenGui) {
    layer.DisplayOrder = -6;
    layer.Enabled = false;
    const card = this.card;
    card.Name = 'Tracking';
    card.AnchorPoint = new Vector2(0.5, 0.5);
    card.BackgroundTransparency = 1;
    card.Interactable = false;
    card.Parent = layer;
    for (let i = 0; i < 16; i++) {
      const edge = strip(layer, Colors.void, 0.7);
      edge.AnchorPoint = new Vector2(i % 2, 0.5);
      edge.Interactable = false;
      this.edges.push(edge);
    }
    for (let i = 0; i < ROWS; i++) {
      this.ghosts.push(strip(card, i % 2 === 0 ? Colors.plum : Colors.night, 0.42));
    }
    for (let i = 0; i < ROWS; i++) {
      const band = strip(card, i % 7 === 1 ? Colors.void.Lerp(Colors.ink, 0.23) : Colors.void, 0);
      this.bands.push(band);
    }
    for (let i = 0; i < 8; i++) {
      const ink = block(
        this.group,
        'Spill',
        CFrame.identity,
        new Vector3(12 - i * 0.78, 0.025, LENGTH + 0.16),
        Colors.void,
        false,
        Enum.Material.Neon,
      );
      ink.CastShadow = false;
      ink.Transparency = 0.23 + 0.74 * (i / 7) ** 2;
      this.shadow.push(ink);
    }
  }

  private track(frame: number) {
    this.last = frame;
    for (let i = 0; i < ROWS; i++) {
      const tear = (frame + 2 * i) % 17 < 2;
      const slide = math.noise(i * 0.27, frame * 0.34, 0.62);
      const width = 0.72 + 0.13 * math.noise(i * 0.71, frame * 0.13) + (tear ? 0.19 : 0);
      const x = (1 - width) / 2 + slide * (tear ? 0.43 : 0.14);
      const y = i / ROWS;
      const band = this.bands[i];
      band.Position = UDim2.fromScale(x, y);
      band.Size = new UDim2(width, 0, 1 / ROWS, 1);
      const copy = this.ghosts[i];
      copy.Position = UDim2.fromScale(x - 0.05 - 0.19 * slide, y + 0.009);
      copy.Size = UDim2.fromScale(width + 0.1, tear ? 0.013 : 0.036);
    }
  }

  private project(d: number) {
    const cam = Workspace.CurrentCamera;
    if (!cam) return;
    const center = road(d).Position.add(new Vector3(0, 9.5, 0));
    const [pixel] = cam.WorldToViewportPoint(center);
    this.card.Visible = pixel.Z > 0.1;
    if (!this.card.Visible) return;
    const scale = cam.ViewportSize.Y / (2 * math.tan(math.rad(cam.FieldOfView) / 2) * pixel.Z);
    this.card.Size = UDim2.fromOffset(14 * scale, 19 * scale);
    this.card.Position = UDim2.fromOffset(pixel.X, pixel.Y);
  }

  update(parent: Model, d?: number, player = 0) {
    this.layer.Enabled = d !== undefined;
    if (d === undefined) {
      if (this.group.Parent) this.group.Parent = undefined;
      return;
    }
    const reduced = GuiService.ReducedMotionEnabled || VRService.VREnabled;
    const frame = reduced ? 0 : math.floor(os.clock() * TRACKING);
    this.project(d);
    if (this.last !== frame) {
      this.track(frame);
      const pressure = math.clamp(1 - (player - d) / ROAD.lead, 0, 1);
      for (let i = 0; i < this.edges.size(); i++) {
        const edge = this.edges[i];
        const noise = math.noise(frame * 0.17, i * 0.59, 0.72);
        edge.Visible = !reduced;
        edge.BackgroundTransparency = 0.8 - 0.42 * pressure;
        edge.Position = UDim2.fromScale(i % 2, (i + 0.5) / 16 + noise * 0.1);
        edge.Size = UDim2.fromScale((0.03 + pressure * 0.13) * (0.7 + noise), 0.001 + 0.036 * noise ** 2);
      }
    }
    // La sombra dobla con la calzada y llega antes que la mancha.
    for (let i = 0; i < this.shadow.size(); i++) {
      const smear = this.shadow[i];
      const shift = math.noise(i * 0.31, frame * 0.12, 0.74);
      smear.CFrame = road(d + (i + 0.5) * LENGTH).mul(
        new CFrame(shift * (1 + i * 0.48), 0.078 + 0.004 * i, 0),
      );
    }
    if (!this.group.Parent) this.group.Parent = parent;
  }
}
