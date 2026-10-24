// Perfiles de jugador de ESTA partida: solo en memoria (no se guarda nada, a propósito; ver
// docs/diseno-loop.md, sección 12). Lo compartido por el servidor (objetos entregados, piedad,
// refugio) está en Run y World. Publica lo que la interfaz necesita como atributos del jugador
// (sync) y aplica las mejoras al personaje: velocidad, vida, lámpara y el gorro cosmético.
import { HttpService, Players } from '@rbxts/services';
import { Collection } from 'common/server/Collection';
import { skinById } from 'common/shared/Catalog';
import { CollectionRemotes } from 'common/shared/CollectionRemotes';
import * as LowPoly from 'common/shared/LowPoly';
import { Signal } from 'common/shared/Signal';
import type { BagItem } from 'game/shared/Config';
import * as Config from 'game/shared/Config';
import { readCharacter, readPlayer, writePlayer } from 'game/shared/WorldState';
import { Run } from './Run';

const LAMP_DEFAULT_COLOR = Color3.fromRGB(255, 236, 200);
const HAT_POMPOM_COLOR = Color3.fromRGB(252, 246, 236);
const DEFAULT_JUMP_POWER = 50; // los valores de Roblox, para soltar a quien estaba congelado
const DEFAULT_JUMP_HEIGHT = 7.2;

// La marca guardada en el perfil (el remote Markers manda Remotes.MapMarker).
export interface MapMarker {
  x: number;
  z: number;
}

export interface PlayerProfile {
  money: number;
  upgrades: Record<string, number>; // nivel comprado por id de Config.UPGRADES
  cracked: Set<string>; // mejoras agrietadas (valen un nivel menos hasta repararlas)
  bag: BagItem[];
  carried: string[]; // objetos perdidos que lleva encima (ids de Config.LOST_ITEMS)
  markers: MapMarker[];
  consumables: Record<string, number>; // { Vela, Venda }
  streak: number; // noches seguidas sin morir
  grietas: number;
  cleanNights: number; // noches sin morir desde la última muerte
  diedNight: number; // la última noche en que murió
  prevDiedNight: number; // la anterior (dos seguidas = red contra espirales)
  spiralDay?: number; // el día en que vende +50 % por la red contra espirales
  out: boolean; // se quedó sin grietas: mira como espectador
  outsideNight: number; // segundos fuera del refugio esta noche
  soldToday: number;
  candlesBoughtToday: number; // velas compradas hoy (tope 3 en noches >= 18)
  stats: {
    joinedAt: number;
    deaths: number;
  }; // para las métricas y los finales
}

function newProfile(): PlayerProfile {
  const upgrades: Record<string, number> = {};
  for (const id of Config.UPGRADE_ORDER) {
    upgrades[id] = 0;
  }
  return {
    money: 0,
    upgrades,
    cracked: new Set(),
    bag: [],
    carried: [],
    markers: [],
    consumables: { Vela: 0, Venda: 0 },
    streak: 0,
    grietas: 0,
    cleanNights: 0,
    diedNight: -10,
    prevDiedNight: -10,
    out: false,
    outsideNight: 0,
    soldToday: 0,
    candlesBoughtToday: 0,
    stats: { joinedAt: os.clock(), deaths: 0 },
  };
}

class PlayerRunData {
  readonly profileLoaded = new Signal<[player: Player]>();
  private readonly profiles = new Map<Player, PlayerProfile>();

  start() {
    Players.PlayerAdded.Connect((player) => {
      this.hookCharacter(player);
      this.onPlayerAdded(player);
    });
    for (const player of Players.GetPlayers()) {
      this.hookCharacter(player);
      this.onPlayerAdded(player);
    }
    Players.PlayerRemoving.Connect((player) => this.profiles.delete(player));
    // El color de la lámpara y el gorro dependen de lo equipado (al cargar y al cambiarlo).
    Collection.loaded.connect((player) => {
      if (this.profiles.has(player)) {
        this.sync(player);
      }
    });
    CollectionRemotes.Equip.onServer((player) => {
      // diferido: Collection guarda el cambio en su propio oyente de este remote
      task.defer(() => {
        if (this.profiles.has(player)) {
          this.sync(player);
        }
      });
    });
  }

  get(player: Player): PlayerProfile | undefined {
    return this.profiles.get(player);
  }

  // Nivel que cuenta (una mejora agrietada vale un nivel menos).
  level(player: Player, id: string): number {
    const profile = this.profiles.get(player);
    if (!profile) {
      return 0;
    }
    let level = profile.upgrades[id] ?? 0;
    if (profile.cracked.has(id)) {
      level -= 1;
    }
    return math.max(0, level);
  }

