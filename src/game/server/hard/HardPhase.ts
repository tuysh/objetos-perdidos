// Las dos fases del modo difícil (docs/modo-dificil.md, sección 1). Fase 1: se juega como el modo
// normal. Al entregar el 8.º objeto no hay final: Sol muere (pantalla «Sol murió» en el cliente) y
// la noche siguiente empieza la Fase 2, la supervivencia (Run.isSurvival). Aquí solo viven esos dos
// cambios; lo que cambia en la Fase 2 lo consultan Shop, el HUD y SolTable con Run.isSurvival() o
// el atributo HardPhase.
import { AnalyticsService, Players, RunService } from '@rbxts/services';
import { DayNight } from 'game/server/cycle/DayNight';
import { Death } from 'game/server/run/Death';
import { Metrics } from 'game/server/run/Metrics';
import { Run } from 'game/server/run/Run';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { HardStory } from 'game/shared/story/hard/HardStory';

class HardPhaseSystem {
  private started = false;
  // Sol murió pero todavía no empezó la noche de la Fase 2
  private pending = false;
  // Cuándo se mostró «Sol murió» (para medir quién se va durante la pantalla)
  private solDeathAt: number | undefined;

  start() {
    if (this.started) {
      return;
    }
    this.started = true;
    // El final normal no se conecta en duro (Endings.start(mode)): aquí la entrega del 8.º objeto
    // es la muerte de Sol.
    Run.allDelivered.connect(() => this.onSolDied());
    DayNight.nightStarted.connect(() => this.promote());
    Players.PlayerRemoving.Connect((player) => this.measureAbandon(player));
    Run.restarted.connect(() => {
      this.pending = false;
      this.solDeathAt = undefined;
    });
    if (RunService.IsStudio()) {
      this.exposeStudioHelpers();
    }
  }

  // Solo para probar en Studio, en la consola del servidor: _G.solDies() entrega los 8 objetos y
  // _G.endRun() abre las grietas de todos (fin de partida).
  private exposeStudioHelpers() {
    const globals = _G as unknown as { solDies?: () => void; endRun?: () => void };
    globals.solDies = () => {
      for (const item of Config.LOST_ITEMS) {
        Run.deliver(item.id);
      }
    };
    globals.endRun = () => Death.allOut.fire();
  }

  private onSolDied() {
    if (this.pending || Run.isSurvival()) {
      return;
    }
    this.pending = true;
    this.solDeathAt = os.clock();
    Run.awardAll('hard_fase2');
    Remotes.HardSolDeath.fireAll();
  }

  // La noche que sigue a la muerte de Sol ya es de la Fase 2 (si el 8.º se entregó de noche, la
  // siguiente).
  private promote() {
    if (!this.pending || Run.isSurvival()) {
      return;
    }
    this.pending = false;
    Run.setSurvival(true);
    Remotes.Notify.fireAll(HardStory.survivalBegins);
    Metrics.log('hard_fase2_noche', DayNight.getDay());
  }

  // Métrica «abandono en la pantalla Sol murió» (sección 15), solo en el servidor: alguien se fue
  // mientras la pantalla seguía abierta.
  private measureAbandon(player: Player) {
    if (this.solDeathAt === undefined) {
      return;
    }
    if (os.clock() - this.solDeathAt <= Config.HardMode.SOL_DEATH_CLOSE_AFTER) {
      pcall(() => AnalyticsService.LogCustomEvent(player, 'hard_sol_abandono', 1));
    }
  }
}

export const HardPhase = new HardPhaseSystem();
