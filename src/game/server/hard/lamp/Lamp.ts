// Sistema de la lámpara en el modo difícil (docs/modo-dificil.md, sección 7).
// Sortear en el atardecer si la lámpara estará estable, fallando o muerta.
// Manejar apagones durante la noche por jugador.
import { Players, RunService } from '@rbxts/services';
import * as Sfx from 'common/shared/Sfx';
import { DayNight } from 'game/server/cycle/DayNight';
import { Nights } from 'game/server/cycle/Nights';
import { PlayerData } from 'game/server/run/PlayerData';
import { Run } from 'game/server/run/Run';
import * as Config from 'game/shared/Config';
import { HardStory } from 'game/shared/story/hard/HardStory';
import { writePlayer, writeWorld } from 'game/shared/WorldState';

type LampCondition = 'stable' | 'failing' | 'dead';

const H = Config.HardMode;

class LampSystem {
  private started = false;
  private currentState?: LampCondition;
  private decidedDay?: number;
  private isForcedDead = false;
  private readonly playerThreads = new Map<Player, thread>();

  start() {
    if (this.started) {
      return;
    }
    this.started = true;
    DayNight.duskStarted.connect(() => this.onDusk());
    DayNight.nightStarted.connect(() => this.onNight());
    DayNight.dayStarted.connect(() => this.onDay());
    Nights.announcers.push(() => this.announce());
    Run.restarted.connect(() => this.reset());
    Players.PlayerRemoving.Connect((player) => this.stopPlayerLoop(player));
    Players.PlayerAdded.Connect((player) => this.onPlayerAdded(player));
    if (RunService.IsStudio()) {
      this.exposeStudioHelpers();
    }
  }

  // Forzar estado (para pruebas y comandos de Studio)
  forceState(state: LampCondition) {
    this.currentState = state;
    writeWorld('LampState', state);
  }

  // Pacto aceptado: la lámpara estará muerta esta noche
  forceDead() {
    this.isForcedDead = true;
    this.currentState = 'dead';
    writeWorld('LampState', 'dead');
    if (DayNight.getPhase() === 'Night') {
      for (const player of Players.GetPlayers()) {
        this.stopPlayerLoop(player);
        writePlayer(player, 'LampBlackout', true);
        PlayerData.refresh(player);
      }
    }
  }

  state(): LampCondition | undefined {
    return this.currentState;
  }

  // Anuncio al atardecer para el HUD y las notificaciones
  announce(): string | undefined {
    if (!Run.isHard()) {
      return undefined;
    }
    this.decideState();
    if (this.currentState === 'stable') {
      return HardStory.lampStable;
    }
    if (this.currentState === 'failing') {
      return HardStory.lampFailing;
    }
    if (this.currentState === 'dead') {
      return HardStory.lampDead;
    }
    return undefined;
  }

  private decideState() {
    if (!Run.isHard() || this.decidedDay === DayNight.getDay()) {
      return;
    }
    this.decidedDay = DayNight.getDay();
    if (Run.hasMod('SinLampara') || this.isForcedDead) {
      this.currentState = 'dead';
      writeWorld('LampState', 'dead');
      return;
    }

    const night = DayNight.getDay();
    const odds = night >= H.LAMP_LATE_FROM ? H.LAMP_STATE_ODDS_LATE : H.LAMP_STATE_ODDS;
    const roll = Run.rng('lamp', night).NextNumber();

    if (roll < odds.stable) {
      this.currentState = 'stable';
    } else if (roll < odds.stable + odds.failing) {
      this.currentState = 'failing';
    } else {
      this.currentState = 'dead';
    }
    writeWorld('LampState', this.currentState);
  }

  private onDusk() {
    this.decideState();
  }

  private onNight() {
    if (!Run.isHard()) {
      return;
    }
    this.decideState();
    if (this.currentState === 'dead') {
      for (const player of Players.GetPlayers()) {
        writePlayer(player, 'LampBlackout', true);
        PlayerData.refresh(player);
      }
      return;
    }
    if (this.currentState === 'stable' || this.currentState === 'failing') {
      for (const player of Players.GetPlayers()) {
        this.startPlayerLoop(player);
      }
    }
  }

