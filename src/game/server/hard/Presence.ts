// La presencia de cada jugador en el modo difícil (docs/modo-dificil.md, sección 5): cómo se
// mueve (de pie, corriendo, agachado), cuánto lleva quieto y si tiene la lámpara encendida. De
// ahí salen el ruido de pasos y la puerta, y la pregunta del hijo «¿este jugador se esconde?».
// El cliente solo pide una postura o alternar la lámpara; el servidor valida, decide la
// velocidad (PlayerData.applyMovement) y mide lo que de verdad se mueve.
import { Players, RunService } from '@rbxts/services';
import { Signal } from 'common/shared/Signal';
import { livingRoot } from 'game/server/economy/digging/Field';
import { PlayerData } from 'game/server/run/PlayerData';
import { Run } from 'game/server/run/Run';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { type Posture, readCharacter, readPlayer, writeCharacter, writePlayer } from 'game/shared/WorldState';
import { Noise } from './Noise';

const H = Config.HardMode;
const TICK_SECONDS = 0.25;
const TELEPORT_SPEED = 80; // más rápido que esto no es correr: es reaparecer o un teletransporte

interface PresenceState {
  lastPosition: Vector3;
  lastAt: number;
  stillSince: number | undefined; // desde cuándo está quieto (undefined = se mueve)
  inRefuge: boolean;
  nextStepNoiseAt: number;
  lastActionAt: number; // cavar, comerciar, hablar o moverse: el anti-AFK lo lee
}

class PresenceSystem {
  // Un jugador cruzó el borde del refugio (entered = true al volver). El mapa de calor lo usa.
  readonly refugeCrossed = new Signal<[player: Player, entered: boolean]>();

  private started = false;
  private readonly states = new Map<Player, PresenceState>();

  start() {
    if (this.started) {
      return;
    }
    this.started = true;
    Remotes.Posture.onServer((player, crouch, sprint) => this.onPosture(player, crouch, sprint));
    Remotes.ToggleLamp.onServer((player) => this.onToggleLamp(player));
    this.watchPlayers();
    Run.restarted.connect(() => this.reset());
    task.spawn(() => this.loop());
    if (RunService.IsStudio()) {
      this.exposeStudioHelpers();
    }
  }

  // --- Lo que consulta el hijo ----------------------------------------------------------

  posture(player: Player): Posture {
    const character = player.Character;
    return (character ? readCharacter(character, 'Posture') : undefined) ?? 'stand';
  }

  // Segundos que lleva sin moverse (0 si se mueve o no está vivo).
  stillFor(player: Player): number {
    const stillSince = this.states.get(player)?.stillSince;
    return stillSince !== undefined ? os.clock() - stillSince : 0;
  }

  // Tiene lámpara y está encendida (sin lámpara comprada no hay luz que lo delate).
  lampOn(player: Player): boolean {
    if (Run.hasMod('SinLampara') || readPlayer(player, 'LampBlackout') === true) {
      return false;
    }
    return PlayerData.level(player, 'Lamp') > 0 && readPlayer(player, 'LampOn') !== false;
  }

  // ¿Se esconde de algo que está en `from`? Agachado, quieto HIDE_STILL_TIME, con la lámpara
  // apagada y a más de HIDE_MIN_DIST. La línea de vista la comprueba quien pregunta (el hijo, con
  // su raycast): aquí no hay forma barata de saber qué hay en medio.
  isHiding(player: Player, from: Vector3): boolean {
    const root = livingRoot(player);
    if (!root || this.posture(player) !== 'crouch' || this.lampOn(player)) {
      return false;
    }
    const flat = new Vector3(root.Position.X - from.X, 0, root.Position.Z - from.Z);
    return this.stillFor(player) >= H.HIDE_STILL_TIME && flat.Magnitude > H.HIDE_MIN_DIST;
  }

  // Hideouts: dónde está escondido el jugador (sin id = ya no).
  setHidden(player: Player, id?: string) {
    writePlayer(player, 'HiddenIn', id);
  }

  // Cavar, comerciar, hablar o moverse: el anti-AFK cuenta desde aquí.
  noteAction(player: Player) {
    const state = this.states.get(player);
    if (state) {
      state.lastActionAt = os.clock();
    }
  }

  // Segundos desde la última acción (0 si todavía no lo estamos midiendo).
  actionAge(player: Player): number {
    const at = this.states.get(player)?.lastActionAt;
    return at !== undefined ? os.clock() - at : 0;
  }

  // --- Entradas del cliente (se validan aquí) --------------------------------------------

  private onPosture(player: Player, crouch: unknown, sprint: unknown) {
    if (!Run.isHard() || !typeIs(crouch, 'boolean') || !typeIs(sprint, 'boolean')) {
      return;
    }
    const character = player.Character;
    if (!character || !livingRoot(player)) {
      return;
    }
    let posture: Posture = 'stand';
    if (crouch) {
      posture = 'crouch'; // agacharse gana a correr
    } else if (sprint) {
      posture = 'run';
    }
    if (readCharacter(character, 'Posture') === posture) {
      return;
    }
    writeCharacter(character, 'Posture', posture);
    PlayerData.refresh(player); // la velocidad la pone el servidor
  }

  private onToggleLamp(player: Player) {
    if (
      !Run.isHard() ||
      !livingRoot(player) ||
      PlayerData.level(player, 'Lamp') <= 0 ||
      Run.hasMod('SinLampara') ||
      readPlayer(player, 'LampBlackout') === true
    ) {
      return;
    }
    const currentOn = readPlayer(player, 'LampOn') !== false;
    writePlayer(player, 'LampOn', !currentOn);
    PlayerData.refresh(player);
  }

