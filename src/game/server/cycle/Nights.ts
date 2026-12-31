// Noches (docs/diseno-loop.md, secciones 4, 5 y 9):
//   · Condiciones: se tiran y se anuncian al empezar el atardecer; desde la Noche 8 puede haber
//     dos (y tres desde la 25). Nunca Ciega + Silenciosa. Cada una suma su bono al amanecer.
//   · Luna roja: la primera noche Roja de la partida enciende la luz de la visión (RedMoonPillar).
//   · Tiempo afuera: quien pasa 60 s fuera del refugio de noche cobra ×1.5 al amanecer.
//   · Amanecer: bono = (BASE + PER_NIGHT × N) × (1 + condiciones) × (1 + racha) × (afuera)
//     × eventos; racha, grietas que se cierran, mejoras agrietadas que sanan solas, récords,
//     red contra espirales y piedad. Manda el resumen a cada cliente (DawnUi) y luego avisa con
//     dawnSettled (el mazo roba la carta del día después, cuando ya se leyeron las banderas).
//
// Publica en workspace: NightConds (JSON) · NightModText · RedMoon. Tiñe la noche con el efecto
// Lighting.NightMod.
import { HttpService, Lighting, Players, TweenService } from '@rbxts/services';
import { Collection } from 'common/server/Collection';
import { Signal } from 'common/shared/Signal';
import { PlayerData, type PlayerProfile } from 'game/server/run/PlayerData';
import { Run } from 'game/server/run/Run';
import { RunRecords } from 'game/server/run/RunRecords';
import type { ConditionId } from 'game/shared/Config';
import * as Config from 'game/shared/Config';
import { type DawnSummary, Remotes } from 'game/shared/Remotes';
import { SystemLines } from 'game/shared/story/SystemLines';
import { writeWorld } from 'game/shared/WorldState';
import { DayNight } from './DayNight';
import { RedMoonPillar } from './RedMoonPillar';

type NightLook = Partial<ExtractMembers<ColorCorrectionEffect, Tweenable>>;
const LOOK: Record<'Roja' | 'Ciega', NightLook> = {
  Roja: {
    TintColor: Color3.fromRGB(255, 120, 110),
    Brightness: -0.05,
    Contrast: 0.15,
    Saturation: 0.2,
  },
  Ciega: {
    TintColor: Color3.fromRGB(200, 200, 215),
    Brightness: -0.2,
    Contrast: 0.2,
    Saturation: -0.3,
  },
};
const NEUTRAL: NightLook = {
  TintColor: new Color3(1, 1, 1),
  Brightness: 0,
  Contrast: 0,
  Saturation: 0,
};

const DAWN_COLLECTIBLE_CHANCE = 0.1;

function exclusive(a: ConditionId, b: ConditionId): boolean {
  return Config.CONDITIONS_EXCLUSIVE.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
}

// ¿El Final 3 está cargado? (5 peticiones del visitante cumplidas por alguien presente)
function final3Loaded(): boolean {
  if (!Run.rules().storyOn) {
    return false; // el modo difícil no tiene Final 3
  }
  return Players.GetPlayers().some(
    (player) => Collection.count(player, 'requests') >= Config.VISITOR_REQUESTS_NEEDED,
  );
}

class NightConditions {
  readonly survived = new Signal<[night: number]>(); // el amanecer de esa noche ya se cobró (Endings, métricas)
  readonly dawnSettled = new Signal(); // el amanecer terminó: ya se pagó y se leyeron las banderas de la noche

  // Gancho del modo difícil: cada sistema que anuncia algo al atardecer (lámpara, entrada al
  // refugio, niebla, variante…) agrega aquí una función que devuelve su línea (o undefined).
  // Las líneas se suman al aviso del atardecer y al texto de la noche (NightModText).
  readonly announcers: (() => string | undefined)[] = [];
  // Modo difícil: añade al resumen del amanecer lo que el hijo aprendió. Lo asigna HardServer.
  dawnExtras?: (summary: DawnSummary) => void;

  private conds: ConditionId[] = []; // condiciones de la noche que viene (o la actual)
  private condsNight = -1; // para qué noche se tiraron
  private effect!: ColorCorrectionEffect;
  private redSeen = false; // la luz de la visión sale una sola vez por partida
  private pillar?: RedMoonPillar;
  private lastPaidNight = 0; // el día sin fin cobra antes del amanecer siguiente

