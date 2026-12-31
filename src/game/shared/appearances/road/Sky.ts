import { CloudField } from './CloudField';
import { Redaction } from './Redaction';
import { Workspace } from '@rbxts/services';
import { Colors } from 'common/shared/Theme';
import { LoopMist } from './LoopMist';
import { point } from 'game/shared/road/Route';
import { assemble, block, model } from './Parts';

export class Sky {
  private readonly group = model(undefined, 'Vapor');
  readonly loop = new LoopMist(this.group);
  private field?: CloudField;
  private readonly reflection = model(undefined, 'Reflection');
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
  private readonly bus = assemble(undefined, 'Bus');
  private readonly busStart = this.bus.GetPivot();
  private plane?: Model;
  private started = 0;
  private busAt = -100;
  private hornAt?: number;

  constructor(layer: ScreenGui) {
    this.cut = new Redaction(layer);
  }

  build() {
    this.moon.Shape = Enum.PartType.Ball;
    this.moon.Transparency = 0.07;
    this.moon.CastShadow = false;
    const shell = this.bus.FindFirstChild('Autobús_•_casco') as Part;
    for (let i = -3; i <= 3; i++) {
      block(
        this.bus,
        'Window',
        shell.CFrame.mul(new CFrame(0, 1.3, i * 4.45)),
        new Vector3(8.82, 4.2, 4.12),
        Colors.night,
      );
    }
    for (let i = -2; i <= 2; i++) {
      const glass = block(
        this.reflection,
        'Pane',
        new CFrame(i * 1.6, 0, 0),
        new Vector3(1.44, 1.13, 0.025),
        Colors.night,
      );
      glass.Transparency = 0.48;
      glass.CastShadow = false;
    }
    this.figure();
    this.group.Parent = Workspace;
  }

  installClouds(daylight: boolean, atlas?: Content) {
    this.field = new CloudField(this.group, atlas);
    if (this.hornAt !== undefined) this.field.horn(this.hornAt);
    if (atlas) this.loop.useAtlas(atlas);
    if (daylight) return;
    const terrain = Workspace.FindFirstChildOfClass('Terrain');
    if (!terrain || terrain.FindFirstChildOfClass('Clouds')) return;
    const clouds = new Instance('Clouds');
    clouds.Cover = 0.49;
    clouds.Density = 0.61;
    clouds.Color = Color3.fromRGB(249, 247, 253);
    clouds.Parent = terrain;
  }

  cloudsAt(now: number, eye: Vector3 | undefined, panorama: boolean) {
    this.field?.update(now, eye, panorama);
  }

  figure(d?: number, player?: number) {
    this.cut.update(this.group, d, player);
  }

  event(id: string) {
    if (id === 'bus') this.busAt = os.clock();
    if (id === 'horn') {
      this.hornAt = os.clock();
      this.field?.horn(this.hornAt);
    }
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
      block(this.plane, 'Fold', new CFrame(0, -0.27, 0), new Vector3(0.08, 0.58, 3), Colors.paperDim);
    }
  }

  driftAt(t: number, bridge: boolean) {
    if (bridge !== (this.moon.Parent !== undefined)) this.moon.Parent = bridge ? this.group : undefined;
    const pass = t - this.busAt;
    if (pass < 2.4) {
      const pane = new CFrame(point(53.64, 454.124, 7.09)).mul(CFrame.Angles(0, math.rad(-115.797), 0));
      this.reflection.PivotTo(pane.mul(new CFrame((pass - 1.2) * 5.5, 0, 0.098)));
      if (!this.reflection.Parent) this.reflection.Parent = this.group;
    } else if (this.reflection.Parent) this.reflection.Parent = undefined;
    if (pass < 8) {
      if (!this.bus.Parent) this.bus.Parent = this.group;
      this.bus.PivotTo(this.busStart.add(point(0, (pass - 4) * 23, -4)));
    } else if (this.bus.Parent) this.bus.Parent = undefined;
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
