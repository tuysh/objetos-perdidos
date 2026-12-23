// Solo se animan piezas marcadas del cuarto actual. Cada salida restaura la pose original.
import { Workspace } from '@rbxts/services';
import * as Sfx from 'common/shared/Sfx';
import type { Marks } from 'game/shared/dream/Album';
import { litSand, stop } from 'game/shared/dream/Search';
import * as Footsteps from './Footsteps';
import { ObjectCues } from './ObjectCues';
import { Observer } from './Observer';
import type { Score } from './Score';
import type { SoundHints } from './SoundHints';

const MARKS = {
  Sheet: 'Flutter',
  Fold: 'Flutter',
  Laundry: 'Draft',
  SwingShade: 'Sway',
  Watching: 'Watching',
  MilkGlass: 'Fault',
  Ripple: 'Ripple',
  Foam: 'Wave',
  Beam: 'Sweep',
  HopShadow: 'Foot',
  Walker: 'Print',
} as const;
type Mark = (typeof MARKS)[keyof typeof MARKS];
interface Detail {
  part: BasePart;
  kind: Mark;
  cf: CFrame;
  size: Vector3;
  transparency: number;
  phase: number;
  vector?: Vector3;
  offset?: CFrame;
  target?: Vector3;
  light?: SurfaceLight;
  brightness: number;
}
interface Hop {
  pose: CFrame;
  lift: number;
}
interface Mirror {
  model: Model;
  origin: CFrame;
  dir: number;
  startZ: number;
  step?: number;
}

function markFor(name: string): Mark | undefined {
  return MARKS[name as keyof typeof MARKS];
}

export class Motion {
  readonly doors: BasePart[] = [];
  private readonly cues: ObjectCues;
  private readonly parts: Detail[] = [];
  private readonly hops: { part: BasePart; index: number }[] = [];
  private readonly times = new Map<string, number>();
  private readonly canvas = new Map<number, CFrame>();
  private firstFrame?: number;
  private started = 0;
  private mirror?: Mirror;
  private lastHop?: number;
  private spot?: BasePart;
  private nextWave = 0;
  private readonly observer = new Observer();
  private removed?: RBXScriptConnection;
  private added?: RBXScriptConnection;
  private refresh?: Model;

  constructor(
    score: Score,
    private readonly hints: SoundHints,
  ) {
    this.cues = new ObjectCues(score, hints);
  }

  clear() {
    this.added?.Disconnect();
    this.added = undefined;
    this.removed?.Disconnect();
    this.removed = undefined;
    this.observer.clear();
    this.refresh = undefined;
    for (const entry of this.parts) {
      if (entry.part.Parent) {
        entry.part.CFrame = entry.cf;
        entry.part.Size = entry.size;
        entry.part.Transparency = entry.transparency;
        if (entry.light) {
          entry.light.Brightness = entry.brightness;
        }
      }
    }
    if (this.mirror?.model.Parent) {
      this.mirror.model.PivotTo(this.mirror.origin);
    }
    this.parts.clear();
    this.doors.clear();
    this.hops.clear();
    this.times.clear();
    this.canvas.clear();
    this.firstFrame = undefined;
    this.mirror = undefined;
    this.lastHop = undefined;
    this.spot = undefined;
    this.nextWave = 0;
    this.cues.clear();
  }

  enter(model: Model) {
    this.clear();
    // Un cliente con streaming puede recibir las pistas después del suelo.
    this.removed = model.DescendantRemoving.Connect((p) => this.observer.remove(p));
    this.added = model.DescendantAdded.Connect((p) => {
      if (p.IsA('BasePart')) {
        this.cues.notice(p);
        this.observer.notice(p);
      }
      const name = p.Name;
      if (
        markFor(name) ||
        name === 'Square' ||
        name === 'Sky' ||
        name === 'Reflection' ||
        name === 'Passage' ||
        name === 'SweepSpot'
      ) {
        this.refresh = model;
      }
    });
    for (const p of model.GetDescendants()) {
      if (p.IsA('BasePart')) {
        this.register(p);
      } else if (p.IsA('Model') && p.Name === 'Reflection') {
        const dir = p.GetAttribute('Reflection');
        if (typeIs(dir, 'number')) {
          this.mirror = { model: p, origin: p.GetPivot(), dir, startZ: 0 };
        }
      }
    }
    this.hops.sort((a, b) => a.index < b.index);
  }

