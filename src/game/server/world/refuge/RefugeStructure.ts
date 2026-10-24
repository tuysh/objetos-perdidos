// Lo que se ve de las partes del refugio (docs/diseno-loop.md, sección 8): el anillo (postes rotos,
// Cerca o Paredes), las Puertas, las Luces fluorescentes, la Alarma, el Refuerzo y los restos de lo
// roto. Se rehace entero cada vez que cambia una parte. Solo modelos y parpadeos: el estado de las
// partes lo lleva World, que es quien usa esta clase.
import { Players } from '@rbxts/services';
import { Collection } from 'common/server/Collection';
import { skinById } from 'common/shared/Catalog';
import { Run } from 'game/server/run/Run';
import * as HardRefuge from 'game/shared/appearances/HardRefuge';
import * as RefugeLook from 'game/shared/appearances/Refuge';
import * as Config from 'game/shared/Config';
import type { RefugePartState } from 'game/shared/WorldState';

const FENCE_SEGMENTS = 32; // un hueco cada 8: 4 entradas, centradas en 0°, 90°, 180° y 270°
const WALL_SEGMENTS = 48; // un hueco cada 12
const WALL_HEIGHT = 10;
const ENTRANCES = 4;

interface Lamp {
  bulb: BasePart;
  light: PointLight;
}

// Tramo tangente al anillo en el ángulo `angle` (radianes): Z local a lo largo, X local hacia el centro.
function ringCFrame(angle: number, radius: number): CFrame {
  const center = Config.REFUGE_CENTER;
  const position = new Vector3(center.X + math.cos(angle) * radius, 0, center.Z + math.sin(angle) * radius);
  return CFrame.lookAt(position, new Vector3(center.X, 0, center.Z)).mul(CFrame.Angles(0, math.pi / 2, 0));
}

// Papel tapiz de las paredes: el cosmético del primer jugador que lo tenga puesto.
function wallpaperColor(): Color3 | undefined {
  for (const player of Players.GetPlayers()) {
    const skinId = Collection.equipped(player, 'wallpaper');
    const color = skinId !== undefined ? skinById.get(skinId)?.color : undefined;
    if (color) {
      return color;
    }
  }
  return undefined;
}

export class RefugeStructure {
  private folder?: Folder;
  private lamps: Lamp[] = [];
  private siren?: BasePart;

  // `areLightsOn` dice si las luces deben verse encendidas (compradas y con el interruptor arriba).
  constructor(
    private readonly parent: Instance,
    private readonly areLightsOn: () => boolean,
  ) {}

  build(stateOf: (partId: string) => RefugePartState | undefined) {
    this.folder?.Destroy();
    this.lamps = [];
    this.siren = undefined;
    const folder = new Instance('Folder');
    folder.Name = 'Structure';
    folder.Parent = this.parent;
    this.folder = folder;

    const owned = (partId: string) => stateOf(partId) === 'owned';
    const installed = (partId: string) => {
      const s = stateOf(partId);
      return s === 'owned' || s === 'cracked';
    };
    this.buildRing(folder, owned('Paredes'), owned('Cerca'), owned('Refuerzo'));
    for (const partId of ['Paredes', 'Cerca']) {
      if (stateOf(partId) === 'broken') {
        this.buildDebris(folder);
      }
    }
    if (owned('Puerta')) {
      this.buildDoors(folder, owned('Paredes'), owned('Cerca'));
    }
    if (owned('Luces')) {
      this.buildLamps(folder);
    }
    if (owned('Alarma')) {
      this.buildSiren(folder);
    }

    // Mejoras duras del refugio (docs/modo-dificil.md, sección 7)
    if (installed('MetalDoor')) {
      this.buildMetalDoors(folder);
    }
    if (installed('WindowBoards')) {
      this.buildWindowBoards(folder);
    }
    if (installed('StrongFence')) {
      this.buildStrongFences(folder);
    }
    if (installed('Generator')) {
      this.buildGenerator(folder);
    }

    // El hijo atraviesa la estructura (si no, se atasca en la cerca): grupo de colisión aparte.
    for (const descendant of folder.GetDescendants()) {
      if (descendant.IsA('BasePart')) {
        descendant.CollisionGroup = 'Refuge';
      }
    }
  }

