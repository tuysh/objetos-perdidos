import { Bank } from 'game/shared/appearances/road/Bank';
import { bankPrint } from './baked/BankPrint';
import { finishes } from './baked/finishes/Catalog';
import { Finish } from './Finish';
import { undergrowth } from './baked/Undergrowth';
import { Tile } from './Resources';
import { paving } from './baked/Paving';
import { quilt } from 'game/shared/appearances/road/Quilt';
import { Meadow } from 'game/shared/appearances/road/Meadow';
import { foot, roomOffset } from 'game/shared/road/Route';
import { sculptures } from './baked/Sculptures';
import { type Drawing, sculpt } from './Sculpt';

type Batch = (typeof sculptures)[number] | (typeof finishes)[number];
const batches: Batch[] = [...sculptures, ...finishes];
// Preparar los moldes unos pasos antes de ver las copias (no está en el anexo).
const FINISH_NEAR = 75;
const FINISH_FAR = 105;

function loadingRadius(batch: Batch, active: boolean) {
  if ('finish' in batch) return active ? FINISH_FAR : FINISH_NEAR;
  if (batch.path === 'Wall/Bank') return active ? 540 : 455;
  return active ? 235 : 175;
}

interface Layer {
  target: Instance;
  added?: RBXScriptConnection;
  drawings: Drawing[];
  tile?: Tile;
  finish?: Finish;
  replaced: Map<BasePart, number>;
}

function release(layer: Layer) {
  layer.added?.Disconnect();
  layer.finish?.release();
  for (const [part, alpha] of layer.replaced) if (part.Parent) part.LocalTransparencyModifier = alpha;
  for (const d of layer.drawings) {
    d.part?.Destroy();
    d.mesh.Destroy();
  }
  layer.tile?.release();
  layer.finish?.releaseImages();
}

function resolve(world: Instance, path: string, slot: number) {
  if (path === 'Grass') return world;
  if (path === 'Room') return world.FindFirstChild('Room' + slot);
  let target: Instance | undefined = world;
  for (const name of path.split('/')) target = target?.FindFirstChild(name);
  return target;
}

// Una construcción por vez y dos radios distintos para evitar recargar en los límites.
// Los clientes con permisos restringidos conservan la escena base y sus colisiones.
export class Detail {
  private readonly bank = new Bank();
  // Media resolución de la proyección ortográfica (no está en el anexo).
  private readonly print = new Tile(900, bankPrint, 255);
  private readonly leaves = new Tile(1024, undergrowth);
  private readonly road = new Tile(512, paving.asphalt);
  private readonly arrival = new Tile(512, paving.gravel);
  private readonly meadow = new Meadow();
  private readonly layers = new Map<Batch, Layer>();
  private readonly cooldown = new Map<Batch, number>();
  private readonly wanted = new Map<Batch, Instance>();
  private bed?: Instance;
  private building = false;
  private next = 0;
  private retry = 0;

  private prepare(batch: Batch, target: Instance, offset: Vector3) {
    this.building = true;
    const layer: Layer = { target, drawings: [], replaced: new Map() };
    const current = () => this.wanted.get(batch) === target && target.Parent !== undefined;
    task.defer(() => {
      const [ok, why] = pcall(() => {
        const bank = batch.path === 'Wall/Bank';
        if ('finish' in batch) {
          layer.finish = new Finish();
          layer.finish.build(batch.finish, current, layer.drawings);
          assert(current());
        } else {
          const verge =
            batch.material === Enum.Material.Grass && (batch.path === 'Chase' || batch.path === 'Wall');
          let tile: Tile | undefined;
          if (bank || verge) tile = this.leaves;
          if (batch.material === Enum.Material.Asphalt)
            tile = batch.path === 'Wall' ? this.arrival : this.road;
          const surface = tile?.acquire();
          if (surface) layer.tile = tile;
          for (const pages of batch.pages) {
            sculpt(
              pages,
              batch.material,
              offset,
              layer.drawings,
              current,
              surface,
              bank ? 'bank' : undefined,
            );
            assert(current());
          }
        }
        if (batch.path !== 'Grass' && batch.path !== 'Wall/Blades') {
          if (bank) this.bank.project();
          const mask = new Set(batch.hide.split(' '));
          const replace = (child: Instance) => {
            if (child.IsA('BasePart') && mask.has(child.Name) && !layer.replaced.has(child)) {
              if (layer.finish) {
                layer.finish.track(child);
                return;
              }
              layer.replaced.set(child, child.LocalTransparencyModifier);
              child.LocalTransparencyModifier = 1;
            }
          };
          layer.added = target.ChildAdded.Connect(replace);
          for (const child of target.GetChildren()) replace(child);
          if (!layer.finish) for (const d of layer.drawings) d.part!.Parent = target;
        }
      });
      if (ok) {
        this.layers.set(batch, layer);
      } else {
        release(layer);
        if (why === 'EditableMeshDisabled') {
          this.retry = math.huge;
        } else if (current()) {
          this.cooldown.set(batch, os.clock() + 18);
          if (!layer.finish && layer.drawings.isEmpty()) this.retry = os.clock() + 6;
        }
      }
      this.building = false;
    });
  }

