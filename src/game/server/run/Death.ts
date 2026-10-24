// Muerte: duele pero no hunde (docs/diseno-loop.md, sección 9).
//   · Bulto (run/Bundle): la bolsa y los objetos perdidos que cargabas caen donde moriste, marcados,
//     hasta el siguiente atardecer. Uno por jugador: si mueres otra vez, el viejo se pierde (sus
//     objetos perdidos vuelven a esconderse). Los objetos ya entregados a Sol nunca se pierden.
//   · Una mejora al azar queda agrietada (−1 nivel efectivo): se arregla en la tienda o sola.
//   · Grietas: cada muerte abre una; con todas abiertas quedas fuera (espectador) y, si ya no queda
//     nadie, la partida termina (allOut → run/Endings).
//   · Regreso: de día, en el refugio enseguida con DAY_RESPAWN_HEALTH; de noche, al amanecer.
//   · Cualquiera puede rescatar el bulto de otro y traerlo al refugio (+BUNDLE_RESCUE_BONUS de su valor).
// Los personajes NO aparecen solos (Players.CharacterAutoLoads = false): este módulo decide cuándo
// se carga cada uno. La pantalla de muerte es client/DeathScreen; la de espectador, client/SpectateUi.
import { Players, Workspace } from '@rbxts/services';
import { Collection } from 'common/server/Collection';
import { Signal } from 'common/shared/Signal';
import { DayNight } from 'game/server/cycle/DayNight';
import { Digging } from 'game/server/economy/Digging';
import { PlayerData, type PlayerProfile } from 'game/server/run/PlayerData';
import { Run } from 'game/server/run/Run';
import { TerrainGen } from 'game/server/world/TerrainGen';
import * as Config from 'game/shared/Config';
import { type DeathCause, Remotes, type RespawnTime } from 'game/shared/Remotes';
import { SystemLines as Lines } from 'game/shared/story/SystemLines';
import { readCharacter, writePlayer } from 'game/shared/WorldState';
import { Bundle } from './Bundle';

const RESCUE_TICK_SECONDS = 0.5;
const BUNDLE_MIN_AGE = 30; // un bulto recién caído sobrevive a este atardecer
const OFF_MAP_MARGIN = 50; // murió más lejos que esto fuera del campo: el bulto aparece en el refugio
const REFUGE_BUNDLE_SPOT = Config.REFUGE_CENTER.add(new Vector3(-6, 0.4, 20));

// Mejora al azar (de las propias, no del refugio) que queda agrietada. Devuelve su id.
function crackOne(profile: PlayerProfile): Config.UpgradeId | undefined {
  const options = Config.UPGRADE_ORDER.filter(
    (id) => (profile.upgrades[id] ?? 0) > 0 && !profile.cracked.has(id),
  );
  if (options.size() === 0) {
    return undefined;
  }
  const id = options[math.random(0, options.size() - 1)];
  profile.cracked.add(id);
  return id;
}

// ¿Ya no queda nadie con grietas libres? (false si no hay nadie con perfil)
function everyoneOut(): boolean {
  let anyone = false;
  for (const player of Players.GetPlayers()) {
    const profile = PlayerData.get(player);
    if (!profile) {
      continue;
    }
    anyone = true;
    if (!profile.out) {
      return false;
    }
  }
  return anyone;
}

class DeathSystem {
  // Murió alguien (métricas, Eco)
  readonly died = new Signal<[player: Player, cause: DeathCause]>();
  // Todos quedaron fuera: la partida terminó (Endings)
  readonly allOut = new Signal<[]>();

  // Gancho para que el modo difícil pueda agrietar una mejora del refugio (HardShelter)
  public crackHook?: (profile: PlayerProfile) => { id: string; message: string } | undefined;
  // Línea de «cómo te encontró» (solo si el modo difícil la asigna y la causa es Criatura).
  captionHook?: (player: Player, cause: DeathCause) => string | undefined;

  private readonly folder = new Instance('Folder'); // los bultos tirados en el campo
  private readonly bundles = new Map<number, Bundle>(); // por UserId del dueño
  private readonly waiting = new Set<Player>(); // muertos que vuelven al amanecer
  private readonly hooked = new Set<Player>();

  start() {
    this.folder.Name = 'Bundles';
    this.folder.Parent = Workspace;
    Players.CharacterAutoLoads = false;
    Players.PlayerAdded.Connect((player) => this.hookPlayer(player));
    for (const player of Players.GetPlayers()) {
      this.hookPlayer(player);
    }
    Players.PlayerRemoving.Connect((player) => {
      this.waiting.delete(player);
      this.hooked.delete(player);
      this.checkDawnSkip();
    });
    // Si la noche empieza y nadie está vivo (p. ej. todos entraron de noche), revisar salto
    DayNight.nightStarted.connect(() => this.checkDawnSkip());
    // Amanecer: vuelven los que murieron de noche
    DayNight.dayStarted.connect(() => {
      for (const player of [...this.waiting]) {
        this.loadCharacter(player, Run.rules().dawnRespawnHealth);
      }
    });
    // Atardecer: los bultos viejos se pierden
    DayNight.duskStarted.connect(() => {
      const now = os.clock();
      for (const [ownerId, bundle] of [...this.bundles]) {
        if (!bundle.carrier && now - bundle.bornAt > BUNDLE_MIN_AGE) {
          this.removeBundle(ownerId, true);
        }
      }
    });
    task.spawn(() => {
      while (true) {
        task.wait(RESCUE_TICK_SECONDS);
        this.checkRescues();
      }
    });
  }

