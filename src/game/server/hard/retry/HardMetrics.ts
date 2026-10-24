// Métricas del anexo 15. Los números meta son de playtest: aquí solo se registran los eventos.
// hard_fase2_noche y el abandono de «Sol murió» ya los anota HardPhase, en el servidor.
import { Players, RunService } from '@rbxts/services';
import { DayNight } from 'game/server/cycle/DayNight';
import { Nights } from 'game/server/cycle/Nights';
import { Shop } from 'game/server/economy/Shop';
import { Death } from 'game/server/run/Death';
import { Endings } from 'game/server/run/Endings';
import { Metrics } from 'game/server/run/Metrics';
import { PlayerData } from 'game/server/run/PlayerData';
import { Run } from 'game/server/run/Run';
import * as Config from 'game/shared/Config';
import { Lamp } from '../lamp/Lamp';
import { Hideouts } from '../shelter/Hideouts';
import { Capture } from './Capture';

const H = Config.HardMode;

class HardMetricsSystem {
  private started = false;
  private fase2 = false;
  private readonly hides = new Map<Player, Set<string>>();

  start() {
    if (this.started) {
      return;
    }
    this.started = true;
    Nights.survived.connect((night) => this.onDawn(night));
    Death.died.connect((player, cause) => {
      if (cause === 'Criatura') {
        Metrics.player(player, `hard_captura_${Capture.reasonOf(player)}`);
      }
    });
    Shop.bought.connect((player, _kind, id) => {
      if (id === 'Vela' && Lamp.state() === 'dead') {
        Metrics.player(player, 'hard_vela_con_lampara_muerta');
      }
    });
    Endings.retried.connect(() => Metrics.log('hard_otra_vez'));
    DayNight.nightStarted.connect(() => this.onNight());
    Hideouts.used.connect((id, player) => this.noteHide(player, id));
    Players.PlayerRemoving.Connect((player) => this.hides.delete(player));
    Run.restarted.connect(() => this.reset());
    for (const mod of Run.mods()) {
      Metrics.log(`hard_mod_${mod}`);
    }
    if (RunService.IsStudio()) {
      const globals = _G as unknown as { hardInvariants?: () => void };
      globals.hardInvariants = () => this.printInvariants();
    }
  }

  private onDawn(night: number) {
    Metrics.log('hard_noche_fin', night);
    for (const player of Players.GetPlayers()) {
      const used = this.hides.get(player);
      if (used !== undefined && used.size() > 0) {
        Metrics.player(player, 'hard_escondites_distintos', used.size());
      }
      const profile = PlayerData.get(player);
      if (profile?.spiralDay === DayNight.getDay()) {
        Metrics.player(player, 'hard_doble_captura');
      }
    }
  }

  private onNight() {
    this.hides.clear();
    if (Run.isSurvival() && !this.fase2) {
      this.fase2 = true;
      Metrics.log('hard_fase2_alcanzada', DayNight.getDay());
    }
  }

  private noteHide(player: Player, id: string) {
    let used = this.hides.get(player);
    if (!used) {
      used = new Set();
      this.hides.set(player, used);
    }
    used.add(id);
  }

  private reset() {
    this.fase2 = false;
    this.hides.clear();
  }

  // §13, para mirar en Studio. No cambia el juego.
  private printInvariants() {
    print(
      `[hard] señal ${H.SIGNAL_MIN_TIME}s cono ${H.CHARGE_CONE} aparición ${H.SPAWN_MIN_PLAYER_DIST} golpe ${H.HUNT_HIT_RETREAT}s atasco ${H.STUCK_RESPAWN_TIME}s`,
    );
    print(
      `[hard] topes trampas ${H.TRAPS_MAX} bengalas ${H.FLARES_MAX} lanzables ${H.THROWABLES_MAX} señuelo 1`,
    );
    print(
      `[hard] escondites en pie ${Hideouts.shelterStanding()} salidas libres ${Hideouts.freeExits()} capturas sin señal ${Capture.misses()}`,
    );
  }
}

export const HardMetrics = new HardMetricsSystem();