  bagCap(player: Player): number {
    const capacities = Config.BAG_BY_LEVEL;
    return capacities[this.level(player, 'Bag')] ?? capacities[capacities.size() - 1];
  }

  maxGrietas(): number {
    return Run.hasMod('UnaGrieta') ? 1 : Config.GRIETAS_MAX;
  }

  // Publica el perfil en atributos del jugador y lo aplica al personaje. Llamarlo tras mutarlo.
  sync(player: Player) {
    const profile = this.profiles.get(player);
    if (!profile) {
      return;
    }
    let bagValue = 0;
    for (const item of profile.bag) {
      bagValue += item.value;
    }
    writePlayer(player, 'Money', profile.money);
    writePlayer(player, 'BagCount', profile.bag.size());
    writePlayer(player, 'BagCap', this.bagCap(player));
    writePlayer(player, 'BagValue', bagValue);
    writePlayer(player, 'Carried', HttpService.JSONEncode(profile.carried));
    writePlayer(player, 'Grietas', profile.grietas);
    writePlayer(player, 'GrietasMax', this.maxGrietas());
    writePlayer(player, 'Streak', profile.streak);
    writePlayer(player, 'CandlesBoughtToday', profile.candlesBoughtToday);
    writePlayer(player, 'SpiralDay', profile.spiralDay);
    for (const [id, count] of pairs(profile.consumables)) {
      writePlayer(player, `Item_${id}`, count);
    }
    for (const [id, bought] of pairs(profile.upgrades)) {
      writePlayer(player, `Up_${id}`, bought);
      writePlayer(player, `Lv_${id}`, this.level(player, id));
      writePlayer(player, `Cracked_${id}`, profile.cracked.has(id));
    }
    this.applyCharacter(player, player.Character);
  }

  // Mete un objeto vendible en la bolsa; false si está llena.
  addToBag(player: Player, item: BagItem): boolean {
    const profile = this.profiles.get(player);
    if (!profile || profile.bag.size() >= this.bagCap(player)) {
      return false;
    }
    profile.bag.push({
      id: item.id,
      name: item.name,
      value: item.value,
      tier: item.tier,
    });
    this.sync(player);
    return true;
  }

  addMoney(player: Player, delta: number) {
    const profile = this.profiles.get(player);
    if (!profile) {
      return;
    }
    profile.money = math.max(0, profile.money + math.floor(delta));
    this.sync(player);
  }

  // Objeto perdido que el jugador encontró y todavía no entrega a Sol.
  carry(player: Player, lostId: string) {
    const profile = this.profiles.get(player);
    if (!profile || profile.carried.includes(lostId)) {
      return;
    }
    profile.carried.push(lostId);
    this.sync(player);
  }

  drop(player: Player, lostId: string) {
    const profile = this.profiles.get(player);
    const index = profile ? profile.carried.indexOf(lostId) : -1;
    if (!profile || index < 0) {
      return;
    }
    profile.carried.remove(index);
    this.sync(player);
  }

  // Partida nueva en el mismo servidor: todos empiezan de cero.
  resetAll() {
    for (const [player] of this.profiles) {
      this.profiles.set(player, newProfile());
      this.sync(player);
    }
  }

  private onPlayerAdded(player: Player) {
    this.profiles.set(player, newProfile());
    this.sync(player);
    this.profileLoaded.fire(player);
  }

  private hookCharacter(player: Player) {
    player.CharacterAdded.Connect((character) => {
      character.WaitForChild('Humanoid', 5);
      character.WaitForChild('HumanoidRootPart', 5);
      this.applyCharacter(player, character);
    });
  }

  // Velocidad, vida máxima (conserva la proporción de vida), gorro y lámpara.
  private applyCharacter(player: Player, character: Model | undefined) {
    if (!character || !this.profiles.has(player)) {
      return;
    }
    const humanoid = character.FindFirstChildOfClass('Humanoid');
    if (humanoid) {
      this.applyMovement(player, character, humanoid);
      const maxHealth = Config.HEALTH_BY_LEVEL[this.level(player, 'Health')];
      if (humanoid.MaxHealth !== maxHealth) {
        const ratio = humanoid.MaxHealth > 0 ? humanoid.Health / humanoid.MaxHealth : 1;
        humanoid.MaxHealth = maxHealth;
        if (humanoid.Health > 0) {
          humanoid.Health = math.max(1, maxHealth * ratio);
        }
      }
    }
    this.applyHat(player, character);
    const root = character.FindFirstChild('HumanoidRootPart');
    if (root) {
      this.applyLamp(player, root);
    }
  }

