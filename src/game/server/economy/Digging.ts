// Excavación, objetos y piedad (docs/diseno-loop.md, secciones 7 y 8). Esta es la puerta del
// sistema; las piezas están en economy/digging/:
//   · Cavar: cada golpe de pala agranda el hoyo (DigHole); al DIG_HITS-ésimo se resuelve qué sale.
//     Un mismo sitio no se cava dos veces en el día (salvo un lugar especial, como el Lugar verde).
//   · Un hoyo cualquiera tira la tabla: nada / común / poco común / raro. Los primeros
//     FIRST_HOLES_SAFE hoyos vacíos de la partida dan un común (aprender "tres golpes = algo").
//   · Spots ocultos y puntos brillantes del día (DaySpots); objetos sueltos (LooseItems).
//   · El lugar del destello (LostSpot): cavar ahí da el objeto perdido seguro. Además cada hoyo y
//     cada brillo tiran la piedad (Run.pityHole / pityFlash) y pueden sacar uno en cualquier lado.
//   · Un objeto perdido encontrado se CARGA (PlayerData.carry) y se entrega a Sol en la mesa (World).
//   · El detector (Detector) y los destellos de noche (Beacons).
// Lo usan Companion (sueltos y olfato), Death (forget), Liminal, los NPC y las cartas del mazo.
// Cómo se ven la pala, el hoyo y los objetos: appearances/Dig y appearances/Items.
import { Players, StarterPack, Workspace } from '@rbxts/services';
import { Collection } from 'common/server/Collection';
import * as Sfx from 'common/shared/Sfx';
import { Signal } from 'common/shared/Signal';
import { DayNight } from 'game/server/cycle/DayNight';
import { PlayerData } from 'game/server/run/PlayerData';
import { Run } from 'game/server/run/Run';
import * as DigLook from 'game/shared/appearances/Dig';
import * as ItemsLook from 'game/shared/appearances/Items';
import * as Config from 'game/shared/Config';
import * as Ground from 'game/shared/Ground';
import { Remotes } from 'game/shared/Remotes';
import { SystemLines as Lines } from 'game/shared/story/SystemLines';
import { writeCharacter } from 'game/shared/WorldState';
import { Beacons, type FlashOptions } from './digging/Beacons';
import { DaySpots, type FoundTier } from './digging/DaySpots';
import { Detector } from './digging/Detector';
import { DigHole } from './digging/DigHole';
import {
  flatDistance,
  glintFolder,
  holeFolder,
  livingRoot,
  randomFieldPoint,
  withNightPrice,
} from './digging/Field';
import * as LooseItems from './digging/LooseItems';
import { LostSpot } from './digging/LostSpot';

const SHOVEL_NAME = 'Pala';
const DUG_RADIUS = 4; // no se cava dos veces en el mismo sitio el mismo día
const NEW_HOLE_DISTANCE = 3; // moverse más que esto empieza otro hoyo
const DIG_COLLECTIBLE_CHANCE = 0.03;
const LATE_JOIN_MAP_DELAY = 2;

// Un lugar que se cava distinto (el Lugar verde): pide otros golpes y decide él qué sale.
interface SpecialSpot {
  position: Vector3;
  radius: number;
  hits: number;
  onDug: (player: Player, at: Vector3) => void;
}

// Pala nivel 4: SHOVEL_RARE_BONUS pasa de "nada" a "raro".
function rareBonus(player: Player): number {
  return PlayerData.level(player, 'Shovel') >= 4 ? Config.SHOVEL_RARE_BONUS : 0;
}

// Lo que sale de algo que nunca está vacío (un punto brillante): la tabla sin "nada".
function rollFoundTier(player: Player): FoundTier {
  const odds = Config.DIG_TABLE;
  const rare = odds.rare + rareBonus(player);
  const roll = math.random() * (odds.common + odds.uncommon + rare);
  if (roll < odds.common) {
    return 'common';
  }
  return roll < odds.common + odds.uncommon ? 'uncommon' : 'rare';
}

// Lo que sale de un hoyo cualquiera: undefined = nada.
function rollHoleTier(player: Player): FoundTier | undefined {
  const odds = Config.DIG_TABLE;
  const bonus = rareBonus(player);
  const nothing = odds.nothing - bonus;
  const total = nothing + odds.common + odds.uncommon + odds.rare + bonus;
  return math.random() * total < nothing ? undefined : rollFoundTier(player);
}