  private onDay() {
    this.cancelAllLoops();
    this.currentState = undefined;
    this.decidedDay = undefined;
    this.isForcedDead = false;
    writeWorld('LampState', undefined);
    for (const player of Players.GetPlayers()) {
      writePlayer(player, 'LampBlackout', false);
      PlayerData.refresh(player);
    }
  }

  private onPlayerAdded(player: Player) {
    if (!Run.isHard()) {
      return;
    }
    if (DayNight.getPhase() === 'Night') {
      if (this.currentState === 'dead') {
        writePlayer(player, 'LampBlackout', true);
        PlayerData.refresh(player);
      } else if (this.currentState === 'stable' || this.currentState === 'failing') {
        this.startPlayerLoop(player);
      }
    }
  }

  private startPlayerLoop(player: Player) {
    this.stopPlayerLoop(player);
    const thr = task.spawn(() => this.runPlayerLoop(player));
    this.playerThreads.set(player, thr);
  }

  private stopPlayerLoop(player: Player) {
    const thr = this.playerThreads.get(player);
    if (thr) {
      task.cancel(thr);
      this.playerThreads.delete(player);
    }
  }

  private cancelAllLoops() {
    for (const [_, thr] of this.playerThreads) {
      task.cancel(thr);
    }
    this.playerThreads.clear();
  }

  private runPlayerLoop(player: Player) {
    while (DayNight.getPhase() === 'Night' && player.IsDescendantOf(Players)) {
      let interval: number;
      if (this.currentState === 'stable') {
        interval = math.random(H.LAMP_OFF_STABLE[0], H.LAMP_OFF_STABLE[1]);
      } else {
        interval = math.random(H.LAMP_OFF_FAIL[0], H.LAMP_OFF_FAIL[1]);
      }

      const waitBeforeWarn = math.max(0.5, interval - H.LAMP_FLICKER_WARN);
      task.wait(waitBeforeWarn);
      if (DayNight.getPhase() !== 'Night' || !player.IsDescendantOf(Players)) {
        break;
      }

      // Aviso 2 s antes: zumbido y parpadeo rápido
      const root = player.Character?.FindFirstChild('HumanoidRootPart') as BasePart | undefined;
      if (root) {
        Sfx.at(root, 'lamp.buzz', { volume: 0.8, maxDistance: 30 });
      }

      for (let i = 0; i < 4; i++) {
        if (DayNight.getPhase() !== 'Night' || !player.IsDescendantOf(Players)) {
          break;
        }
        writePlayer(player, 'LampBlackout', true);
        PlayerData.refresh(player);
        task.wait(0.25);
        writePlayer(player, 'LampBlackout', false);
        PlayerData.refresh(player);
        task.wait(0.25);
      }

      if (DayNight.getPhase() !== 'Night' || !player.IsDescendantOf(Players)) {
        break;
      }

      // Apagón
      writePlayer(player, 'LampBlackout', true);
      PlayerData.refresh(player);

      let duration: number;
      if (this.currentState === 'stable') {
        duration = H.LAMP_OFF_STABLE_LEN;
      } else {
        duration = math.random(H.LAMP_OFF_FAIL_LEN[0], H.LAMP_OFF_FAIL_LEN[1]);
      }
      task.wait(duration);

      // Fin de apagón
      writePlayer(player, 'LampBlackout', false);
      PlayerData.refresh(player);
    }
  }

  private reset() {
    this.cancelAllLoops();
    this.currentState = undefined;
    this.decidedDay = undefined;
    this.isForcedDead = false;
    writeWorld('LampState', undefined);
    for (const player of Players.GetPlayers()) {
      writePlayer(player, 'LampBlackout', false);
      PlayerData.refresh(player);
    }
  }

  // Solo para probar en Studio, en la consola del servidor: _G.hardLamp('failing')
  private exposeStudioHelpers() {
    const globals = _G as unknown as { hardLamp?: (state: LampCondition) => void };
    globals.hardLamp = (state: LampCondition) => this.forceState(state);
  }
}

export const Lamp = new LampSystem();