  private register(part: BasePart) {
    this.cues.notice(part);
    this.observer.notice(part);
    if (part.Name === 'Passage') {
      this.doors.push(part);
      return;
    }
    if (part.Name === 'Square') {
      const index = part.GetAttribute('Hop');
      if (typeIs(index, 'number')) {
        this.hops.push({ part, index });
      }
      return;
    }
    if (part.Name === 'Sky') {
      const index = part.GetAttribute('Canvas');
      if (typeIs(index, 'number')) {
        this.canvas.set(index, part.CFrame);
      }
      return;
    }
    if (part.Name === 'SweepSpot') {
      this.spot = part;
      return;
    }
    const kind = markFor(part.Name);
    if (!kind) {
      return;
    }
    const n = part.GetAttribute(kind);
    if (n === undefined) {
      return;
    }
    const target = part.GetAttribute('Target');
    const offset = kind === 'Sweep' ? part.GetAttribute('RoomFrame') : n;
    const light = kind === 'Fault' ? part.FindFirstChildOfClass('SurfaceLight') : undefined;
    this.parts.push({
      part,
      kind,
      cf: part.CFrame,
      size: part.Size,
      transparency: part.Transparency,
      phase: typeIs(n, 'number') ? n : 0,
      vector: typeIs(n, 'Vector3') ? n : undefined,
      offset: typeIs(offset, 'CFrame') ? offset : undefined,
      target: typeIs(target, 'Vector3') ? target : undefined,
      light,
      brightness: light?.Brightness ?? 0,
    });
  }

  show(id: string) {
    if (id === 'Reflection' && this.mirror) {
      this.mirror.startZ = this.mirror.model.GetPivot().Position.Z - this.mirror.origin.Position.Z;
    }
    this.times.set(id, os.clock());
  }

  private sweep(target: Vector3, origin: CFrame, t: number, flags: Marks) {
    const initial = target.add(new Vector3(19 * math.sin(t * 0.81), 0, 0));
    if (!flags.Lit) {
      return initial;
    }
    const localTarget = origin.PointToObjectSpace(target);
    const index = stop(flags);
    const at = (n: number) => origin.mul(litSand(localTarget, n));
    const from = index === 0 ? initial : at(index - 1);
    const progress = this.progress(['Lit', 'Surf', 'Beacon'][index], t);
    return from.Lerp(at(index), math.min(1, progress * 2.35));
  }

  private progress(id: string, t: number) {
    const start = this.times.get(id);
    return start === undefined ? 1 : math.clamp((t - start) / 2, 0, 1);
  }

  private hop(t: number, flags: Marks, pos: Vector3): Hop | undefined {
    const n = this.hops.size();
    if (flags.Skip || n < 2) {
      return undefined;
    }
    const cycle = t / 0.78;
    const step = math.floor(cycle) % (2 * n - 2);
    const returning = step >= n - 1;
    const index = returning ? 2 * n - 2 - step : step;
    const from = this.hops[index].part;
    const to = this.hops[index + (returning ? -1 : 1)].part;
    if (this.lastHop !== index) {
      this.lastHop = index;
      if (from.Position.sub(pos).Magnitude < 37) {
        Footsteps.at(from, 'wood', 0.34, 10, 45);
      }
    }
    const a = math.clamp(((cycle % 1) - 0.64) / 0.36, 0, 1);
    const center = from.Position.Lerp(to.Position, a).add(new Vector3(0, 0.1, 0));
    return {
      pose: new CFrame(center).mul(CFrame.Angles(0, returning ? math.pi : 0, 0)),
      lift: math.sin(math.pi * a),
    };
  }

  // Empieza en el cuadro más cercano y avanza por las siete láminas.
  private portrait(t: number, pos: Vector3, count: number) {
    const first = this.canvas.get(1);
    if (count === 0 || !first || this.canvas.size() !== 7) {
      return undefined;
    }
    if (this.firstFrame === undefined) {
      this.firstFrame = math.clamp(math.round((pos.Z - first.Position.Z) / 16) + 1, 1, 7);
      this.started = t;
    }
    const age = (t - this.started) / 2.55;
    const dir = this.firstFrame > 4 ? -1 : 1;
    const frame = this.canvas.get(1 + ((this.firstFrame - 1 + dir * math.floor(age)) % 7));
    const f = age % 1;
    if (!frame || f > 0.89) {
      return undefined;
    }
    const x = dir * frame.RightVector.Z * (f / 0.89 - 0.5) * 2.33;
    return frame.mul(new CFrame(x, -0.06, -0.14));
  }

