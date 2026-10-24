// El Imitador del modo difícil (docs/modo-dificil.md, sección 8, Noches 15+).
// En N15 (como mini-jefe) y desde N16 con 25 % de probabilidad por noche.
// Durante la noche emite sonidos falsos cada 20-40 s para engañar al jugador y tentarlo a moverse:
// - Ladrido lejano de Eco (40-70 studs).
// - Puerta del refugio abriéndose en la entrada.
// - Pasos del hijo detrás de un jugador fuera del refugio.
import { Players, RunService } from '@rbxts/services';
import * as Sfx from 'common/shared/Sfx';
import { aliveBody, REFUGE_CENTER } from 'game/server/creatures/PreyKit';
import { DayNight } from 'game/server/cycle/DayNight';
import { Run } from 'game/server/run/Run';
import { TerrainGen } from 'game/server/world/TerrainGen';
import * as Config from 'game/shared/Config';
import { Escalation } from './Escalation';

const H = Config.HardMode;

class MimicSystem {
  private started = false;
  private forcedActive?: boolean;
  private activeTonight = false;
  private mimicActiveAt = 0;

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

  // Activa el imitador para esta noche (usado por Bosses en N15).
  setActiveTonight(active: boolean) {
    this.activeTonight = active;
  }

  isActive(): boolean {
    return this.activeTonight;
  }

  // Última vez que se emitió un sonido de imitador (telemetría / «cómo te encontró»).
  lastActiveTime(): number {
    return this.mimicActiveAt;
  }

  setForced(active?: boolean) {
    this.forcedActive = active;
  }

  private onNight() {
    if (Run.mode() !== 'hard') {
      return;
    }
    const night = DayNight.getDay();

    if (this.forcedActive !== undefined) {
      this.activeTonight = this.forcedActive;
    } else if (night === H.MIMIC_FROM) {
      this.activeTonight = true;
    } else if (night >= H.MIMIC_LATE_FROM) {
      const isExtra = night >= 25 && Escalation.todaysExtraRule(night) === 'boss15';
      const rng = Run.rng('mimic', night);
      this.activeTonight = isExtra || rng.NextNumber() < H.MIMIC_CHANCE;
    } else {
      this.activeTonight = false;
    }

    if (this.activeTonight) {
      task.spawn(() => this.mimicLoop(night));
    }
  }

  private onDay() {
    this.activeTonight = false;
  }

  private reset() {
    this.forcedActive = undefined;
    this.activeTonight = false;
    this.mimicActiveAt = 0;
  }

  private mimicLoop(night: number) {
    const [minInterval, maxInterval] = H.MIMIC_INTERVAL;
    while (DayNight.getPhase() === 'Night' && this.activeTonight && DayNight.getDay() === night) {
      const interval = math.random(minInterval, maxInterval);
      task.wait(interval);
      if (DayNight.getPhase() !== 'Night' || !this.activeTonight) {
        break;
      }
      this.playRandomTrick();
    }
  }

  private playRandomTrick() {
    const trick = math.random(1, 3);
    this.mimicActiveAt = os.clock();

    if (trick === 1) {
      this.playFakeBark();
    } else if (trick === 2) {
      this.playFakeDoor();
    } else {
      this.playFakeSteps();
    }
  }

  // 1. Ladrido lejano de Eco a 40-70 studs de un jugador
  private playFakeBark() {
    const players = Players.GetPlayers();
    if (players.size() === 0) {
      return;
    }
    const randomPlayer = players[math.random(0, players.size() - 1)];
    const body = aliveBody(randomPlayer);
    if (!body) {
      return;
    }
    const angle = math.random() * math.pi * 2;
    const dist = math.random(40, 70);
    const origin = body.root.Position;
    const x = origin.X + math.cos(angle) * dist;
    const z = origin.Z + math.sin(angle) * dist;
    const y = TerrainGen.groundAt(x, z) + 1.5;
    const soundPos = new Vector3(x, y, z);

    Sfx.at(soundPos, 'eco.bark', { volume: 0.9, maxDistance: 90 });
  }

  // 2. Puerta del refugio abriéndose en la entrada
  private playFakeDoor() {
    const doorPos = REFUGE_CENTER.add(new Vector3(0, 2, -Config.REFUGE_RADIUS));
    Sfx.at(doorPos, 'door.open', { volume: 1, maxDistance: 80 });
  }

  // 3. Pasos de la criatura detrás de un jugador fuera del refugio
  private playFakeSteps() {
    for (const player of Players.GetPlayers()) {
      const body = aliveBody(player);
      if (!body) {
        continue;
      }
      const pos = body.root.Position;
      if (Config.isInRefuge(pos)) {
        continue;
      }
      // 10-15 studs a su espalda
      const behind = body.root.CFrame.PointToWorldSpace(new Vector3(0, 0, math.random(10, 15)));
      const y = TerrainGen.groundAt(behind.X, behind.Z) + 0.5;
      const soundPos = new Vector3(behind.X, y, behind.Z);

      Sfx.at(soundPos, 'son.step', { volume: 1, maxDistance: 45 });
      break;
    }
  }

  private exposeStudioHelpers() {
    const globals = _G as unknown as { hardMimic?: (active?: boolean) => void };
    globals.hardMimic = (active?: boolean) => {
      this.setForced(active);
      print(`[Mimic] forzado a ${active !== undefined ? active : 'automático'}`);
    };
  }
}

export const Mimic = new MimicSystem();
