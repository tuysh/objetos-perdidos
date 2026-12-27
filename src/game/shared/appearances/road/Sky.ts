import { Workspace } from '@rbxts/services';
import { Colors } from 'common/shared/Theme';
import { point, road } from 'game/shared/road/Route';
import { assemble, block, model } from './Parts';

// Vapor local. El núcleo sigue visible con los efectos gráficos desactivados.
const vapor = Color3.fromRGB(249, 247, 253);
const shade = Color3.fromRGB(180, 201, 228);
function cloud(parent: Model, center: Vector3, size: Vector3, color: Color3, alpha: number) {
  const puff = block(parent, 'Vapor', new CFrame(center), size, color);
  puff.Shape = Enum.PartType.Ball;
  puff.Transparency = alpha;
  puff.CastShadow = false;
  return puff;
}

// Bruma fina sobre volúmenes opacos. La textura viene con el cliente de Roblox.
function wisps(p: Part) {
  const fog = new Instance('ParticleEmitter');
  fog.Texture = 'rbxasset://textures/particles/smoke_main.dds';
  fog.Size = new NumberSequence(58, 92);
  fog.Color = new ColorSequence(shade, vapor);
  fog.Transparency = new NumberSequence([
    new NumberSequenceKeypoint(0, 1),
    new NumberSequenceKeypoint(0.43, 0.58),
    new NumberSequenceKeypoint(1, 1),
  ]);
  fog.Speed = new NumberRange(0.38, 1.6);
  fog.Rotation = new NumberRange(-180, 180);
  fog.RotSpeed = new NumberRange(-4, 4);
  fog.LightInfluence = 0.21;
  fog.Rate = 0.66;
  fog.Lifetime = new NumberRange(9, 14);
  fog.Parent = p;
}

export class Sky {
  private readonly group = model(undefined, 'Vapor');
  private readonly horizon = model(this.group, 'Banks');
  private readonly curtain = model(this.group, 'Curtain');
  private readonly upperBank = model(undefined, 'UpperBank');
  private readonly reflection = model(undefined, 'Reflection');
  private readonly drift: { p: Part; origin: CFrame }[] = [];
  private readonly dark = block(
    this.group,
    'Mask',
    CFrame.identity,
    new Vector3(11.48, 18.45, 0.08),
    Colors.void,
    false,
    Enum.Material.Neon,
  );
  private readonly trail = block(
    this.group,
    'Shadow',
    CFrame.identity,
    new Vector3(11.48, 0.04, 78),
    Colors.void,
    false,
    Enum.Material.Neon,
  );
  private readonly moon = cloud(this.group, point(99, 1720, 57), new Vector3(15, 15, 15), Colors.moon, 0.07);
  private readonly bus = assemble(undefined, 'Bus');
  private readonly busStart = this.bus.GetPivot();
  private readonly below = cloud(this.group, point(-55, 22, -28), new Vector3(90, 41, 98), vapor, 0);
  private plane?: Model;
  private started = 0;
  private busAt = -100;
  private dipAt = -100;