  // Destello forzado de sirena de emergencia para irrupción (haya o no Alarma comprada)
  flashSirenAlways() {
    if (this.siren) {
      this.flashSiren();
      return;
    }
    const folder = this.folder;
    if (!folder) {
      return;
    }
    const center = Config.REFUGE_CENTER;
    const angle = math.rad(-60);
    const distance = Config.REFUGE_RADIUS - 3;
    const tempSiren = RefugeLook.alarm(
      new CFrame(center.X + math.cos(angle) * distance, 0, center.Z + math.sin(angle) * distance),
      folder,
    );
    task.spawn(() => {
      for (let i = 0; i < 12; i++) {
        if (!tempSiren.Parent) {
          return;
        }
        tempSiren.Color = Color3.fromRGB(255, 40, 80);
        task.wait(0.25);
        tempSiren.Color = Color3.fromRGB(255, 160, 180);
        task.wait(0.25);
      }
      tempSiren.Destroy();
    });
  }

  // Enciende o apaga los tubos según areLightsOn().
  showLights() {
    const on = this.areLightsOn();
    for (const lamp of this.lamps) {
      lamp.bulb.Material = on ? Enum.Material.Neon : Enum.Material.SmoothPlastic;
      lamp.light.Enabled = on;
    }
  }

  // La sirena destella unos segundos (si hay alarma).
  flashSiren() {
    const siren = this.siren;
    if (!siren) {
      return;
    }
    task.spawn(() => {
      for (let i = 0; i < 12; i++) {
        if (!siren.Parent) {
          return;
        }
        siren.Color = Color3.fromRGB(255, 40, 80);
        task.wait(0.25);
        siren.Color = Color3.fromRGB(255, 160, 180);
        task.wait(0.25);
      }
    });
  }

  // Anillo: paredes > cerca > postes rotos. El Refuerzo pone cruces de metal sobre los tramos.
  private buildRing(folder: Folder, walls: boolean, fence: boolean, braced: boolean) {
    const radius = Config.REFUGE_RADIUS;
    if (walls) {
      const segmentLength = (2 * math.pi * radius) / WALL_SEGMENTS + 0.3;
      const wallpaper = wallpaperColor();
      for (let i = 0; i < WALL_SEGMENTS; i++) {
        if (i % (WALL_SEGMENTS / ENTRANCES) === 0) {
          continue; // hueco de una entrada
        }
        const cf = ringCFrame((i / WALL_SEGMENTS) * 2 * math.pi, radius);
        RefugeLook.wall(cf, segmentLength, WALL_HEIGHT, folder, i % 2 === 1, wallpaper);
        if (braced && i % 3 === 0) {
          RefugeLook.brace(cf, segmentLength, WALL_HEIGHT * 0.6, folder);
        }
      }
    } else if (fence) {
      const segmentLength = (2 * math.pi * radius) / FENCE_SEGMENTS + 0.3;
      for (let i = 0; i < FENCE_SEGMENTS; i++) {
        if (i % (FENCE_SEGMENTS / ENTRANCES) === 0) {
          continue;
        }
        const cf = ringCFrame((i / FENCE_SEGMENTS) * 2 * math.pi, radius);
        RefugeLook.fence(cf, segmentLength, folder);
        if (braced && i % 2 === 0) {
          RefugeLook.brace(cf, segmentLength, 3, folder);
        }
      }
    } else {
      // Unos postes rotos e inclinados: alguien empezó una cerca y la abandonó. Con la semilla
      // de la partida, para que no cambien de lugar en cada rehacer.
      const rng = new Random(Run.seed());
      for (let i = 1; i <= 6; i++) {
        const angle = ((i + rng.NextNumber() * 0.5) / 6) * 2 * math.pi;
        const tilt = CFrame.Angles(math.rad(rng.NextInteger(-25, 25)), 0, math.rad(rng.NextInteger(-25, 25)));
        RefugeLook.brokenPost(ringCFrame(angle, radius).mul(tilt), 2 + rng.NextNumber() * 2, folder);
      }
    }
  }

  // Una parte rota deja tablas tiradas junto a las cuatro entradas.
  private buildDebris(folder: Folder) {
    for (let k = 0; k < 4; k++) {
      RefugeLook.debris(ringCFrame((k * math.pi) / 2 + 0.3, Config.REFUGE_RADIUS - 2), folder);
    }
  }

