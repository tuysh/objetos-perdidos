import { Bank } from 'game/shared/appearances/road/Bank';
import { bankPrint } from './baked/BankPrint';
import { finishes } from './baked/finishes/Catalog';
import { Finish } from './Finish';
import { undergrowth } from './baked/Undergrowth';
import { Tile } from './Resources';
import { quilt } from 'game/shared/appearances/road/Quilt';
import { Meadow } from 'game/shared/appearances/road/Meadow';
import { foot, roomOffset } from 'game/shared/road/Route';
import { lip } from 'game/shared/road/Hills';
import { hills } from './baked/Hills';
import { sculptures } from './baked/Sculptures';
import { type Drawing, sculpt } from './Sculpt';

type Batch = (typeof sculptures)[number] | (typeof finishes)[number];
const field: Batch = {
  path: 'ElOtroLado/Relieve',
  material: Enum.Material.Grass,
  lo: lip,
  hi: lip,
  hide: 'Hierba',
  pages: hills,
};
// También sin plantillas FBX, la calzada conserva la misma superficie hasta la pluma.
const batches: Batch[] = [
  ...sculptures.filter((batch) => batch.material !== Enum.Material.Asphalt),
  ...finishes,
  field,
];
// Las grietas y los guardarraíles fuera del puente siguen siendo capas independientes.
const roadMasks = new Set(['Asphalt', 'Axis', 'Shoulder', 'Verge', 'Cliff', 'Cornisa']);
const roadLayers = new Set<Batch>(
  sculptures.filter((batch) => batch.hide.split(' ').some((name) => roadMasks.has(name.split('.')[0]))),
);

function replacedByImport(target: Instance, batch: Batch) {
  // En las mesas solo se importó el techo. Conservar la madera de las tablas.
  if (batch.path === 'Rest/Tables' && 'finish' in batch) return false;
  return target.FindFirstChild('FBX') !== undefined;
}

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
    d.mesh?.Destroy();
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
  private readonly meadow = new Meadow();
  private readonly layers = new Map<Batch, Layer>();
  private readonly cooldown = new Map<Batch, number>();
  private readonly wanted = new Map<Batch, Instance>();
  private bed?: Instance;
  private building = false;
  private next = 0;
  private retry = 0;

  clear() {
    this.wanted.clear();
    this.meadow.clear();
    this.bank.project();
    this.bank.update(undefined, undefined, Vector3.zero);
    for (const [, layer] of this.layers) release(layer);
    this.layers.clear();
    this.cooldown.clear();
    this.bed = undefined;
  }

  private prepare(batch: Batch, target: Instance, offset: Vector3) {
    this.building = true;
    const layer: Layer = { target, drawings: [], replaced: new Map() };
    const current = () => this.wanted.get(batch) === target && target.Parent !== undefined;
    task.defer(() => {
      const [ok, why] = pcall(() => {
        assert(current());
        const bank = batch.path === 'Wall/Bank';
        if ('finish' in batch) {
          layer.finish = new Finish();
          layer.finish.build(batch.finish, current, layer.drawings);
          assert(current());
        } else {
          const verge =
            batch.material === Enum.Material.Grass && (batch.path === 'Chase' || batch.path === 'Wall');
          let tile: Tile | undefined;
          if (bank || verge || batch === field) tile = this.leaves;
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
          // También sin FBX, el relieve solo viste la superficie de las orillas.
          mask.delete('Verge');
          mask.delete('Cliff');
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
      if (ok && current()) {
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

  update(
    world: Instance,
    slot: number,
    inside: boolean,
    d: number,
    p: Vector3,
    now: number,
    beyond = false,
    broken = false,
  ) {
    if (now < this.next) return;
    this.next = now + 0.16;
    if (inside) {
      const room = resolve(world, 'Room', slot);
      if (room && !room.FindFirstChild('FBX') && room !== this.bed && quilt(room, roomOffset(slot)))
        this.bed = room;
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
    const importedRoad = world.GetAttribute('ImportedRoad') === true;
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
      const near = batch === field ? beyond : room ? inside : (!inside && range < radius) || warm;
      const covered =
        (importedRoad && roadLayers.has(batch)) ||
        (broken && batch.path === 'Chase') ||
        (beyond && (batch.path === 'Wall/House' || batch.path === 'Wall/Yard'));
      let target = near && !covered ? resolve(world, batch.path, slot) : undefined;
      if (target && replacedByImport(target, batch)) target = undefined;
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
      const rank = batch === field ? 0 : bank ? -1 : warm ? 70 : range;
      if (rank < nearest) {
        best = batch;
        owner = target;
        nearest = rank;
      }
    }
    if (inside) this.meadow.clear();
    else this.meadow.update(world, grass, d, p, beyond);
    const wall = !inside && wallDistance < 490 ? world.FindFirstChild('Wall') : undefined;
    const loam = !bankReady ? wall?.FindFirstChild('Bank')?.FindFirstChild('Loam') : undefined;
    this.bank.project(loam?.IsA('BasePart') ? loam : undefined, flatBank ? this.print : undefined);
    const close = wallDistance < 55 && p.Y < 456 && math.abs(p.X - foot.X) < 49;
    this.bank.update(close ? wall?.FindFirstChild('Blades') : undefined, blades, p);
    if (best && owner && !this.building && now >= this.retry) {
      this.prepare(
        best,
        owner,
        best === field ? lip : best.path === 'Room' ? roomOffset(slot) : Vector3.zero,
      );
    }
  }
}