  update(world: Instance, slot: number, inside: boolean, d: number, p: Vector3, now: number) {
    if (now < this.next) return;
    this.next = now + 0.16;
    if (inside) {
      const room = resolve(world, 'Room', slot);
      if (room && room !== this.bed && quilt(room, roomOffset(slot))) this.bed = room;
    }
    this.wanted.clear();
    let best: Batch | undefined,
      owner: Instance | undefined,
      nearest = math.huge,
      grass: MeshPart | undefined,
      blades: MeshPart | undefined,
      bankReady = false;
    let flatBank = this.retry === math.huge;
    const wallDistance = math.abs(p.Z - foot.Z);
    for (const batch of batches) {
      let layer = this.layers.get(batch);
      const room = batch.path === 'Room';
      const turf = batch.path === 'Grass';
      const bank = batch.path === 'Wall/Bank';
      const sprigs = batch.path === 'Wall/Blades';
      const nearestPoint = p.Max(batch.lo).Min(batch.hi);
      const range = room && inside ? 0 : turf ? 20 : sprigs ? wallDistance : p.sub(nearestPoint).Magnitude;
      const warm = inside && (batch.path === 'Wake/Car' || batch.path === 'Wake');
      // Precargar el talud antes de salir de la nube. Las matas se sitúan
      // en coordenadas locales, centradas sobre el peldaño actual.
      const radius = loadingRadius(batch, layer !== undefined);
      const near = room ? inside : (!inside && range < radius) || warm;
      const target = near ? resolve(world, batch.path, slot) : undefined;
      if (layer && (!target || target !== layer.target)) {
        release(layer);
        this.layers.delete(batch);
        layer = undefined;
      }
      if (!target) continue;
      this.wanted.set(batch, target);
      if (layer) {
        layer.finish?.update(target, p);
        if (turf) grass = layer.drawings[0].part;
        if (sprigs) blades = layer.drawings[0].part;
        if (bank) bankReady = true;
        continue;
      }
      if (now < (this.cooldown.get(batch) ?? 0)) {
        if (bank) flatBank = true;
        continue;
      }
      const rank = warm ? 70 : range;
      if (rank < nearest) {
        best = batch;
        owner = target;
        nearest = rank;
      }
    }
    if (inside) this.meadow.clear();
    else this.meadow.update(world, grass, d, p);
    const wall = !inside && wallDistance < 490 ? world.FindFirstChild('Wall') : undefined;
    const loam = !bankReady ? wall?.FindFirstChild('Bank')?.FindFirstChild('Loam') : undefined;
    this.bank.project(loam?.IsA('BasePart') ? loam : undefined, flatBank ? this.print : undefined);
    const close = wallDistance < 55 && p.Y < 456 && math.abs(p.X - foot.X) < 49;
    this.bank.update(close ? wall?.FindFirstChild('Blades') : undefined, blades, p);
    if (best && owner && !this.building && now >= this.retry) {
      this.prepare(best, owner, best.path === 'Room' ? roomOffset(slot) : Vector3.zero);
    }
  }
}