// El suelo justo frente al jugador (posición y normal).
function groundInFront(root: BasePart): RaycastResult | undefined {
  const origin = root.Position.add(root.CFrame.LookVector.mul(3));
  return Workspace.Raycast(
    origin,
    new Vector3(0, -12, 0),
    Ground.raycastParams(),
  );
}

class DiggingSystem {
  // Se encontró un objeto perdido nuevo. source: "hoyo" | "brillo" | "destello" | el evento que lo dio
  readonly lostFound = new Signal<
    [
      player: Player,
      lostId: string,
      source: string,
    ]
  >();
  // Un golpe de pala (La pala del cobertizo, el Lugar verde, Los Otros miran)
  readonly dug = new Signal<
    [
      player: Player,
      position: Vector3,
      hits: number,
    ]
  >();

  private readonly spots = new DaySpots();
  private readonly lostItemSpot = new LostSpot();
  private readonly beacons = new Beacons(this.lostItemSpot);
  private readonly detector = new Detector(this.spots, this.lostItemSpot);
  private readonly specials = new Map<string, SpecialSpot>();
  private readonly holes = new Map<Player, DigHole>(); // el hoyo a medias de cada jugador
  private readonly lastDigAt = new Map<Player, number>();
  private dugToday: Vector3[] = []; // hoyos terminados hoy (también salen en el mapa)

  start() {
    this.giveShovels();
    DayNight.dayStarted.connect(() => {
      return this.startDay();
    });
    DayNight.nightStarted.connect(() => {
      task.spawn(() => {
        return this.beacons.runNight();
      });
      this.addLoose(Config.NIGHT_LOOSE_ITEMS); // de noche lo suelto vale más: salir paga
    });
    Run.looped.connect(() => {
      return this.lostItemSpot.pickNew();
    });
    Run.restarted.connect(() => {
      return this.lostItemSpot.reset();
    });
    // Un objeto volvió a esconderse (un bulto perdido) y no había lugar marcado: marcar uno
    Run.changed.connect((key) => {
      if (
        key === 'lost' &&
        !this.lostItemSpot.current &&
        Run.freeLost().size() > 0
      ) {
        this.lostItemSpot.pickNew();
      }
    });

    Remotes.Dig.onServer((player) => {
      return this.onDig(player);
    }); // no lleva datos: se ignora lo que mande

    Players.PlayerAdded.Connect((player) => {
      task.delay(LATE_JOIN_MAP_DELAY, () => {
        return Remotes.MapDug.fireClient(player, this.dugToday);
      }); // el mapa de quien llega tarde
    });
    Players.PlayerRemoving.Connect((player) => {
      this.lastDigAt.delete(player);
      this.detector.forget(player);
      this.forget(player);
    });
    this.detector.start();
  }

  // --- Para los demás sistemas ---------------------------------------------------------

  // Lugar que señalan los destellos (undefined si no queda nada por encontrar).
  lostSpot(): Vector3 | undefined {
    return this.lostItemSpot.position();
  }

  // Da al jugador un objeto perdido nuevo (de los libres). Devuelve su id, o undefined si no queda.
  grantLost(player: Player, at: Vector3, source: string): string | undefined {
    const free = Run.freeLost();
    if (free.size() === 0) {
      return undefined;
    }
    const id = free[math.random(0, free.size() - 1)];
    Run.setLost(id, 'carried');
    Run.onLostFound();
    PlayerData.carry(player, id);
    const item = Config.getLostItem(id)!; // freeLost solo da ids de LOST_ITEMS
    DigLook.reveal(ItemsLook.build(id, new CFrame(at), 1.6), at, holeFolder);
    Sfx.at(at, 'dig.reveal', {
      volume: 1,
      maxDistance: 90,
    });
    Remotes.DigResult.fireClient(player, {
      kind: 'lost',
      name: item.name,
      desc: item.desc,
    });
    Remotes.Notify.fireAll(Lines.lostFound(player.DisplayName, item.name));
    this.lostItemSpot.pickNew();
    this.lostFound.fire(player, id, source);
    return id;
  }

  // Mete un objeto de esa rareza en la bolsa y, con `at`, lo muestra saliendo del hoyo. false si la bolsa está llena.
  giveItem(player: Player, tier: Config.ItemTier, at?: Vector3): boolean {
    const item = withNightPrice(Config.rollItem(tier));
    if (!PlayerData.addToBag(player, item)) {
      Remotes.DigResult.fireClient(player, {
        kind: 'bagfull',
      });
      return false;
    }
    if (at) {
      DigLook.reveal(
        ItemsLook.build(item.id, new CFrame(at), 1.6),
        at,
        holeFolder,
      );
      Sfx.at(at, 'dig.reveal', {
        volume: 0.8,
        maxDistance: 70,
      });
    }
    Remotes.DigResult.fireClient(player, {
      kind: 'common',
      name: item.name,
      value: item.value,
      tier,
    });
    return true;
  }

