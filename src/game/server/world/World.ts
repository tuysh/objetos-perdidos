// El refugio (docs/diseno-loop.md, sección 8): el campamento, la mesa de Sol y las PARTES que se
// compran. Las partes son del servidor: cualquiera las compra (Shop) y protegen a todos.
//   estado de una parte: sin estado (no comprada) | "owned" | "broken" (el hijo la rompió) |
//   "stolen" (Robo del hijo: está tirada en el campo; traerla al refugio la devuelve gratis)
// Las piezas: refuge/Camp (lo fijo), refuge/RefugeStructure (lo que se ve de las partes),
// refuge/SolTable (entregar, nota, álbum, bote). Aquí van el estado, las luces, la alarma, las
// partes robadas y el teléfono y el interruptor de la mesa.
// Lo usan Shop, Creature, Endings, las cartas del mazo y los NPC.
//
// Atributos de workspace: Part_<id> (sin valor = no la tienen) · Lights (encendidas)
import { PhysicsService, Players, Workspace } from '@rbxts/services';
import { Collection } from 'common/server/Collection';
import * as Sfx from 'common/shared/Sfx';
import { Signal } from 'common/shared/Signal';
import { Run } from 'game/server/run/Run';
import * as RefugeLook from 'game/shared/appearances/Refuge';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { WorldCopy } from 'game/shared/story/WorldCopy';
import { type RefugePartState, readPlayer, writePlayer, writeWorld } from 'game/shared/WorldState';
import { buildCamp, buildStations } from './refuge/Camp';
import { addPrompt } from './refuge/RefugeKit';
import { RefugeStructure } from './refuge/RefugeStructure';
import { buildSolTable } from './refuge/SolTable';

const Copy = WorldCopy.refuge;
const CARRY_CHECK_INTERVAL = 0.5;

function partDefinition(partId: string): Config.RefugePartDefinition | undefined {
  return Config.REFUGE_PARTS[partId as Config.RefugePartId] as Config.RefugePartDefinition | undefined;
}

// Grupos de colisión: el hijo ("Creature") atraviesa la estructura del refugio ("Refuge").
function setupCollisionGroups() {
  for (const name of ['Refuge', 'Creature']) {
    if (!PhysicsService.IsCollisionGroupRegistered(name)) {
      PhysicsService.RegisterCollisionGroup(name);
    }
  }
  PhysicsService.CollisionGroupSetCollidable('Refuge', 'Creature', false);
}

export class RefugeWorld {
  // Cambió el estado de una parte (su id) o las luces ("Lights").
  readonly changed = new Signal<[id: string]>();
  // Alguien leyó la nota del día (petición del visitante: no leerla un día).
  readonly noteRead = new Signal<[player: Player]>();
  // Alguien entregó un objeto a Sol (deliveryNumber = número de entrega, desde 1).
  readonly delivered = new Signal<[player: Player, id: string, deliveryNumber: number]>();

  // La mesa de Sol (dónde va cada cosa encima); la Mesa para tres y el Final 2 ponen cosas ahí.
  solTable?: RefugeLook.SolTable;
  // El cajón de venta: Shop le pone el prompt (se crea en start).
  sellBin!: BasePart;

  // Gancho para bloquear el encendido de luces durante apagones (Blackout)
  public lightsLocked?: () => boolean;

  private readonly parts = new Map<string, RefugePartState>();
  private lightsSwitch = true; // el interruptor de la mesa
  private readonly stolenModels = new Map<string, Model>(); // partes robadas tiradas en el campo
  private structure?: RefugeStructure;
  private phonePart?: BasePart;

  // Estado de las partes -----------------------------------------------------------------

  // La parte protege ahora (comprada y en su lugar, o agrietada).
  has(partId: string): boolean {
    const state = this.parts.get(partId);
    return state === 'owned' || state === 'cracked';
  }

  partState(partId: string): RefugePartState | undefined {
    return this.parts.get(partId);
  }

  // Partes básicas que no protegen ahora (faltan, rotas o robadas). 0 = refugio completo.
  missingBasic(): number {
    return Config.REFUGE_PART_ORDER.filter(
      (partId) => Config.REFUGE_PARTS[partId].basic && !this.has(partId),
    ).size();
  }