  private reflect(t: number, pos: Vector3, flags: Marks) {
    const mirror = this.mirror;
    if (!mirror?.model.Parent) {
      return;
    }
    let z = math.clamp(pos.Z - mirror.origin.Position.Z, -4, 4);
    let y = 0;
    if (flags.Reflection) {
      const a = this.progress('Reflection', t);
      z = mirror.startZ * (1 - a) + mirror.dir * 14 * a;
      const step = math.floor(5 * a);
      y = 0.15 * math.abs(math.sin(a * 5 * math.pi));
      if (step < 5 && step !== mirror.step) {
        mirror.step = step;
        const head = mirror.model.FindFirstChild('Head');
        if (head?.IsA('BasePart')) {
          if (step === 0) {
            this.hints.show(head, 'Reflection');
          }
          Footsteps.at(head, 'glass', 0.36, 10, 39);
        }
      }
    }
    mirror.model.PivotTo(mirror.origin.add(new Vector3(0, y, z)));
  }

  update(t: number, pos: Vector3, flags: Marks, count: number, camera = false) {
    if (this.refresh) {
      this.enter(this.refresh);
    }
    const face = pos.add(new Vector3(0, 1.42, 0));
    const view = Workspace.CurrentCamera?.CFrame.Position ?? face;
    this.observer.update(t, view, camera ? view : face);
    const painting = this.portrait(t, pos, count);
    const feet = this.hop(t, flags, pos);
    this.cues.listen(t, pos);
    this.reflect(t, pos, flags);
    let crest: BasePart | undefined;
    let waveRange = 36;
    for (const entry of this.parts) {
      const { part: p, kind, phase: n, cf, vector } = entry;
      if (!p.Parent) {
        continue;
      }
      if (kind === 'Print' && vector) {
        p.Transparency = painting ? 0 : 1;
        if (painting) {
          const swing = 0.34 * vector.Z * math.sin(6 * t);
          p.CFrame = painting.mul(new CFrame(vector.X, vector.Y, 0)).mul(CFrame.Angles(0, 0, swing));
        }
      } else if (kind === 'Foot' && entry.offset) {
        p.Transparency = feet ? entry.transparency + 0.43 * feet.lift : 1;
        if (feet) {
          p.CFrame = feet.pose.mul(entry.offset);
        }
      } else if (kind === 'Flutter') {
        p.CFrame = cf.mul(new CFrame(0, 0, 0.14 * math.sin(1.7 * t + 0.64 * n)));
      } else if (kind === 'Draft') {
        p.CFrame = cf.mul(new CFrame(0.13 * math.sin(1.7 * t + n), 0, 0.18 * math.sin(2.3 * t + n)));
      } else if (kind === 'Fault' && entry.light) {
        entry.light.Brightness = entry.brightness * (1 - 0.91 * math.max(0, math.sin(t * 0.55)) ** 38);
      } else if (kind === 'Ripple') {
        p.CFrame = cf.mul(new CFrame(0, 0.43 * math.sin(1.61 * t + 0.64 * n), 0));
      } else if (kind === 'Wave') {
        const swell = math.sin(0.87 * t + 0.21 * n);
        p.CFrame = cf.mul(new CFrame(2.87 * swell, 0, 0));
        if (t >= this.nextWave && swell > 0.89) {
          const d = cf.Position.sub(pos).Magnitude;
          if (d < waveRange) {
            crest = p;
            waveRange = d;
          }
        }
      } else if (kind === 'Watching') {
        p.Transparency = cf.Position.sub(pos).Magnitude < 54 ? 1 : 0;
      } else if (kind === 'Sway') {
        const distance = flags.Swing ? -14 * this.progress('Swing', t) : math.sin(t * 1.77) * 3.5;
        p.CFrame = cf.mul(new CFrame(0, 0, distance));
      } else if (kind === 'Sweep' && vector && entry.target && entry.offset) {
        const target = this.sweep(entry.target, entry.offset, t, flags);
        p.Size = new Vector3(2.57, 2.57, target.sub(vector).Magnitude);
        p.CFrame = CFrame.lookAt(target.add(vector).div(2), target);
        if (this.spot) {
          this.spot.Position = target.sub(new Vector3(0, 0.1, 0));
        }
      }
    }
    if (crest) {
      this.nextWave = t + 4.6;
      Sfx.at(crest, 'splash', { volume: 0.16, speed: 0.36, vary: 0.12, minDistance: 13, maxDistance: 56 });
    }
  }
}