  isWaiting(player: Player): boolean {
    return this.waiting.has(player);
  }

  // Partida nueva: todos vuelven, sin bultos.
  reset() {
    for (const [ownerId] of [...this.bundles]) {
      this.removeBundle(ownerId, false);
    }
    for (const player of Players.GetPlayers()) {
      writePlayer(player, 'CarryBundle', undefined);
      this.loadCharacter(player);
    }
  }

  // --- Aparecer ------------------------------------------------------------------------

  private hookPlayer(player: Player) {
    if (this.hooked.has(player)) {
      return;
    }
    this.hooked.add(player);
    player.CharacterAdded.Connect((character) => {
      const humanoid = character.WaitForChild('Humanoid', 10) as Humanoid | undefined;
      humanoid?.Died.Connect(() => this.onDied(player, character));
    });
    // Primera aparición: si entra de noche, espera al amanecer como los demás (salvo la Noche 1).
    if (DayNight.getPhase() === 'Night' && DayNight.getDay() > 1) {
      this.waitForDawn(player);
    } else {
      task.spawn(() => this.loadCharacter(player));
    }
  }

  private loadCharacter(player: Player, healthFraction?: number) {
    if (!player.Parent) {
      return;
    }
    this.waiting.delete(player);
    writePlayer(player, 'Spectating', undefined);
    player.LoadCharacter();
    if (healthFraction === undefined) {
      return;
    }
    const humanoid = player.Character?.FindFirstChildOfClass('Humanoid');
    if (humanoid) {
      task.defer(() => {
        humanoid.Health = humanoid.MaxHealth * healthFraction;
      });
    }
  }

  // ¿Queda algún jugador vivo participando en la noche?
  private hasAlivePlayers(): boolean {
    for (const player of Players.GetPlayers()) {
      const profile = PlayerData.get(player);
      if (profile && !profile.out && !this.waiting.has(player)) {
        return true;
      }
    }
    return false;
  }

  // Si de noche ya no queda nadie vivo (todos en espera o eliminados), no dejamos a los jugadores
  // esperando minutos solos en la oscuridad: se pasa al amanecer tras una breve pausa dramática.
  private checkDawnSkip() {
    if (DayNight.getPhase() !== 'Night') {
      return;
    }
    if (this.hasAlivePlayers()) {
      return;
    }
    if (this.waiting.size() === 0) {
      return;
    }
    task.delay(1.5, () => {
      if (DayNight.getPhase() === 'Night' && !this.hasAlivePlayers() && this.waiting.size() > 0) {
        DayNight.skipToDawn();
      }
    });
  }

  private waitForDawn(player: Player) {
    this.waiting.add(player);
    writePlayer(player, 'Spectating', 'night');
    this.checkDawnSkip();
  }

  // --- Morir ---------------------------------------------------------------------------

  private onDied(player: Player, character: Model) {
    const profile = PlayerData.get(player);
    if (!profile) {
      return;
    }
    const cause: DeathCause = readCharacter(character, 'LastHit') ?? 'Otro';
    if (cause === 'Criatura') {
      Collection.award(player, 'devorado');
    }
    const root = character.FindFirstChild('HumanoidRootPart') as BasePart | undefined;
    const messages: string[] = [];

    const hadSomething = profile.bag.size() > 0 || profile.carried.size() > 0;
    this.dropBundle(player, profile, root?.Position ?? Config.REFUGE_CENTER);
    if (hadSomething) {
      messages.push(Lines.death.bundle);
    }
    const customCracked = this.crackHook ? this.crackHook(profile) : undefined;
    if (customCracked) {
      messages.push(customCracked.message);
    } else {
      const cracked = crackOne(profile);
      if (cracked) {
        messages.push(Lines.death.cracked(Config.UPGRADES[cracked].name));
      }
    }

    const atNight = DayNight.getPhase() === 'Night';
    profile.stats.deaths += 1;
    profile.streak = 0;
    profile.cleanNights = 0;
    if (atNight) {
      profile.prevDiedNight = profile.diedNight; // dos noches seguidas muerto: la red contra espirales (Nights)
      profile.diedNight = DayNight.getDay();
    }
    profile.grietas += 1;
    const maxGrietas = PlayerData.maxGrietas();
    messages.push(Lines.death.grietas(profile.grietas, maxGrietas));
    const caption = this.captionHook?.(player, cause);
    if (caption !== undefined && caption !== '') {
      messages.push(caption);
    }
    if (profile.grietas >= maxGrietas) {
      profile.out = true;
      messages.push(Lines.death.out);
    }
    Digging.forget(player);
    PlayerData.sync(player);

    let respawn: RespawnTime = 'now';
    if (profile.out) {
      respawn = 'never';
    } else if (atNight) {
      respawn = 'dawn';
    }
    Remotes.DeathScreen.fireClient(player, cause, messages, respawn);
    this.died.fire(player, cause);

    task.delay(Config.DEATH_SCREEN_TIME, () => {
      if (character.Parent) {
        character.Destroy();
      }
      if (!player.Parent) {
        return;
      }
      if (profile.out) {
        writePlayer(player, 'Spectating', 'out');
        if (everyoneOut()) {
          this.allOut.fire();
        }
      } else if (respawn === 'now' && DayNight.getPhase() === 'Day') {
        this.loadCharacter(player, Config.DAY_RESPAWN_HEALTH);
      } else {
        this.waitForDawn(player); // murió de noche (o anocheció mientras miraba la pantalla)
      }
    });
  }

