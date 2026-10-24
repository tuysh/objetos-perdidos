// Tienda (docs/diseno-loop.md, sección 8), solo dentro del refugio: mejoras personales, partes del
// refugio (compartidas), consumibles y reparaciones. La bolsa se vende en el cajón del refugio
// (el prompt lo pone start() sobre World.sellBin).
//
// Remotes.Buy(kind, id):
//   "upgrade" id  sube un nivel de una mejora tuya
//   "part"    id  compra una parte del refugio para todos (se paga primero con el bote)
//   "item"    id  un consumible (Vela, Venda)
//   "crack"   id  repara tu mejora agrietada (CRACK_REPAIR_COST del precio de su último nivel)
//   "repair"  id  repara una parte rota o robada del refugio (REPAIR_COST de su precio)
// Lo escuchan Eco (Companion) y Metrics con las señales sold/bought.
import { Players } from '@rbxts/services';
import { Collection } from 'common/server/Collection';
import * as Sfx from 'common/shared/Sfx';
import { Signal } from 'common/shared/Signal';
import { DayNight } from 'game/server/cycle/DayNight';
import { Consumables } from 'game/server/economy/Consumables';
import { PlayerData, type PlayerProfile } from 'game/server/run/PlayerData';
import { Run } from 'game/server/run/Run';
import { addPrompt } from 'game/server/world/refuge/RefugeKit';
import { World } from 'game/server/world/World';
import * as Config from 'game/shared/Config';
import { type BuyKind, Remotes } from 'game/shared/Remotes';
import { HardStory } from 'game/shared/story/hard/HardStory';
import { SystemLines } from 'game/shared/story/SystemLines';
import { WorldCopy } from 'game/shared/story/WorldCopy';

const Lines = SystemLines.shop;
const SOLD_ACHIEVEMENT_AMOUNT = 1000; // logro venta_mil: vender esto en un solo día

type BuyHandler = (player: Player, profile: PlayerProfile, id: string) => void;

function rootOf(player: Player): BasePart | undefined {
  return player.Character?.FindFirstChild('HumanoidRootPart') as BasePart | undefined;
}

function isInRefuge(player: Player): boolean {
  const root = rootOf(player);
  return root !== undefined && Config.isInRefuge(root.Position);
}

// Suena donde está el jugador (en el refugio: el puesto o el cajón).
function ding(player: Player, soundName: string) {
  const root = rootOf(player);
  if (root) {
    Sfx.at(root, soundName, { volume: 0.9, maxDistance: 60 });
  }
}

function upgradeDefinition(id: string): Config.UpgradeDefinition | undefined {
  return Config.UPGRADES[id as Config.UpgradeId] as Config.UpgradeDefinition | undefined;
}

class RefugeShop {
  // Alguien vendió su bolsa (total = lo que cobró).
  readonly sold = new Signal<[player: Player, total: number]>();
  // Cada compra (Eco repite "Compraste").
  readonly bought = new Signal<[player: Player, kind: BuyKind, id: string]>();
  // Gancho para que el modo difícil informe de cepos colocados sin violar capas.
  trapCountHook?: (player: Player) => number;

  private readonly handlers: Record<BuyKind, BuyHandler> = {
    upgrade: (player, profile, id) => this.buyUpgrade(player, profile, id),
    part: (player, profile, id) => this.buyPart(player, profile, id),
    item: (player, profile, id) => this.buyItem(player, profile, id),
    crack: (player, profile, id) => this.repairCrack(player, profile, id),
    repair: (player, profile, id) => this.repairPart(player, profile, id),
  };

  // Cuánto vale vender hoy: sube con la noche, con las cartas del día (Pago…) y con la red
  // contra espirales (quien murió dos noches seguidas vende +50 % el día siguiente).
  sellMultiplier(spiral = false): number {
    const multiplier =
      Run.rules().sellMult(DayNight.getDay()) *
      (1 + (Run.dayFlags.sellBonus ?? 0)) *
      (Run.dayFlags.sellMult ?? 1);
    return spiral ? multiplier * (1 + Run.rules().spiralSellBonus) : multiplier;
  }

  // Precio de venta de un objeto de la bolsa ahora mismo.
  price(profile: PlayerProfile, item: Config.BagItem): number {
    const definition = Config.ITEMS[item.id] as Config.ItemDefinition | undefined;
    const spiral = profile.spiralDay === DayNight.getDay();
    return math.floor(item.value * (definition?.sellMult ?? 1) * this.sellMultiplier(spiral) + 0.5);
  }

