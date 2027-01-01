import { CloudField } from './CloudField';
import { Redaction } from './Redaction';
import { Workspace } from '@rbxts/services';
import { Colors } from 'common/shared/Theme';
import { LoopMist } from './LoopMist';
import { point } from 'game/shared/road/Route';
import { block, model } from './Parts';

export class Sky {
  private readonly group = model(undefined, 'Vapor');
  readonly loop = new LoopMist(this.group);
  private field?: CloudField;
  private fallback?: Clouds;
  private readonly cut: Redaction;
  private readonly moon = block(
    undefined,
    'Moon',
    new CFrame(point(99, 1720, 57)),
    new Vector3(15, 15, 15),
    Colors.moon,
    false,
    Enum.Material.Neon,
  );
  private plane?: Model;
  private started = 0;

  constructor(private readonly layer: ScreenGui) {
    this.cut = new Redaction(layer);
  }

  build() {
    this.moon.Shape = Enum.PartType.Ball;
    this.moon.Transparency = 0.07;
    this.moon.CastShadow = false;
    this.figure();
    this.group.Parent = Workspace;
  }

  installClouds(daylight: boolean, atlas?: Content) {
    this.field = new CloudField(this.group, atlas);
    if (atlas) this.loop.useAtlas(atlas);
    if (daylight) return;
    const terrain = Workspace.FindFirstChildOfClass('Terrain');
    if (!terrain || terrain.FindFirstChildOfClass('Clouds')) return;
    const clouds = new Instance('Clouds');
    clouds.Cover = 0.49;
    clouds.Density = 0.61;
    clouds.Color = Color3.fromRGB(249, 247, 253);
    clouds.Parent = terrain;
    this.fallback = clouds;
  }

  clear() {
    this.layer.Destroy();
    this.group.Destroy();
    this.moon.Destroy();
    this.field = undefined;
    this.fallback?.Destroy();
    this.fallback = undefined;
  }

  cloudsAt(now: number, eye: Vector3 | undefined, panorama: boolean) {
    this.field?.update(now, eye, panorama);
  }

  figure(d?: number, player?: number) {
    this.cut.update(this.group, d, player);
  }

  event(id: string) {
    if (id === 'plane') {
      this.started = os.clock();
      this.plane = model(this.group, 'Airplane');
      for (const side of [-1, 1]) {
        block(
          this.plane,
          'Wing',
          new CFrame(side * 0.61, 0, 0).mul(CFrame.Angles(0, side * -0.2, side * 0.23)),
          new Vector3(1.25, 0.05, 3.2),
          Colors.paper,
        );
      }
      return block(this.plane, 'Fold', new CFrame(0, -0.27, 0), new Vector3(0.08, 0.58, 3), Colors.paperDim);
    }
  }

  driftAt(t: number, bridge: boolean) {
    if (bridge !== (this.moon.Parent !== undefined)) this.moon.Parent = bridge ? this.group : undefined;
    if (this.plane) {
      const age = t - this.started;
      this.plane.PivotTo(
        new CFrame(point(age * 12 - 41, 2514 + math.sin(age) * 2, 162 - age * 2)).mul(
          CFrame.Angles(0, -1.4, 0.25),
        ),
      );
      if (age > 6) {
        this.plane.Destroy();
        this.plane = undefined;
      }
    }
  }
}