  // --- Bultos --------------------------------------------------------------------------

  // Vacía la bolsa y lo que cargaba en un bulto donde cayó. Solo uno por jugador: el viejo se pierde.
  private dropBundle(player: Player, profile: PlayerProfile, position: Vector3) {
    const items = profile.bag;
    const lost = profile.carried;
    profile.bag = [];
    profile.carried = [];
    PlayerData.sync(player);
    this.removeBundle(player.UserId, true);
    if (items.size() === 0 && lost.size() === 0) {
      return;
    }

    const offMap =
      math.max(math.abs(position.X), math.abs(position.Z)) > Config.MAP_SIZE / 2 + OFF_MAP_MARGIN;
    const at = offMap
      ? REFUGE_BUNDLE_SPOT
      : new Vector3(position.X, TerrainGen.groundAt(position.X, position.Z), position.Z);
    for (const id of lost) {
      Run.setLost(id, 'bundle');
    }
    const bundle = new Bundle(player.UserId, player.DisplayName, items, lost);
    bundle.place(at, this.folder, (taker) => this.takeBundle(taker, bundle));
    this.bundles.set(player.UserId, bundle);
  }

  private takeBundle(player: Player, bundle: Bundle) {
    if (!bundle.model?.Parent || bundle.carrier) {
      return;
    }
    if (player.UserId === bundle.ownerId) {
      this.removeBundle(bundle.ownerId, false);
      this.giveBack(player, bundle);
      Remotes.Notify.fireClient(player, Lines.death.bundleBack);
      return;
    }
    // Rescate: lo cargas tú hasta el refugio
    bundle.carrier = player;
    bundle.clear();
    writePlayer(player, 'CarryBundle', bundle.ownerId);
    Remotes.Notify.fireClient(player, Lines.death.bundleCarry(bundle.ownerName));
  }

  // Quien trae el bulto de otro al refugio se lo devuelve y cobra el rescate.
  private checkRescues() {
    for (const [ownerId, bundle] of [...this.bundles]) {
      const carrier = bundle.carrier;
      if (!carrier) {
        continue;
      }
      if (!carrier.Parent) {
        this.removeBundle(ownerId, true); // se fue con el bulto: lo de dentro vuelve a esconderse
        continue;
      }
      const root = carrier.Character?.FindFirstChild('HumanoidRootPart') as BasePart | undefined;
      if (!root || !Config.isInRefuge(root.Position)) {
        continue;
      }
      writePlayer(carrier, 'CarryBundle', undefined);
      this.removeBundle(ownerId, false);
      const reward = math.floor(bundle.value() * Config.BUNDLE_RESCUE_BONUS + 0.5);
      const owner = Players.GetPlayerByUserId(ownerId);
      if (owner) {
        this.giveBack(owner, bundle);
        Remotes.Notify.fireClient(owner, Lines.death.rescued(carrier.DisplayName));
      } else {
        this.giveBack(carrier, bundle); // el dueño se fue: se lo queda quien lo trajo
      }
      PlayerData.addMoney(carrier, reward);
      Remotes.Notify.fireClient(carrier, Lines.death.rescueReward(reward));
    }
  }

  // Mete el contenido del bulto en la bolsa de `player` (lo que no quepa se vende solo).
  private giveBack(player: Player, bundle: Bundle) {
    if (!PlayerData.get(player)) {
      return;
    }
    let overflow = 0;
    for (const item of bundle.items) {
      if (!PlayerData.addToBag(player, item)) {
        overflow += item.value;
      }
    }
    if (overflow > 0) {
      PlayerData.addMoney(player, overflow);
    }
    for (const id of bundle.lost) {
      Run.setLost(id, 'carried');
      PlayerData.carry(player, id); // recuperar del bulto no reinicia la piedad
    }
    PlayerData.sync(player);
  }

  // Quita un bulto. lostToo = sus objetos perdidos vuelven a esconderse (se perdió sin rescatar).
  private removeBundle(ownerId: number, lostToo: boolean) {
    const bundle = this.bundles.get(ownerId);
    if (!bundle) {
      return;
    }
    this.bundles.delete(ownerId);
    bundle.clear();
    if (lostToo) {
      for (const id of bundle.lost) {
        Run.setLost(id, 'free');
      }
    }
  }
}

export const Death = new DeathSystem();