  // Puerta en las 4 entradas. Sin cerca ni paredes, marcos de puerta solos.
  private buildDoors(folder: Folder, walls: boolean, fence: boolean) {
    const center = Config.REFUGE_CENTER;
    const radius = Config.REFUGE_RADIUS;
    for (let k = 0; k < ENTRANCES; k++) {
      const angle = (k / ENTRANCES) * 2 * math.pi;
      const position = new Vector3(
        center.X + math.cos(angle) * radius,
        0,
        center.Z + math.sin(angle) * radius,
      );
      const cf = CFrame.lookAt(position, new Vector3(center.X, 0, center.Z));
      if (walls) {
        RefugeLook.entrance(cf, (2 * math.pi * radius) / WALL_SEGMENTS - 0.6, 'door', folder);
      } else if (fence) {
        RefugeLook.entrance(cf, (2 * math.pi * radius) / FENCE_SEGMENTS - 0.4, 'gate', folder);
      } else {
        RefugeLook.entrance(cf, 4, 'door', folder);
      }
    }
  }

  // Seis luces fluorescentes alrededor, que parpadean de vez en cuando.
  private buildLamps(folder: Folder) {
    const center = Config.REFUGE_CENTER;
    const distance = Config.REFUGE_RADIUS - 6;
    for (let i = 0; i < 6; i++) {
      const angle = math.rad(30 + 60 * i);
      const position = new Vector3(
        center.X + math.cos(angle) * distance,
        0,
        center.Z + math.sin(angle) * distance,
      );
      const lamp = RefugeLook.lamp(CFrame.lookAt(position, new Vector3(center.X, 0, center.Z)), folder);
      this.lamps.push(lamp);
      this.flicker(lamp);
    }
  }

  private flicker({ bulb, light }: Lamp) {
    task.spawn(() => {
      while (bulb.Parent) {
        task.wait(math.random() * 4 + 0.5);
        if (!this.areLightsOn()) {
          continue;
        }
        const blinks = math.random(1, 3);
        for (let i = 0; i < blinks; i++) {
          bulb.Transparency = 0.7;
          light.Enabled = false;
          task.wait(0.05 + math.random() * 0.1);
          bulb.Transparency = 0;
          light.Enabled = this.areLightsOn();
          task.wait(0.05 + math.random() * 0.1);
        }
      }
    });
  }

  private buildSiren(folder: Folder) {
    const center = Config.REFUGE_CENTER;
    const angle = math.rad(-60);
    const distance = Config.REFUGE_RADIUS - 3;
    this.siren = RefugeLook.alarm(
      new CFrame(center.X + math.cos(angle) * distance, 0, center.Z + math.sin(angle) * distance),
      folder,
    );
  }

  private buildMetalDoors(folder: Folder) {
    const center = Config.REFUGE_CENTER;
    const radius = Config.REFUGE_RADIUS;
    for (let k = 0; k < ENTRANCES; k++) {
      const angle = (k / ENTRANCES) * 2 * math.pi;
      const position = new Vector3(
        center.X + math.cos(angle) * radius,
        0,
        center.Z + math.sin(angle) * radius,
      );
      const cf = CFrame.lookAt(position, new Vector3(center.X, 0, center.Z));
      HardRefuge.metalDoor(cf, folder);
    }
  }

  private buildWindowBoards(folder: Folder) {
    const radius = Config.REFUGE_RADIUS;
    for (let i = 0; i < WALL_SEGMENTS; i++) {
      if (i % (WALL_SEGMENTS / ENTRANCES) === 0) {
        continue;
      }
      if (i % 2 === 1) {
        const cf = ringCFrame((i / WALL_SEGMENTS) * 2 * math.pi, radius);
        HardRefuge.windowBoards(cf, folder);
      }
    }
  }

  private buildStrongFences(folder: Folder) {
    const radius = Config.REFUGE_RADIUS;
    for (let i = 0; i < FENCE_SEGMENTS; i++) {
      if (i % (FENCE_SEGMENTS / ENTRANCES) === 0) {
        continue;
      }
      if (i % 2 === 0) {
        const cf = ringCFrame((i / FENCE_SEGMENTS) * 2 * math.pi, radius);
        HardRefuge.strongFence(cf, folder);
      }
    }
  }

  private buildGenerator(folder: Folder) {
    const center = Config.REFUGE_CENTER;
    const angle = math.rad(135);
    const distance = Config.REFUGE_RADIUS - 6;
    const position = new Vector3(
      center.X + math.cos(angle) * distance,
      0,
      center.Z + math.sin(angle) * distance,
    );
    const cf = CFrame.lookAt(position, new Vector3(center.X, 0, center.Z));
    HardRefuge.generator(cf, folder);
  }
}
