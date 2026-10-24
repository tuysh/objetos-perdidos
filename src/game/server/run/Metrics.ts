// Métricas de los playtests (docs/diseno-loop.md, sección 14) con AnalyticsService: eventos
// personalizados que se ven en el Creator Dashboard. Nada aquí cambia el juego; si la API falla
// (Studio, límites), se ignora en silencio.
//   tiempo a la primera venta · tiempo al primer objeto · noche de la primera muerte · duración de
//   sesión y noches por sesión · carta robada · finales · racha seca de días · dinero sin gastar al
//   anochecer · fragmentos
// Solo escucha las señales de los demás sistemas; arranca al último.
import { AnalyticsService, Players } from '@rbxts/services';
import { Collection } from 'common/server/Collection';
import { DayNight } from 'game/server/cycle/DayNight';
import { Deck } from 'game/server/cycle/Deck';
import { Nights } from 'game/server/cycle/Nights';
import { Digging } from 'game/server/economy/Digging';
import { Shop } from 'game/server/economy/Shop';
import { Death } from './Death';
import { Endings } from './Endings';
import { PlayerData } from './PlayerData';
import { Run } from './Run';

function logFor(player: Player, name: string, value = 1) {
  pcall(() => AnalyticsService.LogCustomEvent(player, name, value));
}

class PlaytestMetrics {
  // Cuándo llegó cada quien. Propio y no el de PlayerData: ese perfil se borra al salir y
  // podría ya no estar cuando se mide la sesión.
  private readonly joinedAt = new Map<Player, number>();
  private readonly soldOnce = new Set<Player>();
  private readonly diedOnce = new Set<Player>();

  // Un evento para cada jugador del servidor.
  log(name: string, value?: number) {
    for (const player of Players.GetPlayers()) {
      logFor(player, name, value);
    }
  }

  // Un evento de un solo jugador (las capturas y las velas del modo difícil).
  player(player: Player, name: string, value?: number) {
    logFor(player, name, value);
  }

  start() {
    Players.PlayerAdded.Connect((player) => this.joinedAt.set(player, os.clock()));
    for (const player of Players.GetPlayers()) {
      this.joinedAt.set(player, os.clock());
    }

    Shop.sold.connect((player) => {
      if (this.soldOnce.has(player)) {
        return;
      }
      this.soldOnce.add(player);
      logFor(player, 'primera_venta_s', this.secondsSinceJoin(player));
    });
    Digging.lostFound.connect((player, _lostId, source) =>
      logFor(player, `objeto_perdido_${source}`, Run.elapsed()),
    );
    Death.died.connect((player, cause) => {
      if (!this.diedOnce.has(player)) {
        this.diedOnce.add(player);
        logFor(player, 'primera_muerte_noche', DayNight.getDay());
      }
      logFor(player, `muerte_${cause.lower()}`, DayNight.getDay());
    });
    Deck.drawn.connect((id, _kind, night) => this.log(`evento_${id}`, night));
    Nights.survived.connect((night) => {
      this.log('noche_sobrevivida', night);
      this.log('piedad_dias_secos', Run.pityDays());
      for (const player of Players.GetPlayers()) {
        logFor(player, 'fragmentos', Collection.count(player, 'fragments'));
      }
    });
    Endings.ended.connect((kind) => this.log(`final_${kind}`, DayNight.getDay()));
    // Al anochecer: cuánto dinero quedó sin gastar
    DayNight.nightStarted.connect(() => {
      for (const player of Players.GetPlayers()) {
        const profile = PlayerData.get(player);
        if (profile) {
          logFor(player, 'dinero_sin_gastar', profile.money);
        }
      }
    });
    Players.PlayerRemoving.Connect((player) => {
      logFor(player, 'sesion_minutos', this.secondsSinceJoin(player) / 60);
      logFor(player, 'sesion_noches', DayNight.getDay());
      this.joinedAt.delete(player);
      this.soldOnce.delete(player);
      this.diedOnce.delete(player);
    });
  }

  private secondsSinceJoin(player: Player): number {
    const joinedAt = this.joinedAt.get(player);
    return joinedAt !== undefined ? os.clock() - joinedAt : 0;
  }
}

export const Metrics = new PlaytestMetrics();
