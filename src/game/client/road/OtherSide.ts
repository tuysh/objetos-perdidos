import { Workspace } from '@rbxts/services';
import { horizon, origin, simplifiedCity } from 'game/shared/appearances/road/Basin';
import { countryside, Footprints } from 'game/shared/appearances/road/Countryside';
import { block, model } from 'game/shared/appearances/road/Parts';
import { hill, inSight, metre, survey } from 'game/shared/road/Hills';
import { city } from './baked/City';
import { type Drawing, sculpt } from './Sculpt';
import { Reveal } from './Mist';
import { Vigilia } from './Vigilia';

interface CityBuild {
  started: number;
  native: boolean;
}

class City {
  private drawings: Drawing[] = [];
  private basin?: Model;
  private cover?: Model;
  private job?: CityBuild;

  private current(job: CityBuild) {
    return this.job === job && this.basin === undefined;
  }

  private native(job: CityBuild) {
    if (job.native || !this.current(job)) return;
    job.native = true;
    const active = () => this.current(job);
    task.defer(() => {
      if (!active()) return;
      const fallback = simplifiedCity(active);
      if (!fallback) return;
      horizon(fallback);
      this.basin = fallback;
    });
  }

  private asyncBuild() {
    const job = { started: os.clock(), native: false };
    this.job = job;
    const active = () => this.current(job);
    task.defer(() => {
      const drawings: Drawing[] = [];
      const [ok] = pcall(() => {
        for (const pages of city) {
          if (!active()) return;
          sculpt(pages, Enum.Material.SmoothPlastic, origin, drawings, active);
          task.wait();
        }
      });
      if (!active() || !ok) {
        for (const d of drawings) {
          d.part?.Destroy();
          d.mesh?.Destroy();
        }
        if (active()) this.native(job);
        return;
      }
      const group = model(undefined, 'Ciudad hundida');
      for (const d of drawings) {
        d.part!.CastShadow = false;
        d.part!.Parent = group;
      }
      horizon(group);
      this.drawings = drawings;
      this.basin = group;
    });
  }

  update(parent: Model, x: number) {
    if (!this.basin && x >= 120) {
      if (!this.job) this.asyncBuild();
      // Preparar la alternativa antes de coronar la loma si el dispositivo
      // sigue convirtiendo mallas. Gana la primera ciudad completa.
      // Márgenes de carga en metros y segundos (no están en el anexo).
      const job = this.job;
      if (job && (x >= 300 || (x >= 255 && os.clock() - job.started > 2))) this.native(job);
    }
    // La última loma aún ocupa todo el encuadre al pasar por x=285.
    const target = x > 308 ? parent : undefined;
    if (target && !this.basin) {
      // Un salto directo al borde también tiene suelo mientras se monta la ciudad.
      if (!this.cover) {
        this.cover = model(undefined, 'Horizonte');
        horizon(this.cover);
        this.cover.Parent = target;
      }
      return;
    }
    if (this.cover) {
      this.cover.Destroy();
      this.cover = undefined;
    }
    if (this.basin && this.basin.Parent !== target) this.basin.Parent = target;
  }

  clear() {
    this.job = undefined;
    this.cover?.Destroy();
    this.cover = undefined;
    this.basin?.Destroy();
    this.basin = undefined;
    for (const d of this.drawings) d.mesh?.Destroy();
    this.drawings = [];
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
