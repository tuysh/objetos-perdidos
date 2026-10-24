// Variantes de cazador del modo difícil (docs/modo-dificil.md, sección 8, Noche 21+).
// Rota diariamente entre las 4 variantes sin repetir la de la noche anterior.
// Rastreador: sigue el rastro de olor con cualquier peso de bolsa y oye x1.5.
// Acechador: no se ve a más de 20 studs, pero su respiración se oye el doble de lejos (80 studs).
// Embestidor: embiste cada 4 s, pero queda aturdido 3 s cada vez que falla.
// Paciente: sus búsquedas duran 60 s y espera en la puerta del refugio aunque no lo haya aprendido.
import { RunService } from '@rbxts/services';
import { DayNight } from 'game/server/cycle/DayNight';
import { Nights } from 'game/server/cycle/Nights';
import { Run } from 'game/server/run/Run';
import * as Config from 'game/shared/Config';
import { HardStory } from 'game/shared/story/hard/HardStory';
import type { HuntVariant } from '../hunt/HardSon';

const H = Config.HardMode;

export type VariantId = 'tracker' | 'stalker' | 'charger' | 'patient';

const ALL_VARIANTS: VariantId[] = ['tracker', 'stalker', 'charger', 'patient'];

class VariantSystem {
  private started = false;
  private forcedVariant?: VariantId;
  private activeVariantTonight?: VariantId;
  private lastVariant?: VariantId;
  private lastAnnouncedNight = 0;

  start() {
    if (this.started) {
      return;
    }
    this.started = true;

    DayNight.nightStarted.connect(() => this.onNight());
    DayNight.dayStarted.connect(() => this.onDay());
    Nights.announcers.push(() => this.announceTonight());

    Run.restarted.connect(() => this.reset());

    if (RunService.IsStudio()) {
      this.exposeStudioHelpers();
    }
  }

  activeVariant(): VariantId | undefined {
    return this.activeVariantTonight;
  }

  // Modificadores de HuntVariant según la variante activa.
  huntVariant(): Partial<HuntVariant> | undefined {
    if (!this.activeVariantTonight) {
      return undefined;
    }
    if (this.activeVariantTonight === 'tracker') {
      return {
        hearMult: H.TRACKER_HEAR_MULT,
        tracksAnyScent: true,
      };
    }
    if (this.activeVariantTonight === 'stalker') {
      return {
        detectMax: H.STALKER_SIGHT,
        breathDistMult: H.STALKER_BREATH_MULT,
      };
    }
    if (this.activeVariantTonight === 'charger') {
      return {
        chargeCooldown: H.CHARGER_COOLDOWN,
        stunOnMiss: H.CHARGER_STUN,
      };
    }
    if (this.activeVariantTonight === 'patient') {
      return {
        searchTime: H.PATIENT_SEARCH,
        alwaysDoorWait: true,
      };
    }
    return undefined;
  }

  setForced(variant?: VariantId) {
    this.forcedVariant = variant;
  }

  variantForNight(night: number): VariantId | undefined {
    if (this.forcedVariant !== undefined) {
      return this.forcedVariant;
    }
    if (night < H.HEAT_LATE_FROM) {
      return undefined;
    }
    const pool = ALL_VARIANTS.filter((v) => v !== this.lastVariant);
    const rng = Run.rng('variant', night);
    return pool[rng.NextInteger(0, pool.size() - 1)];
  }

  private onNight() {
    const night = DayNight.getDay();
    this.activeVariantTonight = this.variantForNight(night);
    if (this.activeVariantTonight) {
      this.lastVariant = this.activeVariantTonight;
    }
  }

  private onDay() {
    this.activeVariantTonight = undefined;
  }

  private announceTonight(): string | undefined {
    const night = DayNight.getDay();
    if (night <= this.lastAnnouncedNight) {
      return undefined;
    }
    this.lastAnnouncedNight = night;

    const variant = this.variantForNight(night);
    if (!variant) {
      return undefined;
    }

    if (variant === 'tracker') {
      return HardStory.variantTracker;
    }
    if (variant === 'stalker') {
      return HardStory.variantStalker;
    }
    if (variant === 'charger') {
      return HardStory.variantCharger;
    }
    if (variant === 'patient') {
      return HardStory.variantPatient;
    }
    return undefined;
  }

  private reset() {
    this.forcedVariant = undefined;
    this.activeVariantTonight = undefined;
    this.lastVariant = undefined;
    this.lastAnnouncedNight = 0;
  }

  private exposeStudioHelpers() {
    const globals = _G as unknown as { hardVariant?: (variant?: VariantId) => void };
    globals.hardVariant = (variant?: VariantId) => {
      this.setForced(variant);
      print(`[Variants] forzado a ${variant !== undefined ? variant : 'automático'}`);
    };
  }
}

export const Variants = new VariantSystem();
