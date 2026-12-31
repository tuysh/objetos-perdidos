import { ROAD } from 'game/shared/Config';
import { foot } from 'game/shared/road/Route';
import { block, model } from './Parts';

// La sección de fresno y sus copias de primer plano son locales a este intento.
// Los herrajes quedan en el muro. Otro viajero conserva todos sus apoyos.
export class Fracture {
  private ladder?: Instance;
  private added?: RBXScriptConnection;
  private readonly hidden = new Map<BasePart, number>();
  private readonly wreck = model(undefined, 'Astillas');
  private readonly debris: { part: Part; origin: CFrame; spin: Vector3; velocity: Vector3 }[] = [];

  private hide(part: Instance, falling: boolean) {
    if (!part.IsA('BasePart') || this.hidden.has(part)) return;
    const name = part.Name.split('.')[0];
    const skin = name === 'Lunarc_Rung' || name === 'Lunarc_Rail';
    if (!skin && name !== 'Peldaño' && name !== 'Larguero') return;
    const y = part.CFrame.Y;
    if (y <= ROAD.fracture - ROAD.section || y >= ROAD.fracture) return;
    this.hidden.set(part, part.Transparency);
    part.Transparency = 1;
    if (!falling || skin) return;
    const rng = new Random(math.floor(100 * y + part.CFrame.X));
    const rail = name === 'Larguero';
    const pieces = rail ? 1 : 2;
    const size = new Vector3(part.Size.X, part.Size.Y / pieces, part.Size.Z);
    for (let i = 0; i < pieces; i++) {
      const sign = rail ? math.sign(part.CFrame.X - foot.X) : i * 2 - 1;
      const origin = rail ? part.CFrame : part.CFrame.mul(new CFrame(0, (-sign * size.Y) / 2, 0));
      const fragment = block(this.wreck, 'Fresno', origin, size, part.Color, false, Enum.Material.Wood);
      const spin = new Vector3(rng.NextNumber(-3, 3), sign * 2, -sign * rng.NextNumber(1, 5));
      const velocity = new Vector3(
        sign * rng.NextNumber(1, 4),
        -rng.NextNumber(0, 3),
        rng.NextNumber(0.6, 3),
      );
      this.debris.push({ part: fragment, origin, spin, velocity });
    }
  }

  private clear() {
    this.wreck.Parent = undefined;
    for (const fragment of this.debris) fragment.part.Destroy();
    this.debris.clear();
  }

  update(ladder?: Instance, age = 0) {
    if (this.ladder !== ladder) {
      this.added?.Disconnect();
      this.clear();
      for (const [part, alpha] of this.hidden) if (part.Parent) part.Transparency = alpha;
      this.hidden.clear();
      this.ladder = ladder;
      if (ladder) {
        this.added = ladder.ChildAdded.Connect((child) => this.hide(child, false));
        for (const part of ladder.GetChildren()) this.hide(part, age < 1.6);
        if (!this.debris.isEmpty()) this.wreck.Parent = ladder;
      }
    }
    if (this.debris.isEmpty()) return;
    if (age > 1.6) return this.clear();
    const t = math.max(0, age - 0.1);
    for (const { part, origin, velocity, spin } of this.debris) {
      const offset = velocity.mul(t).sub(Vector3.yAxis.mul(48 * t * t));
      part.CFrame = origin.add(offset).mul(CFrame.Angles(spin.X * t, spin.Y * t, spin.Z * t));
      part.Transparency = math.clamp((age - 1.1) / 0.5, 0, 1);
    }
  }
}
