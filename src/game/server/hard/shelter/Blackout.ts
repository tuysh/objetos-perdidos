// Blackout (docs/modo-dificil.md, secciones 7 y 8): apagón del refugio en el modo difícil.
// En noches 14, 17, 20... (cada 3 noches desde la 14) el refugio se queda sin luz, salvo que
// los jugadores hayan comprado el Generador propio. El interruptor queda bloqueado.
// Para arreglarlo, un jugador debe cavar 3 veces con la pala en el generador exterior (a oscuras,
// a 40–70 studs del refugio, con ruido 40). Al tercer golpe la energía regresa.

import { RunService, Workspace } from '@rbxts/services';
import * as Sfx from 'common/shared/Sfx';
import { DayNight } from 'game/server/cycle/DayNight';
import { Digging } from 'game/server/economy/Digging';
import { Run } from 'game/server/run/Run';
import { TerrainGen } from 'game/server/world/TerrainGen';
import { World } from 'game/server/world/World';
import * as HardRefuge from 'game/shared/appearances/HardRefuge';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { HardStory } from 'game/shared/story/hard/HardStory';

const H = Config.HardMode;
const SPECIAL_GENERATOR_KEY = 'Generador';

class BlackoutSystem {
  private started = false;
  private isBlackoutActive = false;
  private generatorModel?: Model;

  start() {
    if (this.started) {
      return;
    }
    this.started = true;

    DayNight.nightStarted.connect(() => this.onNight());
    DayNight.dayStarted.connect(() => this.onDay());
    Run.restarted.connect(() => this.reset());

    if (RunService.IsStudio()) {
      this.exposeStudioHelpers();
    }
  }

  isActive(): boolean {
    return this.isBlackoutActive;
  }

  private onNight() {
    if (!Run.isHard()) {
      return;
    }

    const night = DayNight.getDay();
    // Noches 14, 17, 20... una de cada 3 desde la 14
    const isBlackoutNight = night >= H.BLACKOUT_FROM && (night - H.BLACKOUT_FROM) % H.BLACKOUT_EVERY === 0;
    if (!isBlackoutNight) {
      return;
    }

    // El Generador propio del refugio evita el apagón por completo
    if (World.has('Generator')) {
      return;
    }

    this.startBlackout(night);
  }

  private startBlackout(night: number) {
    this.isBlackoutActive = true;
    World.lightsLocked = () => this.isBlackoutActive;
    World.setLights(false);
    Remotes.Notify.fireAll(HardStory.blackout);

    // Ubicación aleatoria del generador exterior a 40–70 studs del refugio
    const center = Config.REFUGE_CENTER;
    const rng = Run.rng('blackout', night);
    const angle = rng.NextNumber() * 2 * math.pi;
    const dist = rng.NextNumber() * 30 + 40; // 40 a 70 studs
    const x = center.X + math.cos(angle) * dist;
    const z = center.Z + math.sin(angle) * dist;
    const y = TerrainGen.groundAt(x, z);
    const pos = new Vector3(x, y, z);

    this.cleanupGenerator();
    const cf = CFrame.lookAt(pos, new Vector3(center.X, pos.Y, center.Z));
    this.generatorModel = HardRefuge.fieldGenerator(cf, Workspace);

    // Registra punto especial en Digging: requiere 3 golpes de pala
    Digging.addSpecial(SPECIAL_GENERATOR_KEY, pos, 3.5, H.GENERATOR_HITS, () => {
      this.fixGenerator();
    });
  }

  // Al 3.er golpe de pala sobre el generador exterior
  private fixGenerator() {
    this.isBlackoutActive = false;
    World.lightsLocked = undefined;
    World.setLights(true);
    Digging.removeSpecial(SPECIAL_GENERATOR_KEY);
    Remotes.Notify.fireAll(HardStory.generatorFixed);
    Sfx.at(new Vector3(Config.REFUGE_CENTER.X, 0, Config.REFUGE_CENTER.Z), 'switch', {
      volume: 1,
      maxDistance: 60,
    });
    this.cleanupGenerator();
  }

  private onDay() {
    this.cleanup();
  }

  private reset() {
    this.cleanup();
  }

  private cleanup() {
    this.isBlackoutActive = false;
    World.lightsLocked = undefined;
    Digging.removeSpecial(SPECIAL_GENERATOR_KEY);
    this.cleanupGenerator();
  }

  private cleanupGenerator() {
    if (this.generatorModel) {
      this.generatorModel.Destroy();
      this.generatorModel = undefined;
    }
  }

  private exposeStudioHelpers() {
    const globals = _G as unknown as {
      hardBlackout?: (start?: boolean) => void;
    };
    globals.hardBlackout = (start = true) => {
      if (start) {
        this.startBlackout(DayNight.getDay());
      } else {
        this.fixGenerator();
      }
      print(`[Blackout] hardBlackout(${start}) ejecutado`);
    };
  }
}

export const Blackout = new BlackoutSystem();
