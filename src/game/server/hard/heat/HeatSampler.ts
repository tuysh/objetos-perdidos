// Muestreo del mapa de calor en el modo difícil (docs/modo-dificil.md, sección 4).
// Muestrea cada 1 s: ruta fuera del refugio y segundos dentro del refugio de noche.
// Conecta eventos de excavación y entrada al refugio hacia Learning.
import { Lighting, Players } from '@rbxts/services';
import { DayNight } from 'game/server/cycle/DayNight';
import { Digging } from 'game/server/economy/Digging';
import { livingRoot } from 'game/server/economy/digging/Field';
import { Run } from 'game/server/run/Run';
import * as Config from 'game/shared/Config';
import { Presence } from '../Presence';
import { HeatMap } from './HeatMap';
import { Learning } from './Learning';

const POSITION_HISTORY_LEN = Config.HardMode.HEAT_POSITION_HISTORY;
const ROUTE_MIN_STUDS_PER_SEC = 1; // por debajo de esto no cuenta como paso

class HeatSamplerSystem {
  private started = false;
  private readonly positionHistory = new Map<Player, Vector2[]>();
  private readonly lastPosition = new Map<Player, Vector3>();
  private readonly campSeconds = new Map<Player, number>();

  start() {
    if (this.started) {
      return;
    }
    this.started = true;

    Learning.setCampSecondsProvider((player) => this.campSecondsOf(player));

    // Excavación en vivo: suma calor y evalúa si aprendió dónde cavas
    Digging.dug.connect((_player, position) => {
      if (!Run.isHard()) {
        return;
      }
      const [cx, cz] = HeatMap.cellOf(position);
      HeatMap.addDig(cx, cz);
      Learning.checkDigInVivo(position);
    });

    // Entrada al refugio de noche: registra regreso y evalúa si aprendió la hora
    Presence.refugeCrossed.connect((player, entered) => {
      if (!Run.isHard() || !entered) {
        return;
      }
      if (DayNight.getPhase() === 'Night') {
        const clockHour = Lighting.ClockTime;
        const night = DayNight.getDay();
        HeatMap.recordReturn(player.UserId, night, clockHour);
        Learning.checkReturnInVivo(player, clockHour);
      }
    });

    DayNight.nightStarted.connect(() => {
      this.campSeconds.clear();
    });

    Players.PlayerRemoving.Connect((player) => {
      this.positionHistory.delete(player);
      this.lastPosition.delete(player);
      this.campSeconds.delete(player);
    });

    Run.restarted.connect(() => {
      this.positionHistory.clear();
      this.lastPosition.clear();
      this.campSeconds.clear();
    });

    task.spawn(() => this.loop());
  }

  // Cola circular de los últimos 20 segundos de posición de un jugador.
  positionHistoryOf(player: Player): Vector2[] {
    return this.positionHistory.get(player) ?? [];
  }

  // Segundos acumulados dentro del refugio durante la noche actual.
  campSecondsOf(player: Player): number {
    return this.campSeconds.get(player) ?? 0;
  }

  private loop() {
    while (true) {
      task.wait(1);
      if (Run.isHard()) {
        this.sample();
      }
    }
  }

  private sample() {
    const isNight = DayNight.getPhase() === 'Night';
    for (const player of Players.GetPlayers()) {
      const root = livingRoot(player);
      if (!root) {
        this.lastPosition.delete(player);
        continue;
      }
      const pos = root.Position;
      const inRefuge = Config.isInRefuge(pos);

      // Cola circular de los últimos 20 segundos
      let history = this.positionHistory.get(player);
      if (!history) {
        history = [];
        this.positionHistory.set(player, history);
      }
      history.push(new Vector2(pos.X, pos.Z));
      if (history.size() > POSITION_HISTORY_LEN) {
        history.remove(0);
      }

      // Muestreo de movimiento para la capa de ruta (velocidad horizontal > 1)
      const prev = this.lastPosition.get(player);
      this.lastPosition.set(player, pos);
      if (prev && !inRefuge) {
        const flatDist = new Vector2(pos.X - prev.X, pos.Z - prev.Z).Magnitude;
        if (flatDist > ROUTE_MIN_STUDS_PER_SEC) {
          const [cx, cz] = HeatMap.cellOf(pos);
          if (isNight) {
            HeatMap.addNightRoute(cx, cz, 1);
          } else {
            HeatMap.add('route', cx, cz, 1);
          }
        }
      }

      // Acumulación de segundos dentro del refugio de noche
      if (isNight && inRefuge) {
        const current = this.campSeconds.get(player) ?? 0;
        this.campSeconds.set(player, current + 1);
      }
    }
  }
}

export const HeatSampler = new HeatSamplerSystem();
