// Niebla del modo difícil (docs/modo-dificil.md, sección 8, Noche 6+).
// En el atardecer de la Noche 6+, 50 % de probabilidad de niebla:
//   - Reduce la visibilidad a ~30 studs (WorldState 'Fog').
//   - El hijo multiplica su radio de escucha de ruidos x1.5 (HardMode.FOG_SON_HEAR_MULT).
//   - Anuncia su presencia al atardecer en Nights.announcers.
import { RunService } from '@rbxts/services';
import { DayNight } from 'game/server/cycle/DayNight';
import { Nights } from 'game/server/cycle/Nights';
import { Run } from 'game/server/run/Run';
import * as Config from 'game/shared/Config';
import { HardStory } from 'game/shared/story/hard/HardStory';
import { readWorld, writeWorld } from 'game/shared/WorldState';
import { Escalation } from './Escalation';

const H = Config.HardMode;

class FogSystem {
  private started = false;
  private fogActive = false;

  start() {
    if (this.started) {
      return;
    }
    this.started = true;
    writeWorld('Fog', false);

    DayNight.duskStarted.connect(() => this.onDusk());
    DayNight.dayStarted.connect(() => this.onDawn());
    Run.restarted.connect(() => this.reset());

    Nights.announcers.push(() => (this.fogActive ? HardStory.fogAnnounce : undefined));

    if (RunService.IsStudio()) {
      this.exposeStudioHelpers();
    }
  }

  isFog(): boolean {
    return this.fogActive || readWorld('Fog') === true;
  }

  private onDusk() {
    if (Run.mode() !== 'hard') {
      return;
    }
    const night = DayNight.getDay();
    if (!Escalation.active('fog', night)) {
      this.fogActive = false;
      writeWorld('Fog', false);
      return;
    }

    const rng = Run.rng('fog', night);
    const roll = rng.NextNumber();
    if (roll < H.FOG_CHANCE) {
      this.fogActive = true;
      writeWorld('Fog', true);
    } else {
      this.fogActive = false;
      writeWorld('Fog', false);
    }
  }

  private onDawn() {
    this.fogActive = false;
    writeWorld('Fog', false);
  }

  private reset() {
    this.fogActive = false;
    writeWorld('Fog', false);
  }

  private exposeStudioHelpers() {
    const globals = _G as unknown as {
      hardFog?: (active?: boolean) => void;
      hard?: { fog?: (active?: boolean) => void };
    };
    globals.hardFog = (active = true) => {
      this.fogActive = active;
      writeWorld('Fog', active);
      print(`[Fog] Niebla ${active ? 'activada' : 'desactivada'} por comando`);
    };
    if (globals.hard === undefined) {
      globals.hard = {};
    }
    globals.hard.fog = globals.hardFog;
  }
}

export const Fog = new FogSystem();