  build() {
    const rng = new Random(1999);
    this.moon.Material = Enum.Material.Neon;
    this.moon.Name = 'Moon';
    this.moon.Parent = undefined;
    for (const y of [500, 1800, 3000]) {
      const floor = block(
        this.horizon,
        'Horizon',
        new CFrame(point(0, y, -56)),
        new Vector3(1800, 6, 1500),
        shade,
      );
      floor.CastShadow = false;
    }
    for (let y = -300; y < 2750; y += 62) {
      for (const side of [-1, 1]) {
        const x = road(math.clamp(y, 0, 2620)).Position.X;
        const center = point(x + side * rng.NextNumber(80, 125), y, -36);
        const base = cloud(this.group, center, new Vector3(206, 49, 153), shade, 0.33);
        if (y % 4 === 0) wisps(base);
        for (let i = 0; i < 5; i++) {
          const r = rng.NextNumber(22, 54);
          const pos = center.add(
            point(side * rng.NextNumber(-43, 74), rng.NextNumber(-42, 42), rng.NextNumber(-3, 11)),
          );
          const p = cloud(
            i === 1 ? this.group : this.horizon,
            pos,
            new Vector3(r * 2, r, r * 1.7),
            vapor.Lerp(shade, i * 0.1),
            0.27,
          );
          if (i === 1) this.drift.push({ p, origin: p.CFrame });
        }
        if (y % 4 === 0) {
          const bank = point(x + side * rng.NextNumber(180, 335), y, rng.NextNumber(-29, 19));
          for (let i = 0; i < 6; i++) {
            const radius = rng.NextNumber(31, 79);
            const pos = bank.add(
              point(rng.NextNumber(-80, 80), rng.NextNumber(-88, 88), rng.NextNumber(0, 65)),
            );
            const puff = block(this.horizon, 'Stratus', new CFrame(pos), Vector3.one, vapor);
            puff.Transparency = 1;
            puff.CastShadow = false;
            const card = new Instance('BillboardGui');
            card.Size = UDim2.fromScale(radius * 3.3, radius * 2.35);
            card.MaxDistance = 560;
            card.LightInfluence = 0.08;
            const mist = new Instance('ImageLabel');
            mist.Image = 'rbxasset://textures/particles/smoke_main.dds';
            mist.ImageTransparency = 0.16;
            mist.BackgroundTransparency = 1;
            mist.Size = UDim2.fromScale(1, 1);
            mist.ImageColor3 = vapor.Lerp(shade, 0.08 * (5 - i));
            mist.Parent = card;
            card.Parent = puff;
          }
        }
      }
    }
    for (const side of [-1, 1]) {
      const curtain = cloud(
        this.curtain,
        point(-11 + side * 26, 2316, 3),
        new Vector3(75, 49, 58),
        vapor,
        0.65,
      );
      curtain.Name = 'Mist';
      wisps(curtain);
    }
    for (let h = 285; h <= 340; h += 11) {
      cloud(this.upperBank, point(rng.NextNumber(-20, 20), 2458, h), new Vector3(185, 25, 118), vapor, 0.46);
    }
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

  useClouds() {
    const terrain = Workspace.FindFirstChildOfClass('Terrain');
    if (!terrain || terrain.FindFirstChildOfClass('Clouds')) return;
    const clouds = new Instance('Clouds');
    clouds.Cover = 0.49;
    clouds.Density = 0.61;
    clouds.Color = vapor;
    clouds.Parent = terrain;
  }

  usePanorama() {
    // El fondo completo procede de los VDB. Solo queda aquí el vapor que cambia
    // de posición respecto al jugador, el chapoteo y los dos bancos de transición.
    this.horizon.Destroy();
    for (const p of this.group.GetChildren()) {
      if (p.IsA('BasePart') && p.Name === 'Vapor') {
        p.Transparency = p === this.below ? 0.58 : 0.94;
      }
    }
  }

  figure(d?: number) {
    const parent = d === undefined ? undefined : this.group;
    if (this.dark.Parent !== parent) {
      this.dark.Parent = parent;
      this.trail.Parent = parent;
    }
    if (d === undefined) return;
    const cf = road(d);
    this.dark.CFrame = cf.mul(new CFrame(0, 9.2, 0));
    this.trail.CFrame = cf.mul(new CFrame(0, 0.075, -39));
  }

  event(id: string) {
    if (id === 'bus') this.busAt = os.clock();
    if (id === 'horn') this.dipAt = os.clock() + 3;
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

  driftAt(t: number, bridge: boolean, height: number, panorama: boolean) {
    const mist = panorama ? undefined : this.group;
    if (this.curtain.Parent !== mist) this.curtain.Parent = mist;
    const upper = height > 225 ? this.group : undefined;
    if (this.upperBank.Parent !== upper) this.upperBank.Parent = upper;
    for (const [i, entry] of pairs(this.drift)) {
      entry.p.CFrame = entry.origin.add(
        new Vector3(7 * math.sin(t * 0.085 + i), 1.6 * math.cos(t * 0.16 + i), 0),
      );
    }
    if (bridge !== (this.moon.Parent !== undefined)) this.moon.Parent = bridge ? this.group : undefined;
    const u = math.clamp((t - this.dipAt) / 3, 0, 1);
    this.below.CFrame = new CFrame(point(-55, 22, -28 - 24 * math.sin(u * math.pi)));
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
