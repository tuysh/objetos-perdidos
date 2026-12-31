// Solo se dibuja el pasto cercano. Una misma mata acompaña al jugador por el arcén,
// y reaparece junto al sendero de piedra caliza.
import { hill, survey } from 'game/shared/road/Hills';
import { foot, point, road } from 'game/shared/road/Route';
import { block, model } from './Parts';

function tuft() {
  const bunch = model(undefined, 'WildOats');
  const rng = new Random(1999);
  for (let i = 0; i < 10; i++) {
    const h = rng.NextNumber(0.22, 0.85);
    const root = new CFrame(rng.NextNumber(-1.9, 1.9), h * 0.35, rng.NextNumber(-5.8, 5.8));
    const cf = root.mul(CFrame.Angles(rng.NextNumber(-0.36, 0.36), i * 1.86, rng.NextNumber(-0.67, 0.67)));
    const p = block(
      bunch,
      'Blade',
      cf,
      new Vector3(0.13, h, 0.05),
      Color3.fromRGB(80 + 6 * i, 111 + 5 * i, 32 + 2 * i),
      false,
      Enum.Material.Grass,
    );
    p.CastShadow = false;
  }
  return bunch;
}

export class Meadow {
  private readonly native = tuft();
  private source?: MeshPart;
  private readonly patches = new Map<string, MeshPart | Model>();
  private readonly wanted = new Set<string>();
  private place(parent: Instance, key: string, cf: CFrame) {
    this.wanted.add(key);
    if (this.patches.has(key)) return;
    const piece = this.source ? this.source.Clone() : this.native.Clone();
    const patch = math.noise(cf.X / 18, cf.Z / 29, 1.7);
    const angle = (math.sin(cf.X + cf.Z) > 0.2 ? math.pi : 0) + 0.33 * patch;
    const target = cf.mul(CFrame.Angles(0, angle, 0));
    if (piece.IsA('MeshPart')) {
      const height = math.clamp(1.15 + patch, 0.78, 1.64);
      piece.Material = Enum.Material.Grass;
      piece.Color = Color3.fromRGB(173, 192, 130).Lerp(
        Color3.fromRGB(242, 216, 137),
        math.clamp(0.48 + patch, 0, 1),
      );
      piece.Size = piece.Size.mul(new Vector3(1.15, height, 1));
      piece.CFrame = target
        .mul(this.source!.CFrame)
        .add(new Vector3(0, (height - 1) * this.source!.CFrame.Y, 0));
      piece.CastShadow = false;
    } else piece.PivotTo(target);
    piece.Parent = parent;
    this.patches.set(key, piece);
  }
  clear() {
    for (const [, old] of this.patches) old.Destroy();
    this.patches.clear();
    this.source = undefined;
  }
  private hills(parent: Instance, p: Vector3) {
    const location = survey(p);
    if (math.abs(p.Y - hill(location.x, location.y).Y) > 25) return;
    const reach = this.source ? 5 : 3;
    const column = math.floor(location.x / 3);
    const row = math.floor(location.y / 3);
    for (let i = column - reach; i <= column + reach; i++) {
      for (let j = row - reach; j <= row + reach; j++) {
        const x = 3 * i + math.sin(j * 5.2 + i);
        const y = 3 * j + math.cos(i * 3.1 + j);
        if (x > 321.38 || y < 1 || (math.abs(x) < 1.35 && y < 78)) continue;
        if (math.noise(i * 0.45, j * 0.6, 8.3) < -0.17) continue;
        const pos = hill(x, y, -0.045);
        const right = hill(x + 0.5, y, -0.045).sub(pos).Unit;
        const normal = right.Cross(hill(x, y + 0.5, -0.045).sub(pos)).Unit;
        this.place(parent, 'P' + i + '_' + j, CFrame.fromMatrix(pos, right, normal));
      }
    }
  }

  update(parent: Instance, source: MeshPart | undefined, d: number, p: Vector3, beyond = false) {
    if (source !== this.source) {
      this.clear();
      this.source = source;
    }
    this.wanted.clear();
    const reach = source ? 8 : 4;
    if (p.Y < 12) {
      const mid = math.floor(d / 12);
      for (let i = mid - reach; i <= mid + reach; i++) {
        const a = i * 12;
        if (a < -27 || a >= 2618 || (a > 770 && a < 1054) || (a > 1445 && a < 1725)) continue;
        for (const side of [-1, 1]) {
          if (side < 0 && a >= 708 && a < 787) continue;
          if (side === 1 && a > 480 && a < 520) continue;
          if (a > 1140 && a < 1230) continue;
          // Hundir las raíces en los valles de la malla ondulada del arcén (no está en el anexo).
          const cf = road(a).mul(new CFrame(side * (19.6 + 0.55 * math.sin(i * 0.6)), -0.11, 0));
          this.place(parent, 'A' + side + '_' + i, cf);
          if (source && math.noise(i * 0.42, side, 0.6) > -0.18) {
            const outer = road(a + 4).mul(new CFrame(side * (22.5 + math.sin(i)), -0.08, 0));
            this.place(parent, 'B' + side + '_' + i, outer);
          }
        }
      }
    }
    if (beyond) this.hills(parent, p);
    else if (p.Y > 410) {
      for (let i = 0; i < 4; i++) {
        for (const side of [-1, 1]) {
          for (let k = 0; k < (source ? 5 : 2); k++) {
            this.place(
              parent,
              'Y' + side + '_' + i + '_' + k,
              new CFrame(point(foot.X + side * (5.7 + k * 4.4), 2534 + i * 12, 450.07)),
            );
          }
        }
      }
    }
    for (const [key, piece] of this.patches) {
      if (this.wanted.has(key)) continue;
      piece.Destroy();
      this.patches.delete(key);
    }
  }
}
