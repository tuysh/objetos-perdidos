// Solo se dibuja el pasto cercano. Una misma mata acompaña al jugador por el arcén,
// y reaparece junto al sendero de piedra caliza.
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
    const target = cf.mul(CFrame.Angles(0, math.sin(cf.X + cf.Z) > 0.2 ? math.pi : 0, 0));
    if (piece.IsA('MeshPart')) {
      piece.CFrame = target.mul(this.source!.CFrame);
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
  update(parent: Instance, source: MeshPart | undefined, d: number, p: Vector3) {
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
          if (side === 1 && a > 480 && a < 520) continue;
          if (a > 1140 && a < 1230) continue;
          const cf = road(a).mul(new CFrame(side * (19.9 + 0.66 * math.sin(i * 0.6)), 0.12, 0));
          this.place(parent, 'A' + side + '_' + i, cf);
        }
      }
    }
    if (p.Y > 410) {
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