  // --- Medición --------------------------------------------------------------------------

  private loop() {
    while (true) {
      task.wait(TICK_SECONDS);
      const now = os.clock();
      for (const player of Players.GetPlayers()) {
        const [ok, problem] = pcall(() => this.tickPlayer(player, now));
        if (!ok) {
          warn(`[Presence] ${player.Name}: ${problem}`);
        }
      }
    }
  }

  private tickPlayer(player: Player, now: number) {
    const root = livingRoot(player);
    if (!root) {
      this.states.delete(player);
      return;
    }
    const position = root.Position;
    const state = this.states.get(player);
    if (!state) {
      this.states.set(player, {
        lastPosition: position,
        lastAt: now,
        stillSince: now,
        inRefuge: Config.isInRefuge(position),
        nextStepNoiseAt: now,
        lastActionAt: now,
      });
      return;
    }
    const speed = this.measureSpeed(state, position, now);
    state.stillSince = speed < H.STILL_SPEED ? (state.stillSince ?? now) : undefined;
    this.trackDoor(player, state, position);
    this.stepNoise(player, state, position, speed, now);
  }

  // Velocidad horizontal real (studs/s) desde la lectura anterior.
  private measureSpeed(state: PresenceState, position: Vector3, now: number): number {
    const dt = math.max(now - state.lastAt, 0.001);
    const flat = new Vector3(position.X - state.lastPosition.X, 0, position.Z - state.lastPosition.Z);
    state.lastPosition = position;
    state.lastAt = now;
    const speed = flat.Magnitude / dt;
    return speed > TELEPORT_SPEED ? 0 : speed;
  }

  // Cruzar el borde del refugio, en un sentido o en el otro, hace sonar la puerta (una vez por
  // cruce). Para entrar hay que pasar DOOR_HYSTERESIS por dentro del borde y para salir, por fuera:
  // quedarse pisando la línea no repite el ruido.
  private trackDoor(player: Player, state: PresenceState, position: Vector3) {
    const flat = new Vector3(position.X, 0, position.Z).sub(Config.REFUGE_CENTER);
    const margin = state.inRefuge ? H.DOOR_HYSTERESIS : -H.DOOR_HYSTERESIS;
    const inRefuge = flat.Magnitude <= Config.REFUGE_RADIUS + margin;
    if (inRefuge === state.inRefuge) {
      return;
    }
    state.inRefuge = inRefuge;
    this.refugeCrossed.fire(player, inRefuge);
    Noise.emit(position, H.NOISE_DOOR, 'door', player);
  }

  // Moverse fuera del refugio suena una vez por segundo: correr 25, caminar 10, agachado 3. Quieto, nada.
  // Cuánto suena lo decide la velocidad medida frente a la de caminar del jugador (PlayerData.walkSpeed),
  // no la postura que declara el cliente: quien corre sin avisar suena a correr.
  private stepNoise(player: Player, state: PresenceState, position: Vector3, speed: number, now: number) {
    if (state.inRefuge || speed < H.STILL_SPEED || now < state.nextStepNoiseAt) {
      return;
    }
    state.nextStepNoiseAt = now + H.NOISE_EMIT_INTERVAL;
    const walk = PlayerData.walkSpeed(player);
    if (speed > walk * H.RUN_SPEED_FRACTION) {
      Noise.emit(position, H.NOISE_RUN, 'run', player);
    } else if (this.posture(player) === 'crouch' && speed < walk * H.CROUCH_SPEED_FRACTION) {
      Noise.emit(position, H.NOISE_CROUCH, 'crouch', player);
    } else {
      Noise.emit(position, H.NOISE_WALK, 'walk', player);
    }
  }

  // --- Ciclo de vida ---------------------------------------------------------------------

  // Reaparecer deja la lámpara encendida, libre y sin escondite (la postura ya se borra sola con el personaje nuevo).
  // PlayerData ya aplicó la lámpara con el LampOn viejo (su CharacterAdded se conectó antes), así
  // que hay que volver a aplicarla después de borrarlo.
  private watchPlayers() {
    const hook = (player: Player) => {
      player.CharacterAdded.Connect(() => {
        writePlayer(player, 'LampOn', undefined);
        writePlayer(player, 'Frozen', undefined);
        writePlayer(player, 'HiddenIn', undefined);
        PlayerData.refresh(player);
      });
    };
    for (const player of Players.GetPlayers()) {
      hook(player);
    }
    Players.PlayerAdded.Connect(hook);
    Players.PlayerRemoving.Connect((player) => this.states.delete(player));
  }

  // «Otra vez»: todos de pie, con la lámpara encendida y libres.
  private reset() {
    this.states.clear();
    for (const player of Players.GetPlayers()) {
      writePlayer(player, 'LampOn', undefined);
      writePlayer(player, 'Frozen', undefined);
      writePlayer(player, 'HiddenIn', undefined);
      if (player.Character) {
        writeCharacter(player.Character, 'Posture', undefined);
      }
      PlayerData.refresh(player);
    }
  }

  // Solo para probar en Studio, en la consola del servidor: _G.hardPresence() imprime el estado.
  private exposeStudioHelpers() {
    const globals = _G as unknown as { hardPresence?: () => void };
    globals.hardPresence = () => {
      for (const player of Players.GetPlayers()) {
        print(
          `[Presence] ${player.Name}: ${this.posture(player)}, quieto ${string.format('%.1f', this.stillFor(player))} s, ` +
            `lámpara ${this.lampOn(player) ? 'encendida' : 'apagada'}, ruido 30 s ${Noise.loudnessLast30s(player)}`,
        );
      }
    };
  }
}

export const Presence = new PresenceSystem();
