import { GuiService, VRService, Workspace } from '@rbxts/services';
import { Colors } from 'common/shared/Theme';
import { ROAD } from 'game/shared/Config';
import { road } from 'game/shared/road/Route';
import { model } from './Parts';
import { Shadow } from './Shadow';

// La mancha se compone en el plano de imagen. Las tiras de la copia dañada
// avanzan a diez cuadros por segundo sin destellos (no está en el anexo).
const TRACKING = 10;
const ROWS = 13;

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
  private readonly shadow: Shadow;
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
    this.shadow = new Shadow(this.group, card);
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
  }

  private track(frame: number) {
    this.last = frame;
    for (let i = 0; i < ROWS; i++) {
      const tear = (frame + 2 * i) % 17 < 2;
      const slide = math.noise(i * 0.27, frame * 0.34, 0.62);
      const width = 0.24 + 0.07 * math.noise(i * 0.71, frame * 0.13) + (tear ? 0.09 : 0);
      const x = (1 - width) / 2 - 0.042 + slide * (tear ? 0.16 : 0.065);
      const y = 0.077 + (0.154 * i) / ROWS;
      const band = this.bands[i];
      band.Position = UDim2.fromScale(x, y);
      band.Size = new UDim2(width, 0, 0.154 / ROWS, 1);
      const copy = this.ghosts[i];
      copy.Position = UDim2.fromScale(x - 0.024 - 0.09 * slide, y + 0.004);
      copy.Size = UDim2.fromScale(width + 0.048, tear ? 0.006 : 0.015);
    }
  }

  private project(d: number) {
    const cam = Workspace.CurrentCamera;
    if (!cam) return;
    const center = road(d).Position.add(new Vector3(0, 10, 0));
    const [pixel] = cam.WorldToViewportPoint(center);
    this.card.Visible = pixel.Z > 0.1;
    if (!this.card.Visible) return;
    const scale = cam.ViewportSize.Y / (2 * math.tan(math.rad(cam.FieldOfView) / 2) * pixel.Z);
    this.card.Size = UDim2.fromOffset(16 * scale, 20 * scale);
    this.card.Rotation = math.deg(math.atan2(cam.CFrame.RightVector.Y, cam.CFrame.UpVector.Y));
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
    const pressure = math.clamp(1 - (player - d) / ROAD.lead, 0, 1);
    if (this.last !== frame) {
      this.track(frame);
      for (let i = 0; i < this.edges.size(); i++) {
        const edge = this.edges[i];
        const noise = math.noise(frame * 0.17, i * 0.59, 0.72);
        edge.Visible = !reduced;
        edge.BackgroundTransparency = 0.8 - 0.42 * pressure;
        edge.Position = UDim2.fromScale(i % 2, (i + 0.5) / 16 + noise * 0.1);
        edge.Size = UDim2.fromScale((0.03 + pressure * 0.13) * (0.7 + noise), 0.001 + 0.036 * noise ** 2);
      }
    }
    this.shadow.update(d, pressure, reduced);
    if (!this.group.Parent) this.group.Parent = parent;
  }
}