  sell(player: Player) {
    const profile = PlayerData.get(player);
    if (!profile) {
      return;
    }
    if (!isInRefuge(player)) {
      Remotes.Notify.fireClient(player, Lines.onlyRefuge);
      return;
    }
    if (profile.bag.size() === 0) {
      Remotes.Notify.fireClient(player, Lines.bagEmpty);
      return;
    }
    let total = 0;
    for (const item of profile.bag) {
      total += this.price(profile, item);
    }
    const itemCount = profile.bag.size();
    profile.money += total;
    profile.soldToday += total;
    profile.bag = [];
    PlayerData.sync(player);
    Remotes.Notify.fireClient(player, Lines.sold(itemCount, total));
    if (profile.soldToday >= SOLD_ACHIEVEMENT_AMOUNT) {
      Collection.award(player, 'venta_mil');
    }
    ding(player, 'ui.coin');
    this.sold.fire(player, total);
  }

  // Costo de reparar una mejora agrietada (CRACK_REPAIR_COST de su último nivel).
  crackCost(profile: PlayerProfile, id: string): number {
    const definition = upgradeDefinition(id);
    const level = profile.upgrades[id] ?? 0;
    return definition && level > 0 ? math.ceil(definition.costs[level - 1] * Run.rules().crackRepairCost) : 0;
  }

  start() {
    Remotes.Buy.onServer((player, kind, id) => this.onBuy(player, kind, id));
    addPrompt(World.sellBin, WorldCopy.refuge.sellAction, (player) => this.sell(player));
    DayNight.dayStarted.connect(() => {
      for (const player of Players.GetPlayers()) {
        const profile = PlayerData.get(player);
        if (profile) {
          profile.soldToday = 0;
          profile.candlesBoughtToday = 0;
          PlayerData.sync(player);
        }
      }
    });
  }

  private onBuy(player: Player, kind: unknown, id: unknown) {
    if (!typeIs(kind, 'string') || !typeIs(id, 'string')) {
      return;
    }
    const handler = (this.handlers as Record<string, BuyHandler | undefined>)[kind];
    const profile = PlayerData.get(player);
    if (!handler || !profile) {
      return;
    }
    if (!isInRefuge(player)) {
      Remotes.Notify.fireClient(player, Lines.onlyRefuge);
      return;
    }
    handler(player, profile, id);
  }

  // Cobra `cost`; las partes del refugio usan primero el bote. Devuelve true si alcanzó.
  // No publica el dinero: quien llama hace PlayerData.sync al terminar la compra.
  private charge(player: Player, profile: PlayerProfile, cost: number, usePot: boolean): boolean {
    const fromPot = usePot ? math.min(Run.pot(), cost) : 0;
    if (profile.money + fromPot < cost) {
      Remotes.Notify.fireClient(player, Lines.poor(cost - profile.money - fromPot));
      return false;
    }
    if (fromPot > 0) {
      Run.addPot(-fromPot);
    }
    profile.money -= cost - fromPot;
    return true;
  }

  private buyUpgrade(player: Player, profile: PlayerProfile, id: string) {
    const definition = upgradeDefinition(id);
    if (!definition) {
      return;
    }
    // Modificador SinLampara: no se puede comprar ni mejorar la lámpara
    if (id === 'Lamp' && Run.hasMod('SinLampara')) {
      Remotes.Notify.fireClient(player, HardStory.sinLamparaLocked);
      return;
    }
    // Modo difícil, Fase 2: ya no hay nada que cavar ni que cargar
    if (Run.isSurvival() && Config.HardMode.SURVIVAL_LOCKED_UPGRADES.includes(id)) {
      Remotes.Notify.fireClient(player, HardStory.shopLocked);
      return;
    }
    const nextLevel = (profile.upgrades[id] ?? 0) + 1;
    const cost = definition.costs[nextLevel - 1] as number | undefined;
    if (cost === undefined) {
      Remotes.Notify.fireClient(player, Lines.maxed(definition.name));
      return;
    }
    if (!this.charge(player, profile, cost, false)) {
      return;
    }
    profile.upgrades[id] = nextLevel;
    PlayerData.sync(player);
    Remotes.Notify.fireClient(player, Lines.bought(definition.name, nextLevel));
    ding(player, 'ui.buy');
    this.bought.fire(player, 'upgrade', id);
  }