  start() {
    this.effect = new Instance('ColorCorrectionEffect');
    this.effect.Name = 'NightMod';
    this.effect.Parent = Lighting;
    this.publish();
    writeWorld('RedMoon', false);
    DayNight.duskStarted.connect(() => this.onDusk());
    DayNight.nightStarted.connect(() => this.onNight());
    DayNight.dayStarted.connect(() => this.onDay());
    // El día que no termina cuenta como noche sobrevivida (con su multiplicador)
    DayNight.endlessDayEnded.connect(() => this.payDawn(DayNight.getDay(), Run.dayFlags.dawnMult ?? 1));
    Run.restarted.connect(() => {
      this.redSeen = false;
      this.lastPaidNight = 0;
    });
    task.spawn(() => {
      while (true) {
        this.trackOutside(task.wait(1));
      }
    });
  }

  number(): number {
    return DayNight.getDay();
  }

  conditions(): ConditionId[] {
    return this.conds;
  }

  has(id: ConditionId): boolean {
    return this.conds.includes(id);
  }

  isRedMoon(): boolean {
    return DayNight.getPhase() === 'Night' && this.has('Roja');
  }

  // Suma de los bonos de condición de esta noche (Roja + De Muchos = +90 %).
  conditionBonus(): number {
    let bonus = 0;
    for (const id of this.conds) {
      bonus += Config.CONDITIONS[id].bonus;
    }
    return bonus;
  }

  // Atardecer, noche y amanecer ----------------------------------------------------------

  private onDusk() {
    this.decide(DayNight.getDay());
    const text = this.publish();
    if (text !== '') {
      Remotes.Notify.fireAll(SystemLines.duskConditions(text));
    }
  }

  private onNight() {
    const night = DayNight.getDay();
    this.decide(night); // por si no hubo atardecer (el hijo madruga lo acorta, no lo quita)
    this.publish();
    const red = this.has('Roja');
    writeWorld('RedMoon', red);
    if (red && !this.redSeen) {
      this.redSeen = true;
      Remotes.Notify.fireAll(SystemLines.redMoon);
      this.pillar = new RedMoonPillar(night);
    }
    let look = NEUTRAL;
    if (red) {
      look = LOOK.Roja;
    } else if (this.has('Ciega')) {
      look = LOOK.Ciega;
    }
    TweenService.Create(this.effect, new TweenInfo(5), look).Play();
    if (this.conds.size() >= 3) {
      Run.awardAll('tres_condiciones');
    }
    for (const player of Players.GetPlayers()) {
      const profile = PlayerData.get(player);
      if (profile) {
        profile.outsideNight = 0;
      }
    }
  }

  private onDay() {
    writeWorld('RedMoon', false);
    this.pillar?.destroy();
    this.pillar = undefined;
    TweenService.Create(this.effect, new TweenInfo(5), NEUTRAL).Play();
    const previousNight = DayNight.getDay() - 1;
    if (previousNight >= 1) {
      // El hijo madruga (dawnMult) y la Vigilia completa (vigilMult) multiplican el bono
      const nightFlags = Run.nightFlags;
      this.payDawn(previousNight, (nightFlags.dawnMult ?? 1) * (nightFlags.vigilMult ?? 1));
    }
    this.conds = [];
    this.condsNight = -1;
    this.publish();
    this.dawnSettled.fire();
  }

  // Cobra la noche `night` para todos (una sola vez). eventMult viene de los eventos.
  private payDawn(night: number, eventMult: number) {
    if (night <= this.lastPaidNight) {
      return;
    }
    this.lastPaidNight = night;
    let spiralExtra = 0;
    const conditionList = [...this.conds];
    for (const player of Players.GetPlayers()) {
      const profile = PlayerData.get(player);
      if (!profile || profile.out) {
        continue;
      }
      const summary: DawnSummary = {
        night,
        died: profile.diedNight === night,
        delivered: Run.deliveredCount(),
        total: Config.LOST_ITEMS.size(),
        conditions: conditionList,
        bonus: 0,
        streak: profile.streak,
        outside: false,
        crackHealed: false,
        grietaHealed: false,
        record: 0,
        newBest: false,
      };
      if (!summary.died) {
        this.rewardSurvivor(player, profile, summary, eventMult);
      } else if (profile.diedNight - 1 === profile.prevDiedNight) {
        // Red contra espirales: dos noches seguidas muerto → el día vende +50 % y la piedad sube
        profile.spiralDay = DayNight.getDay();
        spiralExtra = 1;
      }
      // Récord: noches sobrevividas (aunque hoy muriera, llegó hasta aquí)
      const survivedTo = summary.died ? night - 1 : night;
      // Cada modo tiene sus récords: una partida dura nunca toca los normales (RunRecords).
      const best = Collection.records(player, Run.mode()).best;
      if (survivedTo > 0) {
        RunRecords.dawn(player, survivedTo, best);
      }
      summary.record = math.max(best, survivedTo);
      summary.newBest = survivedTo > best;
      this.dawnExtras?.(summary);
      profile.outsideNight = 0;
      PlayerData.sync(player);
      Remotes.Dawn.fireClient(player, summary);
    }
    Run.dawnPity(spiralExtra);
    this.survived.fire(night);
  }