  isComplete(): boolean {
    return this.missingBasic() === 0;
  }

  lightsOn(): boolean {
    if (this.lightsLocked?.() === true) {
      return false;
    }
    return this.has('Luces') && this.lightsSwitch;
  }

  repairCost(partId: string): number {
    const definition = partDefinition(partId);
    const mult = Run.isHard() ? Config.HardMode.CRACK_REPAIR_COST : Config.REPAIR_COST;
    return definition ? math.ceil(definition.cost * mult) : 0;
  }

  // Shop ya cobró.
  addPart(partId: string) {
    if (partDefinition(partId) && !this.parts.has(partId)) {
      this.setState(partId, 'owned');
    }
  }

  crack(partId: string) {
    if (this.parts.get(partId) === 'owned') {
      this.setState(partId, 'cracked');
    }
  }

  repair(partId: string) {
    const state = this.parts.get(partId);
    if (state !== 'broken' && state !== 'stolen' && state !== 'cracked') {
      return;
    }
    this.removeStolenModel(partId);
    this.setState(partId, 'owned');
  }

  // El hijo rompió una parte (Creature, Noche 10+).
  breakPart(partId: string) {
    if (this.parts.get(partId) === 'owned') {
      this.setState(partId, 'broken');
    }
  }

  // Partes que el hijo puede romper ahora (en su lugar). El Refuerzo y las partes duras no se rompen.
  breakable(): string[] {
    return Config.REFUGE_PART_ORDER.filter(
      (partId) => partId !== 'Refuerzo' && !Config.HARD_PART_ORDER.includes(partId) && this.has(partId),
    );
  }

  // Robo del hijo: la parte queda tirada en el campo en `position`, marcada en el mapa.
  steal(partId: string, position: Vector3): boolean {
    if (this.parts.get(partId) !== 'owned') {
      return false;
    }
    const partName = Config.REFUGE_PARTS[partId as Config.RefugePartId].name;
    const model = new Instance('Model');
    model.Name = `Robado_${partId}`;
    const hit = RefugeLook.stolenPart(
      partId,
      new CFrame(position).mul(CFrame.Angles(0, math.random() * 6, 0)),
      model,
    );
    model.Parent = Workspace;
    this.stolenModels.set(partId, model);

    const prompt = new Instance('ProximityPrompt');
    prompt.ActionText = Copy.stolenTake;
    prompt.ObjectText = partName;
    prompt.HoldDuration = 1;
    prompt.MaxActivationDistance = 10;
    prompt.RequiresLineOfSight = false;
    prompt.Parent = hit;
    prompt.Triggered.Connect((player) => {
      if (readPlayer(player, 'CarryPart') !== undefined || !model.Parent) {
        return;
      }
      writePlayer(player, 'CarryPart', partId); // carryTick la devuelve al llegar al refugio
      model.Destroy();
      this.stolenModels.delete(partId);
      Remotes.Notify.fireClient(player, Copy.stolenCarry);
    });

    this.setState(partId, 'stolen');
    Remotes.Marker.fireAll({
      key: `stolen_${partId}`,
      position: position.add(new Vector3(0, 2, 0)),
      label: partName,
    });
    return true;
  }

  // Si nadie la trajo antes de la noche, se queda "robada": se repara pagando (Shop).
  stolenParts(): string[] {
    const stolen: string[] = [];
    for (const [partId, state] of this.parts) {
      if (state === 'stolen') {
        stolen.push(partId);
      }
    }
    return stolen;
  }

  // Luces y alarma -----------------------------------------------------------------------

  setLights(on: boolean) {
    if (this.lightsLocked?.() === true && on) {
      return;
    }
    this.lightsSwitch = on;
    writeWorld('Lights', this.lightsOn());
    this.structure?.showLights();
    this.changed.fire('Lights');
  }

  // Destello forzado de sirena de emergencia (haya o no Alarma comprada)
  flashSirenAlways() {
    this.structure?.flashSirenAlways();
  }

  // Hace sonar la alarma (si está comprada). Devuelve true si sonó.
  alarm(text: string): boolean {
    if (!this.has('Alarma')) {
      return false;
    }
    Remotes.Alarm.fireAll(text);
    this.structure?.flashSiren();
    return true;
  }

