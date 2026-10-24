// Falso amanecer del modo difícil (docs/modo-dificil.md, secciones 8 y 13, Noches 11-12).
// Con 20 % de probabilidad en N11-12, al 85 % de la noche (FALSE_DAWN_AT) el cielo aclara
// del lado equivocado y suena el amanecer durante 25 s, pero la noche SIGUE.
// HardHunt coloca al hijo en la puerta exterior del refugio y embosca a quien salga.
import { RunService } from '@rbxts/services';
import { Signal } from 'common/shared/Signal';
import { DayNight } from 'game/server/cycle/DayNight';
import { Run } from 'game/server/run/Run';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { readWorld, writeWorld } from 'game/shared/WorldState';
import { Escalation } from './Escalation';

const H = Config.HardMode;

class FalseDawnSystem {
  readonly triggered = new Signal();

  private started = false;
  private active = false;
  private triggeredTonight = false;

  start() {
    if (this.started) {
      return;
    }
    this.started = true;
    writeWorld('FalseDawn', false);

    DayNight.nightStarted.connect(() => this.onNight());
    DayNight.dayStarted.connect(() => this.onDawn());
    DayNight.falseDawnEnded.connect(() => this.onEnd());
    Run.restarted.connect(() => this.reset());

    if (RunService.IsStudio()) {
      this.exposeStudioHelpers();
    }
  }

  isActive(): boolean {
    return this.active || readWorld('FalseDawn') === true;
  }

  // Disparo manual (Studio) o programado por progreso
  trigger() {
    if (this.active || DayNight.getPhase() !== 'Night') {
      return;
    }
    this.active = true;
    this.triggeredTonight = true;
    writeWorld('FalseDawn', true);
    Remotes.FalseDawn.fireAll(true);
    DayNight.falseDawn(H.FALSE_DAWN_LENGTH);
    this.triggered.fire();
  }

  private onNight() {
    this.triggeredTonight = false;
    this.active = false;
    writeWorld('FalseDawn', false);

    if (Run.mode() !== 'hard') {
      return;
    }
    const night = DayNight.getDay();
    const isEligibleNight =
      (H.FALSE_DAWN_NIGHTS as readonly number[]).includes(night) ||
      (night >= 25 && Escalation.todaysExtraRule(night) === 'falseDawn');

    if (!isEligibleNight) {
      return;
    }

    const rng = Run.rng('falsedawn', night);
    if (rng.NextNumber() >= H.FALSE_DAWN_CHANCE) {
      return;
    }

    task.spawn(() => {
      while (DayNight.getPhase() === 'Night' && !this.triggeredTonight) {
        task.wait(0.25);
        if (DayNight.progress() >= H.FALSE_DAWN_AT) {
          this.trigger();
          break;
        }
      }
    });
  }

  private onEnd() {
    this.active = false;
    writeWorld('FalseDawn', false);
    Remotes.FalseDawn.fireAll(false);
  }

  private onDawn() {
    this.onEnd();
    this.triggeredTonight = false;
  }

  private reset() {
    this.onEnd();
    this.triggeredTonight = false;
  }

  private exposeStudioHelpers() {
    const globals = _G as unknown as {
      hardFalseDawn?: () => void;
      hard?: { falseDawn?: () => void };
    };
    globals.hardFalseDawn = () => {
      this.trigger();
      print('[FalseDawn] Falso amanecer forzado por comando');
    };
    if (globals.hard === undefined) {
      globals.hard = {};
    }
    globals.hard.falseDawn = globals.hardFalseDawn;
  }
}

export const FalseDawn = new FalseDawnSystem();