  // Velocidad por mejora y, en el modo difícil, por postura (correr, agacharse). El cliente nunca
  // manda su velocidad: solo pide una postura y el servidor la escala aquí. Frozen = quieto a la
  // fuerza. En el modo normal Posture y Frozen nunca se escriben, así que nada cambia.
  private applyMovement(player: Player, character: Model, humanoid: Humanoid) {
    const base = this.walkSpeed(player);
    const posture = readCharacter(character, 'Posture');
    const frozen = readPlayer(player, 'Frozen');
    let postureMult = 1;
    if (posture === 'crouch') {
      postureMult = Config.HardMode.CROUCH_SPEED_MULT;
    } else if (posture === 'run') {
      postureMult = Config.HardMode.SPRINT_SPEED_MULT;
    }
    humanoid.WalkSpeed = frozen === true ? 0 : base * postureMult;
    if (frozen !== undefined) {
      humanoid.JumpPower = frozen ? 0 : DEFAULT_JUMP_POWER;
      humanoid.JumpHeight = frozen ? 0 : DEFAULT_JUMP_HEIGHT;
    }
  }

  // Velocidad de caminar por la mejora de velocidad, sin postura (la base de correr y agacharse).
  walkSpeed(player: Player): number {
    return Config.BASE_WALKSPEED + Config.SPEED_PER_LEVEL * this.level(player, 'Speed');
  }

  // Vuelve a aplicar velocidad, lámpara y vida al personaje (cambió su postura, Frozen o LampOn).
  refresh(player: Player) {
    this.applyCharacter(player, player.Character);
  }

  // La lámpara es una PointLight en la raíz, del color de la lámpara equipada. En el modo difícil
  // se apaga con LampOn = false (sin valor = encendida).
  private applyLamp(player: Player, root: Instance) {
    let lamp = root.FindFirstChild('Lamp') as PointLight | undefined;
    const range = Config.LAMP_RANGE[this.level(player, 'Lamp')] ?? 0;
    if (range <= 0 || Run.hasMod('SinLampara')) {
      lamp?.Destroy();
      return;
    }
    if (!lamp) {
      lamp = new Instance('PointLight');
      lamp.Name = 'Lamp';
      lamp.Brightness = 1.2;
      lamp.Shadows = true;
      lamp.Parent = root;
    }
    lamp.Range = range;
    const blackout = readPlayer(player, 'LampBlackout') === true;
    lamp.Enabled = readPlayer(player, 'LampOn') !== false && !blackout;
    const skinId = Collection.equipped(player, 'lamp');
    lamp.Color = (skinId !== undefined ? skinById.get(skinId)?.color : undefined) ?? LAMP_DEFAULT_COLOR;
  }

  // Gorro cosmético (sin ventaja): un cono low-poly (o la manta) soldado a la cabeza.
  private applyHat(player: Player, character: Model) {
    const head = character.FindFirstChild('Head');
    if (!head?.IsA('BasePart')) {
      return;
    }

    const old = character.FindFirstChild('Gorro');
    const skinId = Collection.equipped(player, 'hat');

    if (old && old.GetAttribute('Skin') === skinId) {
      return;
    }

    old?.Destroy();
    const skin = skinId !== undefined ? skinById.get(skinId) : undefined;

    if (!skin) {
      return;
    }

    const hat = new Instance('Model');
    hat.Name = 'Gorro';
    hat.SetAttribute('Skin', skinId);
    const base = LowPoly.part(
      { Transparency: 1, Parent: hat },
      {
        Size: Vector3.one.mul(0.2),
        CFrame: head.CFrame.mul(new CFrame(0, head.Size.Y / 2 + 0.3, 0)),
      },
    );
    const fabric = {
      Color: skin.color,
      Material: Enum.Material.Fabric,
      Parent: hat,
    };
    if (skinId === 'manta') {
      LowPoly.blob(base.CFrame.mul(new CFrame(0, -0.15, 0.1)), new Vector3(1.6, 1.1, 1.6), fabric, {
        jitter: 0.1,
        seed: 4,
      });
    } else {
      LowPoly.frustum(base.CFrame.mul(new CFrame(0, 0.25, 0)), 6, 0.6, 0.12, 0.9, fabric, true);
      LowPoly.blob(
        base.CFrame.mul(new CFrame(0, 0.75, 0)),
        Vector3.one.mul(0.3),
        {
          Color: HAT_POMPOM_COLOR,
          Material: Enum.Material.Fabric,
          Parent: hat,
        },
        { detail: 'octa' },
      );
    }
    hat.Parent = character;
    LowPoly.attach(hat, base);
    base.Anchored = false;
    base.Massless = true;
    base.CanCollide = false;
    const weld = new Instance('WeldConstraint');
    weld.Part0 = head;
    weld.Part1 = base;
    weld.Parent = base;
  }
}

export const PlayerData = new PlayerRunData();
