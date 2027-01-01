import { Workspace } from '@rbxts/services';
import { horizon, origin, simplifiedCity } from 'game/shared/appearances/road/Basin';
import { countryside, Footprints } from 'game/shared/appearances/road/Countryside';
import { block, model } from 'game/shared/appearances/road/Parts';
import { hill, inSight, metre, survey } from 'game/shared/road/Hills';
import { city } from './baked/City';
import { type Drawing, sculpt } from './Sculpt';
import { Reveal } from './Mist';
import { Vigilia } from './Vigilia';

class City {
  private drawings: Drawing[] = [];
  private basin?: Model;
  private loading = false;

  private asyncBuild() {
    this.loading = true;
    const current = this.drawings;
    const active = () => current === this.drawings;
    task.defer(() => {
      const [ok] = pcall(() => {
        for (const pages of city) {
          if (!active()) return;
          sculpt(pages, Enum.Material.SmoothPlastic, origin, current, active);
          task.wait();
        }
      });
      if (!active() || !ok) {
        for (const d of current) {
          d.part?.Destroy();
          d.mesh?.Destroy();
        }
        current.clear();
        if (!active()) return;
        const fallback = simplifiedCity(active);
        if (!active()) return;
        this.basin = fallback;
      } else {
        const group = model(undefined, 'Ciudad hundida');
        for (const d of current) {
          d.part!.CastShadow = false;
          d.part!.Parent = group;
        }
        this.basin = group;
      }
      if (this.basin) horizon(this.basin);
      this.loading = false;
    });
  }

  update(parent: Model, x: number) {
    if (x >= 120 && !this.basin && !this.loading) this.asyncBuild();
    // La última loma aún ocupa todo el encuadre al pasar por x=285.
    const target = x > 308 ? parent : undefined;
    if (this.basin && this.basin.Parent !== target) this.basin.Parent = target;
  }

  clear() {
    this.basin?.Destroy();
    this.basin = undefined;
    if (!this.loading) for (const d of this.drawings) d.mesh?.Destroy();
    this.drawings = [];
    this.loading = false;
  }
}

// El mismo peldaño pertenece a los dos mapas. La geometría que asoma sobre
// el borde, la aparición y el final cambian para un solo participante.
export class OtherSide {
  private readonly walker = new Vigilia();
  private readonly oldPorch = new Reveal(new Set(['House', 'Yard', 'Meadow']));
  private readonly city = new City();
  private country?: Model;
  private print?: Footprints;
  private mask?: Part;
  private ground?: Instance;
  private added?: RBXScriptConnection;

  private floor(ground?: Instance) {
    if (ground === this.ground) return;
    this.added?.Disconnect();
    if (this.ground)
      for (const part of this.ground.GetChildren()) if (part.IsA('BasePart')) part.Transparency = 1;
    this.ground = ground;
    if (!ground) return;
    const show = (p: Instance) => {
      if (p.IsA('BasePart')) p.Transparency = 0;
    };
    this.added = ground.ChildAdded.Connect(show);
    // La sustitución empieza todavía a mitad del muro. Distribuir las
    // losas entre fotogramas sin interrumpir el balanceo.
    task.defer(() => {
      let start = os.clock();
      for (const part of ground.GetChildren()) {
        if (ground !== this.ground) return;
        if (part.Parent === ground) show(part);
        if (os.clock() - start > 0.003) {
          task.wait();
          start = os.clock();
        }
      }
    });
  }

  update(world: Instance, active: boolean, pos: Vector3, overlookAt?: number) {
    this.oldPorch.update(active ? world.FindFirstChild('Wall') : undefined);
    this.floor(active ? world.FindFirstChild('ElOtroLado')?.FindFirstChild('Relieve') : undefined);
    if (!active) {
      if (!this.country) return;
      this.city.clear();
      this.walker.clear();
      this.print?.clear();
      this.country.Destroy();
      this.country = undefined;
      this.print = undefined;
      this.mask = undefined;
      return;
    }
    if (!this.country) {
      const scene = model(undefined, 'Pradera');
      this.country = scene;
      this.mask = block(
        scene,
        'Censura',
        new CFrame(hill(0, 161, 2.31)),
        new Vector3(1.95, 4.85, 0.012).mul(metre),
        Color3.fromRGB(1, 1, 2),
      );
      this.mask.CastShadow = false;
      scene.Parent = Workspace;
      task.defer(() => {
        if (this.country === scene) countryside(scene);
      });
    }
    const { x, y } = survey(pos);
    this.mask!.Transparency = inSight(x, y) ? 0 : 1;
    this.print ??= new Footprints();
    this.print.update(this.country, pos);
    this.city.update(this.country, x);
    this.walker.update(
      this.country,
      x,
      overlookAt === undefined ? undefined : Workspace.GetServerTimeNow() - overlookAt,
    );
  }
}
