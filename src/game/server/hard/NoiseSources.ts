// Quién hace ruido en el modo difícil (docs/modo-dificil.md, sección 5), además de los pasos y la
// puerta (Presence): cavar (40 por golpe) y comerciar en la tienda (35, suena la campana). También
// pone la regla de la Noche 1 (todo el ruido a la mitad) y vacía el bus al reiniciar.
// Las bengalas, los lanzables y los señuelos emiten desde sus propias herramientas.
import { Players, RunService } from '@rbxts/services';
import { DayNight } from 'game/server/cycle/DayNight';
import { Digging } from 'game/server/economy/Digging';
import { livingRoot } from 'game/server/economy/digging/Field';
import { Shop } from 'game/server/economy/Shop';
import { Run } from 'game/server/run/Run';
import * as Config from 'game/shared/Config';
import { Noise } from './Noise';

const H = Config.HardMode;
const FIRST_NIGHT_SCALE = 'firstNight';

class NoiseSourcesSystem {
  private started = false;

  start() {
    if (this.started) {
      return;
    }
    this.started = true;
    // Cada golpe de pala que cuenta (ya pasó el enfriamiento y el hoyo existe)
    Digging.dug.connect((player, position) => Noise.emit(position, H.NOISE_DIG, 'dig', player));
    // Vender y comprar son comerciar: suena donde está quien paga (en el refugio, junto al puesto)
    Shop.sold.connect((player) => this.emitTrade(player));
    // Reparar (grieta o parte del refugio) no es comerciar: no suena
    Shop.bought.connect((player, kind) => {
      if (kind !== 'crack' && kind !== 'repair') {
        this.emitTrade(player);
      }
    });
    DayNight.dayStarted.connect(() => this.updateFirstNight());
    DayNight.nightStarted.connect(() => this.updateFirstNight());
    Run.restarted.connect(() => {
      Noise.clear();
      this.updateFirstNight();
    });
    Players.PlayerRemoving.Connect((player) => Noise.forget(player));
    this.updateFirstNight();
    if (RunService.IsStudio()) {
      this.exposeStudioHelpers();
    }
  }

  private emitTrade(player: Player) {
    const root = livingRoot(player);
    if (root) {
      Noise.emit(root.Position, H.NOISE_TRADE, 'trade', player);
    }
  }

  // Noche 1: el ruido llega a la mitad (la Noche 2 trae el ruido completo; decisión 9).
  private updateFirstNight() {
    if (DayNight.getDay() === 1 && DayNight.getPhase() === 'Night') {
      Noise.setScale(FIRST_NIGHT_SCALE, H.FIRST_NIGHT_NOISE_MULT);
    } else {
      Noise.clearScale(FIRST_NIGHT_SCALE);
    }
  }

  // Solo para probar en Studio, en la consola del servidor: _G.hardNoise(radio) emite ruido donde
  // estás parado (el primer jugador) y _G.hardNoiseLog() imprime lo que hay en la cola.
  private exposeStudioHelpers() {
    const globals = _G as unknown as { hardNoise?: (radius?: number) => void; hardNoiseLog?: () => void };
    globals.hardNoise = (radius = H.NOISE_DIG) => {
      const player = Players.GetPlayers()[0];
      const root = player ? livingRoot(player) : undefined;
      if (root) {
        Noise.emit(root.Position, radius, 'dig', player);
      }
    };
    globals.hardNoiseLog = () => {
      for (const event of Noise.since(0)) {
        print(
          `[Noise] ${event.kind} radio ${string.format('%.1f', event.radius)} de ${event.source?.Name ?? '-'}`,
        );
      }
    };
  }
}

export const NoiseSources = new NoiseSourcesSystem();