  makeLoose(position: Vector3, tier?: Config.ItemTier, itemId?: string): Model {
    return LooseItems.makeLoose(position, tier, itemId);
  }

  pickLoose(player: Player, model: Model): boolean {
    return LooseItems.pickLoose(player, model);
  }

  nearestLoose(position: Vector3, range: number): Model | undefined {
    return LooseItems.nearestLoose(position, range);
  }

  // Los eventos agregan cosas al día ya generado (Estática: más brillos; Lluvia: más sueltos).
  addGlints(count: number) {
    for (let i = 0; i < count; i++) {
      this.spots.addGlint(randomFieldPoint());
    }
  }

  addLoose(count: number) {
    for (let i = 0; i < count; i++) {
      LooseItems.makeLoose(randomFieldPoint());
    }
  }

  addSpecial(
    key: string,
    position: Vector3,
    radius: number,
    hits: number,
    onDug: (player: Player, at: Vector3) => void,
  ) {
    this.specials.set(key, {
      position,
      radius,
      hits,
      onDug,
    });
  }

  removeSpecial(key: string) {
    this.specials.delete(key);
  }

  beaconError(player: Player): number {
    return this.beacons.errorFor(player);
  }

  flash(player: Player, options?: FlashOptions) {
    this.beacons.flash(player, options);
  }

  // Al morir: el hoyo a medias queda en el suelo.
  forget(player: Player) {
    this.holes.get(player)?.leave();
    this.holes.delete(player);
  }

  // El spot oculto sin cavar más cercano dentro de `range` (olfato de Eco).
  nearestCommon(position: Vector3, range: number): Vector3 | undefined {
    return this.spots.nearestHidden(position, range)?.position;
  }

  // --- El día --------------------------------------------------------------------------

  // Pala inicial en StarterPack (se copia a la mochila en cada aparición).
  private giveShovels() {
    const shovel = DigLook.shovel(SHOVEL_NAME);
    shovel.Parent = StarterPack;
    for (const player of Players.GetPlayers()) {
      const backpack = player.FindFirstChildOfClass('Backpack');
      if (backpack && !backpack.FindFirstChild(SHOVEL_NAME)) {
        shovel.Clone().Parent = backpack;
      }
    }
  }

  private startDay() {
    const day = DayNight.getDay();
    glintFolder.ClearAllChildren(); // los brillos y los sueltos de ayer
    this.dugToday = [];
    Remotes.MapDug.fireAll(this.dugToday);
    const rng = Run.rng('spots', day); // semilla del día: el mismo mapa de hoyos en todos los servidores
    this.spots.regenerate(rng);
    for (let i = 0; i < Config.LOOSE_ITEMS_PER_DAY; i++) {
      LooseItems.makeLoose(randomFieldPoint(rng));
    }
    if (day === 1) {
      // El gancho: un punto brillante que se ve desde el refugio y un objeto suelto cerca
      // para que Eco lo traiga con R la primera vez.
      const center = Config.REFUGE_CENTER;
      this.spots.addGlint(center.add(new Vector3(14, 0, 62)));
      LooseItems.makeLoose(center.add(new Vector3(-30, 0, 46)), 'common');
    }
    if (!this.lostItemSpot.current) {
      this.lostItemSpot.pickNew();
    }
  }

  // --- Cavar ---------------------------------------------------------------------------

