// Mini-jefes del modo difícil (docs/modo-dificil.md, secciones 8 y 13).
// N10: El que no duerme (primera mitad de noche sin respiros, +200 monedas y logro hard_noche10).
// N15: El Imitador (sonidos de engaño y logro hard_noche15).
// N20: El Hijo Mayor (doble tamaño, 3 embestidas seguidas, rompe un lugar alto y logro hard_noche20).
// N25+: Un mini-jefe al azar cada 5 noches sin repetir el anterior.
import { Players, RunService } from '@rbxts/services';
import { Collection } from 'common/server/Collection';
import { DayNight } from 'game/server/cycle/DayNight';
import { Nights } from 'game/server/cycle/Nights';
import { PlayerData } from 'game/server/run/PlayerData';
import { Run } from 'game/server/run/Run';
import * as Config from 'game/shared/Config';
import { HardStory } from 'game/shared/story/hard/HardStory';
import type { HuntVariant } from '../hunt/HardSon';
import { HighPlaces } from '../tools/HighPlaces';
import { Mimic } from './Mimic';

const H = Config.HardMode;

export type BossId = 'insomniac' | 'mimic' | 'elder';

const ALL_BOSSES: BossId[] = ['insomniac', 'mimic', 'elder'];

class BossSystem {
  private started = false;
  private forcedBoss?: BossId;
  private activeBossTonight?: BossId;
  private lastLateBoss?: BossId;
  private lastAnnouncedNight = 0;

  start() {
    if (this.started) {
      return;
    }
    this.started = true;

    DayNight.nightStarted.connect(() => this.onNight());
    DayNight.dayStarted.connect(() => this.onDay());
    Nights.survived.connect((night) => this.onSurvived(night));
    Nights.announcers.push(() => this.announceTonight());

    Run.restarted.connect(() => this.reset());

    if (RunService.IsStudio()) {
      this.exposeStudioHelpers();
    }
  }

  activeBoss(): BossId | undefined {
    return this.activeBossTonight;
  }

  // Modificadores que el jefe aplica a la variante del hijo principal.
  bossVariant(): Partial<HuntVariant> | undefined {
    if (this.activeBossTonight === 'elder') {
      return {
        scale: H.BOSS_SCALE_ELDER,
        chainCharges: H.ELDER_CHARGES,
      };
    }
    return undefined;
  }

  setForced(boss?: BossId) {
    this.forcedBoss = boss;
  }

  // Determina qué jefe corresponde a la noche indicada.
  bossForNight(night: number): BossId | undefined {
    if (this.forcedBoss !== undefined) {
      return this.forcedBoss;
    }
    if (night === 10) {
      return 'insomniac';
    }
    if (night === 15) {
      return 'mimic';
    }
    if (night === 20) {
      return 'elder';
    }
    if (night >= 25 && night % H.BOSS_EVERY_LATE === 0) {
      const pool = ALL_BOSSES.filter((b) => b !== this.lastLateBoss);
      const rng = Run.rng('boss', night);
      return pool[rng.NextInteger(0, pool.size() - 1)];
    }
    return undefined;
  }

  private onNight() {
    const night = DayNight.getDay();
    this.activeBossTonight = this.bossForNight(night);
    if (!this.activeBossTonight) {
      return;
    }

    if (night >= 25 && night % H.BOSS_EVERY_LATE === 0) {
      this.lastLateBoss = this.activeBossTonight;
    }

    if (this.activeBossTonight === 'insomniac') {
      Run.nightFlags.noBreathers = true;
      task.spawn(() => {
        while (DayNight.getPhase() === 'Night' && this.activeBossTonight === 'insomniac') {
          task.wait(0.25);
          if (DayNight.progress() >= 0.5) {
            Run.nightFlags.noBreathers = false;
            break;
          }
        }
      });
    } else if (this.activeBossTonight === 'mimic') {
      Mimic.setActiveTonight(true);
    } else if (this.activeBossTonight === 'elder') {
      HighPlaces.breakOne(night);
    }
  }

  private onDay() {
    this.activeBossTonight = undefined;
  }

  private onSurvived(night: number) {
    const boss = this.bossForNight(night);
    if (!boss) {
      return;
    }

    if (boss === 'insomniac') {
      const reward = H.BOSS_REWARD[10] ?? 200;
      for (const player of Players.GetPlayers()) {
        const profile = PlayerData.get(player);
        if (!profile || profile.out) {
          continue;
        }
        PlayerData.addMoney(player, reward);
        Collection.award(player, 'hard_noche10');
      }
    } else if (boss === 'mimic') {
      for (const player of Players.GetPlayers()) {
        const profile = PlayerData.get(player);
        if (!profile || profile.out) {
          continue;
        }
        Collection.award(player, 'hard_noche15');
      }
    } else if (boss === 'elder') {
      for (const player of Players.GetPlayers()) {
        const profile = PlayerData.get(player);
        if (!profile || profile.out) {
          continue;
        }
        Collection.award(player, 'hard_noche20');
      }
    }
  }

  private announceTonight(): string | undefined {
    const night = DayNight.getDay();
    if (night <= this.lastAnnouncedNight) {
      return undefined;
    }
    this.lastAnnouncedNight = night;

    const boss = this.bossForNight(night);
    if (!boss) {
      return undefined;
    }

    if (boss === 'insomniac') {
      return HardStory.bossInsomniac;
    }
    if (boss === 'mimic') {
      return HardStory.bossMimic;
    }
    if (boss === 'elder') {
      return HardStory.bossElder;
    }
    return undefined;
  }

  private reset() {
    this.forcedBoss = undefined;
    this.activeBossTonight = undefined;
    this.lastLateBoss = undefined;
    this.lastAnnouncedNight = 0;
  }

  private exposeStudioHelpers() {
    const globals = _G as unknown as { hardBoss?: (boss?: BossId) => void };
    globals.hardBoss = (boss?: BossId) => {
      this.setForced(boss);
      print(`[Bosses] forzado a ${boss !== undefined ? boss : 'automático'}`);
    };
  }
}

export const Bosses = new BossSystem();