  // Sobrevivió la noche: bono, racha, curaciones y logros. Anota todo en `summary`.
  private rewardSurvivor(player: Player, profile: PlayerProfile, summary: DawnSummary, eventMult: number) {
    const night = summary.night;
    profile.streak += 1;
    profile.cleanNights += 1;
    const streakBonus = math.min(Config.STREAK_BONUS_CAP, Config.STREAK_BONUS_STEP * profile.streak);
    const outside = profile.outsideNight >= Config.OUTSIDE_BONUS_SECONDS;
    const bonus =
      (Config.DAWN_BONUS_BASE + Config.DAWN_BONUS_PER_NIGHT * night) *
      (1 + this.conditionBonus()) *
      (1 + streakBonus) *
      (outside ? Config.OUTSIDE_BONUS_MULT : 1) *
      eventMult;
    summary.bonus = math.floor(bonus + 0.5);
    summary.streak = profile.streak;
    summary.outside = outside;
    profile.money += summary.bonus;
    const rules = Run.rules();
    if (profile.cleanNights >= rules.crackSelfHealNights && profile.cracked.size() > 0) {
      profile.cracked.clear();
      summary.crackHealed = true;
    }
    if (profile.grietas > 0 && profile.cleanNights % rules.grietaHealNights === 0) {
      profile.grietas -= 1;
      summary.grietaHealed = true;
    }
    const achievement = rules.nightAchievement(night);
    if (achievement !== undefined) {
      Collection.award(player, achievement);
    }
    if (outside && summary.conditions.includes('Roja')) {
      Collection.award(player, 'roja_afuera');
    }
    Collection.rollCollectible(player, DAWN_COLLECTIBLE_CHANCE);
  }

  // Condiciones --------------------------------------------------------------------------

  // Tira las condiciones de la noche `night` (una vez por noche).
  private decide(night: number) {
    if (this.condsNight === night) {
      return;
    }
    this.condsNight = night;
    this.conds = [];
    if (Run.hasMod('SiempreRoja')) {
      this.conds.push('Roja');
    }
    const rules = Run.rules();
    if (night < rules.conditionsFromNight) {
      return;
    }
    const rng = Run.rng('conditions', night);
    let wanted = 1;
    if (rng.NextNumber() < rules.doubleChance(night)) {
      wanted += 1;
    }
    if (night >= Config.TRIPLE_FROM_NIGHT && rng.NextNumber() < Config.TRIPLE_CHANCE) {
      wanted += 1;
    }
    const redWeight = final3Loaded() ? Config.FINAL3_RED_WEIGHT : 1;
    while (this.conds.size() < wanted) {
      const pool: {
        id: ConditionId;
        weight: number;
      }[] = [];
      let total = 0;
      for (const id of Config.CONDITION_ORDER) {
        const allowed =
          !this.conds.includes(id) &&
          night >= (Config.CONDITIONS[id].fromNight ?? 0) &&
          this.conds.every((other) => !exclusive(id, other));
        if (!allowed) {
          continue;
        }
        const weight = id === 'Roja' ? redWeight : 1;
        pool.push({ id, weight });
        total += weight;
      }
      if (total <= 0) {
        break;
      }
      let roll = rng.NextNumber() * total;
      for (const entry of pool) {
        roll -= entry.weight;
        if (roll <= 0) {
          this.conds.push(entry.id);
          break;
        }
      }
    }
  }

  // Publica las condiciones (más lo que anuncian los `announcers`) y devuelve su texto ("" si no hay).
  private publish(): string {
    writeWorld('NightConds', HttpService.JSONEncode(this.conds));
    const lines = this.conds.map((id) => SystemLines.nightMods[id]);
    for (const announce of this.announcers) {
      const line = announce();
      if (line !== undefined && line !== '') {
        lines.push(line);
      }
    }
    const text = lines.join('  ·  ');
    writeWorld('NightModText', text);
    return text;
  }

  // Segundos afuera de cada jugador vivo esta noche (bono ×1.5).
  private trackOutside(dt: number) {
    if (DayNight.getPhase() !== 'Night') {
      return;
    }
    for (const player of Players.GetPlayers()) {
      const profile = PlayerData.get(player);
      const character = player.Character;
      const root = character?.FindFirstChild('HumanoidRootPart') as BasePart | undefined;
      const humanoid = character?.FindFirstChildOfClass('Humanoid');
      if (profile && root && humanoid && humanoid.Health > 0 && !Config.isInRefuge(root.Position)) {
        profile.outsideNight += dt;
      }
    }
  }
}

export const Nights = new NightConditions();