  private onDig(player: Player) {
    const character = player.Character;
    const root = livingRoot(player);
    if (
      !PlayerData.get(player) ||
      !character ||
      !root ||
      Config.isInRefuge(root.Position)
    ) {
      return;
    }
    if (!character.FindFirstChild(SHOVEL_NAME)) {
      Remotes.Notify.fireClient(player, Lines.dig.equip);
      return;
    }
    const now = os.clock();
    const cooldown =
      Config.DIG_COOLDOWN *
      (1 - Config.SHOVEL_SPEEDUP) ** PlayerData.level(player, 'Shovel');
    const lastDig = this.lastDigAt.get(player);
    if (lastDig !== undefined && now - lastDig < cooldown) {
      return;
    }
    this.lastDigAt.set(player, now);
    const ground = groundInFront(root);
    if (!ground || Config.isInRefuge(ground.Position)) {
      return;
    }
    writeCharacter(character, 'DigAt', Workspace.GetServerTimeNow()); // cada cliente anima el golpe y lo hace sonar
    if (this.alreadyDug(ground.Position) && !this.specialAt(ground.Position)) {
      Remotes.DigResult.fireClient(player, {
        kind: 'dug',
      });
      return;
    }

    // Se cava donde estás: moverse a otro sitio empieza un hoyo nuevo.
    let hole = this.holes.get(player);
    if (
      !hole ||
      flatDistance(hole.position, ground.Position) > NEW_HOLE_DISTANCE
    ) {
      hole?.leave();
      hole = new DigHole(ground.Position, ground.Normal);
      this.holes.set(player, hole);
    }
    const need = this.hitsNeeded(hole.position);
    hole.strike(need);
    this.dug.fire(player, hole.position, hole.hits);
    if (hole.hits < need) {
      Remotes.DigResult.fireClient(player, {
        kind: 'progress',
        hits: hole.hits,
        need,
      });
      return;
    }
    this.dugToday.push(hole.position);
    Remotes.MapDug.fireAll(this.dugToday);
    this.resolve(player, hole.position);
    hole.leave();
    this.holes.delete(player);
  }

  // El último golpe: qué sale del hoyo, en este orden de prioridad.
  private resolve(player: Player, at: Vector3) {
    const special = this.specialAt(at);
    if (special) {
      special.onDug(player, at);
      return;
    }
    const lostSpot = this.lostItemSpot.current;
    if (lostSpot && flatDistance(lostSpot, at) <= Config.DIG_RADIUS) {
      this.grantLost(player, at, 'destello');
      return;
    }
    const detectorMult =
      Config.DETECTOR_MULT[PlayerData.level(player, 'Detector')];
    const glint = this.spots.nearestGlint(at, Config.DIG_RADIUS);
    if (glint) {
      if (
        math.random() < Run.pityFlash(detectorMult) &&
        this.grantLost(player, at, 'brillo')
      ) {
        this.spots.consumeGlint(glint);
        return;
      }
      if (this.giveItem(player, rollFoundTier(player), at)) {
        this.spots.consumeGlint(glint);
        Collection.rollCollectible(player, DIG_COLLECTIBLE_CHANCE);
      }
      return;
    }
    // La piedad va antes que la tabla y la reemplaza si sale
    if (
      math.random() < Run.pityHole(detectorMult) &&
      this.grantLost(player, at, 'hoyo')
    ) {
      return;
    }

    const hiddenSpot = this.spots.nearestHidden(at, Config.DIG_RADIUS);
    let tier: FoundTier | undefined;
    if (hiddenSpot) {
      hiddenSpot.consumed = true;
      tier = hiddenSpot.tier;
    } else {
      tier = rollHoleTier(player);
      // Run.holeDug() solo cuenta los hoyos que salieron vacíos
      if (tier === undefined && Run.holeDug() <= Config.FIRST_HOLES_SAFE) {
        tier = 'common';
      }
    }
    if (tier === undefined) {
      Remotes.DigResult.fireClient(player, {
        kind: 'empty',
      });
      Sfx.at(at, 'dig.empty', {
        volume: 0.8,
        maxDistance: 50,
      });
      return;
    }
    if (this.giveItem(player, tier, at)) {
      Collection.rollCollectible(player, DIG_COLLECTIBLE_CHANCE);
    } else if (hiddenSpot) {
      hiddenSpot.consumed = false; // sigue ahí para cuando vacíes la bolsa
    }
  }

  // Golpes que hacen falta aquí (la pala del cobertizo cava en 1; un lugar especial pide los suyos).
  private hitsNeeded(position: Vector3): number {
    const special = this.specialAt(position);
    if (special) {
      return special.hits;
    }
    return Run.dayFlags.shedShovel ? 1 : Config.DIG_HITS;
  }

  private alreadyDug(position: Vector3): boolean {
    return this.dugToday.some((hole) => {
      return flatDistance(hole, position) < DUG_RADIUS;
    });
  }

  private specialAt(position: Vector3): SpecialSpot | undefined {
    for (const [, special] of this.specials) {
      if (flatDistance(special.position, position) <= special.radius) {
        return special;
      }
    }
    return undefined;
  }
}

export const Digging = new DiggingSystem();
