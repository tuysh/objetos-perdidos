// Manada del modo difícil (docs/modo-dificil.md, secciones 8 y 9, Noche 9+).
// A partir de la Noche 9 aparece un segundo hijo, más chico:
// 20 % más lento (0.8), daño 25, escala 0.6, huye de la luz, no entra al refugio
// y utiliza movimiento directo (usesPath = false).
// La carta Nido de crías (Run.nightFlags.packExtra) puede sumar una cría adicional.
import { RunService } from '@rbxts/services';
import { Run } from 'game/server/run/Run';
import * as Config from 'game/shared/Config';
import type { HuntVariant } from '../hunt/HardSon';

const H = Config.HardMode;

export const PACK_VARIANT: HuntVariant = {
  scale: H.PACK_SCALE,
  speedMult: H.PACK_SPEED_MULT,
  damage: H.PACK_DAMAGE,
  usesPath: false,
  canEnterShelter: false,
  fearsLight: true,
};

class PackSystem {
  private started = false;
  private forcedPackCount?: number;

  start() {
    if (this.started) {
      return;
    }
    this.started = true;

    Run.restarted.connect(() => {
      this.forcedPackCount = undefined;
    });

    if (RunService.IsStudio()) {
      this.exposeStudioHelpers();
    }
  }

  // Cuántos cachorros / hijos chicos deben spawnear esta noche.
  count(night: number): number {
    if (this.forcedPackCount !== undefined) {
      return this.forcedPackCount;
    }
    if (night < H.PACK_FROM) {
      return 0;
    }
    let amount = 1;
    if (Run.nightFlags.packExtra === true) {
      amount += 1;
    }
    return amount;
  }

  // Variante aplicada a las crías de la manada.
  variant(): HuntVariant {
    return PACK_VARIANT;
  }

  setForced(count?: number) {
    this.forcedPackCount = count;
  }

  private exposeStudioHelpers() {
    const globals = _G as unknown as { hardPack?: (count?: number) => void };
    globals.hardPack = (count?: number) => {
      this.setForced(count);
      print(`[Pack] forzado a ${count !== undefined ? count : 'automático'}`);
    };
  }
}

export const Pack = new PackSystem();