  // Teléfono de la mesa (suena en la Llamada de las 3:17).
  phone(): BasePart | undefined {
    return this.phonePart;
  }

  // Partida nueva: el refugio vuelve a los postes rotos.
  reset() {
    for (const [partId] of this.stolenModels) {
      this.removeStolenModel(partId);
    }
    for (const partId of Config.ALL_PART_ORDER) {
      this.parts.delete(partId);
      writeWorld(`Part_${partId}`, undefined);
    }
    // Nadie sigue cargando una parte de la partida anterior
    for (const player of Players.GetPlayers()) {
      writePlayer(player, 'CarryPart', undefined);
    }
    this.rebuild();
    this.setLights(true);
  }

  start() {
    setupCollisionGroups();
    const folder = new Instance('Folder');
    folder.Name = 'Refuge';
    folder.Parent = Workspace;

    buildCamp(folder);
    this.sellBin = buildStations(folder);
    const solTable = buildSolTable(this, folder);
    this.solTable = solTable;
    this.buildPhoneAndSwitch(solTable, folder);

    writeWorld('Lights', false);
    this.structure = new RefugeStructure(folder, () => this.lightsOn());
    this.rebuild();

    Collection.loaded.connect(() => {
      if (this.has('Paredes')) {
        this.rebuild(); // el papel tapiz depende de lo equipado
      }
    });
    task.spawn(() => {
      while (true) {
        task.wait(CARRY_CHECK_INTERVAL);
        this.returnCarriedParts();
      }
    });
    Run.restarted.connect(() => this.reset());
  }

  // Por dentro ---------------------------------------------------------------------------

  private setState(partId: string, state: RefugePartState) {
    this.parts.set(partId, state);
    writeWorld(`Part_${partId}`, state);
    writeWorld('Lights', this.lightsOn());
    this.rebuild();
    this.changed.fire(partId);
  }

  private rebuild() {
    if (!this.structure) {
      return; // antes de start
    }
    this.structure.build((partId) => this.parts.get(partId));
    if (this.has('Luces')) {
      this.setLights(this.lightsSwitch);
    }
  }

  private removeStolenModel(partId: string) {
    this.stolenModels.get(partId)?.Destroy();
    this.stolenModels.delete(partId);
    Remotes.Marker.fireAll({ key: `stolen_${partId}` });
  }

  // Quien trae una parte robada al refugio la devuelve.
  private returnCarriedParts() {
    for (const player of Players.GetPlayers()) {
      const partId = readPlayer(player, 'CarryPart');
      const root = player.Character?.FindFirstChild('HumanoidRootPart') as BasePart | undefined;
      if (partId === undefined || !root || !Config.isInRefuge(root.Position)) {
        continue;
      }
      writePlayer(player, 'CarryPart', undefined);
      this.repair(partId);
      Remotes.Notify.fireAll(
        Copy.stolenBack(player.DisplayName, Config.REFUGE_PARTS[partId as Config.RefugePartId].name),
      );
    }
  }

  // El teléfono (lo usa la Llamada) y el interruptor de las luces, sobre la mesa de Sol.
  private buildPhoneAndSwitch(solTable: RefugeLook.SolTable, folder: Folder) {
    this.phonePart = RefugeLook.phone(solTable.phone, folder);

    const switchKey = RefugeLook.lightSwitch(solTable.lightSwitch, folder);
    const prompt = addPrompt(switchKey, Copy.lightsOff, () => {
      if (!this.has('Luces') || this.lightsLocked?.() === true) {
        return;
      }
      this.setLights(!this.lightsSwitch);
      Sfx.at(switchKey, 'switch', { volume: 0.8, maxDistance: 30 });
      if (this.lightsSwitch) {
        Sfx.at(switchKey, 'lamp.buzz', { volume: 0.6, maxDistance: 60 });
      }
    });
    this.changed.connect(() => {
      prompt.ActionText = this.lightsSwitch ? Copy.lightsOff : Copy.lightsOn;
      switchKey.Color = this.lightsOn() ? Color3.fromRGB(255, 230, 140) : Color3.fromRGB(90, 80, 90);
    });
  }
}

export const World = new RefugeWorld();