  private buyPart(player: Player, profile: PlayerProfile, id: string) {
    const definition = Config.REFUGE_PARTS[id as Config.RefugePartId] as
      | Config.RefugePartDefinition
      | undefined;
    if (!definition || World.partState(id) !== undefined) {
      return;
    }
    if (definition.fromNight !== undefined && DayNight.getDay() < definition.fromNight) {
      Remotes.Notify.fireClient(player, Lines.notYet(definition.name, definition.fromNight));
      return;
    }
    if (!this.charge(player, profile, definition.cost, true)) {
      return;
    }
    World.addPart(id);
    PlayerData.sync(player);
    Remotes.Notify.fireAll(Lines.partBought(player.DisplayName, definition.name));
    ding(player, 'hammer');
    this.bought.fire(player, 'part', id);
  }

  private buyItem(player: Player, profile: PlayerProfile, id: string) {
    if (!Config.consumableOrder(Run.mode()).includes(id as Config.ConsumableId)) {
      return;
    }
    const def = Config.consumableDef(id as Config.ConsumableId, Run.mode());
    if (Run.isHard()) {
      if (id === 'Vela' && DayNight.getDay() >= 18) {
        if (profile.candlesBoughtToday >= 3) {
          Remotes.Notify.fireClient(player, HardStory.candleDailyLimit);
          return;
        }
      }
      if (id === 'LataTiro' || id === 'Piedra') {
        const throwables = (profile.consumables.LataTiro ?? 0) + (profile.consumables.Piedra ?? 0);
        if (throwables >= Config.HardMode.THROWABLES_MAX) {
          Remotes.Notify.fireClient(player, 'Llevas el máximo de lanzables.');
          return;
        }
      }
      if (id === 'Bengala') {
        const flares = profile.consumables.Bengala ?? 0;
        if (flares >= Config.HardMode.FLARES_MAX) {
          Remotes.Notify.fireClient(player, 'Llevas el máximo de bengalas.');
          return;
        }
      }
      if (id === 'Cepo') {
        const inBag = profile.consumables.Cepo ?? 0;
        const placed = this.trapCountHook ? this.trapCountHook(player) : 0;
        if (inBag + placed >= Config.HardMode.TRAPS_MAX) {
          Remotes.Notify.fireClient(player, 'Llevas o tienes el máximo de cepos.');
          return;
        }
      }
    }
    let cost = def.cost;
    if (Run.isHard() && profile.spiralDay === DayNight.getDay()) {
      cost = math.ceil(cost * 0.5);
    }
    if (!this.charge(player, profile, cost, false)) {
      return;
    }
    if (id === 'Vela') {
      profile.candlesBoughtToday += 1;
    }
    const amountToAdd = id === 'Radio' && Run.isHard() ? Config.HardMode.RADIO_CHARGES : 1;
    profile.consumables[id] = (profile.consumables[id] ?? 0) + amountToAdd;
    PlayerData.sync(player);
    Consumables.refresh(player);
    Remotes.Notify.fireClient(player, Lines.boughtItem(def.name));
    ding(player, 'ui.buy');
    this.bought.fire(player, 'item', id);
  }

  private repairCrack(player: Player, profile: PlayerProfile, id: string) {
    if (!profile.cracked.has(id)) {
      return;
    }
    if (!this.charge(player, profile, this.crackCost(profile, id), false)) {
      return;
    }
    profile.cracked.delete(id);
    PlayerData.sync(player);
    Remotes.Notify.fireClient(player, Lines.crackFixed(Config.UPGRADES[id as Config.UpgradeId].name));
    ding(player, 'hammer');
    this.bought.fire(player, 'crack', id);
  }

  private repairPart(player: Player, profile: PlayerProfile, id: string) {
    const state = World.partState(id);
    if (state !== 'broken' && state !== 'stolen' && state !== 'cracked') {
      return;
    }
    if (!this.charge(player, profile, World.repairCost(id), true)) {
      return;
    }
    World.repair(id);
    PlayerData.sync(player);
    Remotes.Notify.fireAll(
      Lines.partRepaired(player.DisplayName, Config.REFUGE_PARTS[id as Config.RefugePartId].name),
    );
    ding(player, 'hammer');
    this.bought.fire(player, 'repair', id);
  }
}

export const Shop = new RefugeShop();
