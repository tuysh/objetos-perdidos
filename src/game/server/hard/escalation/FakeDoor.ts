// Puerta falsa del modo difícil (docs/modo-dificil.md, secciones 8 y 13, Noches 16-17+).
// Aparece en la niebla a FAKE_DOOR_DIST (40 studs) del refugio, sin luz fluorescente.
// Con ProximityPrompt 'Entrar'. Al interactuar:
// - Señal previa §13: sonido de puerta y gruñido de 1 s encarando al jugador.
// - Espera 1 s y lanza emboscada directa con HardHunt.ambush(player, anchor.CFrame).
// - Desaparece al amanecer y se limpia en Run.restarted.
import { RunService, Workspace } from '@rbxts/services';
import * as Sfx from 'common/shared/Sfx';
import { REFUGE_CENTER } from 'game/server/creatures/PreyKit';
import { DayNight } from 'game/server/cycle/DayNight';
import { Run } from 'game/server/run/Run';
import { TerrainGen } from 'game/server/world/TerrainGen';
import * as HardRefuge from 'game/shared/appearances/HardRefuge';
import * as Config from 'game/shared/Config';
import { HardStory } from 'game/shared/story/hard/HardStory';
import { HardHunt } from '../hunt/HardHunt';
import { Escalation } from './Escalation';

const H = Config.HardMode;

class FakeDoorSystem {
  private started = false;
  private forcedActive?: boolean;
  private anchor?: BasePart;
  private prompt?: ProximityPrompt;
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
        : Escalation.active('fakeDoor', night) || night >= 16;

    if (!shouldSpawn) {
      return;
    }

    this.spawnDoor(night);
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
    if (this.anchor) {
      const model = this.anchor.Parent;
      if (model && model.IsA('Model')) {
        model.Destroy();
      } else {
        this.anchor.Destroy();
      }
      this.anchor = undefined;
      this.prompt = undefined;
    }
  }

  private spawnDoor(night: number) {
    this.despawn();

    const rng = Run.rng('fakedoor', night);
    const angle = rng.NextNumber(0, math.pi * 2);
    const x = REFUGE_CENTER.X + math.cos(angle) * H.FAKE_DOOR_DIST;
    const z = REFUGE_CENTER.Z + math.sin(angle) * H.FAKE_DOOR_DIST;
    const groundY = TerrainGen.groundAt(x, z);
    const pos = new Vector3(x, groundY, z);
    const cf = CFrame.lookAt(pos, REFUGE_CENTER);

    this.anchor = HardRefuge.fakeDoor(cf, Workspace);

    this.prompt = new Instance('ProximityPrompt');
    this.prompt.ActionText = HardStory.fakeDoorPrompt;
    this.prompt.ObjectText = HardStory.fakeDoorObject;
    this.prompt.KeyboardKeyCode = Enum.KeyCode.E;
    this.prompt.HoldDuration = 0;
    this.prompt.MaxActivationDistance = 9;
    this.prompt.Parent = this.anchor;

    this.prompt.Triggered.Connect((player) => this.onInteract(player));
  }

  // Interacción: señal previa §13 de 1 s y emboscada directa del cazador
  private onInteract(player: Player) {
    if (this.triggered || !this.anchor) {
      return;
    }
    this.triggered = true;
    if (this.prompt) {
      this.prompt.Enabled = false;
    }

    const anchorCf = this.anchor.CFrame;
    Sfx.at(this.anchor, 'door.open', { volume: 1, maxDistance: 60 });
    Sfx.at(this.anchor, 'son.growl', { volume: 2, maxDistance: 60 });

    task.spawn(() => {
      task.wait(1);
      HardHunt.ambush(player, anchorCf);
      this.despawn();
    });
  }

  private exposeStudioHelpers() {
    const globals = _G as unknown as { hardFakeDoor?: (active?: boolean) => void };
    globals.hardFakeDoor = (active?: boolean) => {
      this.setForced(active);
      print(`[FakeDoor] forzado a ${active !== undefined ? active : 'automático'}`);
    };
  }
}

export const FakeDoor = new FakeDoorSystem();
