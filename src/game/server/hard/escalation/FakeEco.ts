// Eco falso del modo difícil (docs/modo-dificil.md, secciones 8 y 13, Noches 16-17+).
// Aparece en la niebla lejos de los jugadores y del Eco real (>= 60 studs).
// No tiene luz en el collar (el real sí la lleva).
// Ladra cada 20 s. Si un jugador se acerca a < 8 studs, emite un gruñido previo de 1 s,
// se desvanece y genera un señuelo acústico fuerte que atrae al cazador a esa posición.
import { Players, RunService, Workspace } from '@rbxts/services';
import * as Sfx from 'common/shared/Sfx';
import { aliveBody, flat, REFUGE_CENTER } from 'game/server/creatures/PreyKit';
import { DayNight } from 'game/server/cycle/DayNight';
import { Run } from 'game/server/run/Run';
import { TerrainGen } from 'game/server/world/TerrainGen';
import * as CompanionLook from 'game/shared/appearances/Companion';
import * as Config from 'game/shared/Config';
import { Noise } from '../Noise';
import { Lures } from '../tools/Lures';
import { Escalation } from './Escalation';

const H = Config.HardMode;

class FakeEcoSystem {
  private started = false;
  private forcedActive?: boolean;
  private model?: Model;
  private triggered = false;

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

  setForced(active?: boolean) {
    this.forcedActive = active;
  }

  private onNight() {
    if (Run.mode() !== 'hard') {
      return;
    }
    const night = DayNight.getDay();
    const shouldSpawn =
      this.forcedActive !== undefined
        ? this.forcedActive
        : Escalation.active('fakeEco', night) || night >= 16;

    if (!shouldSpawn) {
      return;
    }

    task.spawn(() => this.spawnFakeEco(night));
  }

  private onDay() {
    this.despawn();
  }

  private reset() {
    this.forcedActive = undefined;
    this.despawn();
  }

  private despawn() {
    this.triggered = false;
    if (this.model) {
      this.model.Destroy();
      this.model = undefined;
    }
  }

  private spawnFakeEco(night: number) {
    this.despawn();
    const spot = this.pickSpawnSpot(night);
    if (!spot) {
      return;
    }

    const groundY = TerrainGen.groundAt(spot.X, spot.Z);
    const cf = new CFrame(new Vector3(spot.X, groundY + 1.2, spot.Z));
    const ecoBody = CompanionLook.assemble('FakeEco', cf, false, 0);
    this.model = ecoBody.model;
    const root = ecoBody.root;
    root.Anchored = true;
    root.CanCollide = false;
    this.model.Parent = Workspace;

    task.spawn(() => this.ecoLoop(root, night));
  }

  // Encuentra un punto a >= FAKE_ECO_MIN_DIST (60 studs) de todos los jugadores y del refugio.
  private pickSpawnSpot(night: number): Vector3 | undefined {
    const rng = Run.rng('fakeeco', night);
    const attempts = 16;
    for (let i = 0; i < attempts; i++) {
      const angle = rng.NextNumber(0, math.pi * 2);
      const dist = rng.NextNumber(70, 180);
      const x = REFUGE_CENTER.X + math.cos(angle) * dist;
      const z = REFUGE_CENTER.Z + math.sin(angle) * dist;
      const pos = new Vector3(x, 0, z);

      let valid = true;
      for (const player of Players.GetPlayers()) {
        const body = aliveBody(player);
        if (body && flat(body.root.Position).sub(flat(pos)).Magnitude < H.FAKE_ECO_MIN_DIST) {
          valid = false;
          break;
        }
      }
      if (valid) {
        return pos;
      }
    }
    return undefined;
  }

  private ecoLoop(root: BasePart, night: number) {
    let lastBark = os.clock();
    while (
      this.model &&
      this.model.Parent &&
      DayNight.getPhase() === 'Night' &&
      DayNight.getDay() === night
    ) {
      task.wait(0.5);
      if (this.triggered || !this.model || !this.model.Parent) {
        break;
      }

      const now = os.clock();
      // Ladrido periódico cada 20 s
      if (now - lastBark >= 20) {
        lastBark = now;
        Sfx.at(root, 'eco.bark', { volume: 0.9, maxDistance: 100 });
      }

      // Revisa proximidad de jugadores
      for (const player of Players.GetPlayers()) {
        const body = aliveBody(player);
        if (!body) {
          continue;
        }
        const dist = flat(body.root.Position).sub(flat(root.Position)).Magnitude;
        if (dist <= H.FAKE_ECO_TRIGGER_DIST) {
          this.triggerTrap(root.Position);
          return;
        }
      }
    }
  }

  // Señal previa §13: gruñido de 1 s, se desvanece y atrae al cazador
  private triggerTrap(position: Vector3) {
    if (this.triggered) {
      return;
    }
    this.triggered = true;

    Sfx.at(position, 'son.growl', { volume: 2, maxDistance: 80 });
    task.wait(1);

    this.despawn();

    // Emite ruido de ladrido fuerte y añade un señuelo en la posición
    Noise.emit(position, 60, 'bark');
    Lures.add({
      kind: 'bark',
      position,
      radius: 60,
      until: os.clock() + 15,
    });
  }

  private exposeStudioHelpers() {
    const globals = _G as unknown as { hardFakeEco?: (active?: boolean) => void };
    globals.hardFakeEco = (active?: boolean) => {
      this.setForced(active);
      print(`[FakeEco] forzado a ${active !== undefined ? active : 'automático'}`);
    };
  }
}

export const FakeEco = new FakeEcoSystem();
