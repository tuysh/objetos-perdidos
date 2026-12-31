// Récords del modo difícil (docs/modo-dificil.md, secciones 11 y 13): al amanecer sube las noches
// y el puntaje (noches × modificadores) a las tablas duras (common/server/HardTables), pero solo si
// la partida del jugador es válida (Run.isValid: no estuvo ausente ni hizo trampa). El récord
// personal (Collection.records(player, 'hard')) lo guarda RunRecords siempre.
import { HardTables } from 'common/server/HardTables';
import { Run } from 'game/server/run/Run';
import { RunRecords } from 'game/server/run/RunRecords';
import { Ghost } from './retry/Ghost';

class HardRecordsSystem {
  private started = false;

  start() {
    if (this.started) {
      return;
    }
    this.started = true;
    RunRecords.hardSink = (player, nights, previousBest) => {
      // La ruta pertenece al récord personal, aunque la partida no entre a la tabla pública.
      Ghost.saveIfBest(player, nights, previousBest);
      this.submit(player, nights);
    };
  }

  private submit(player: Player, nights: number) {
    if (!Run.isValid(player)) {
      return;
    }
    // El puntaje es una tabla aparte para partidas con modificadores: sin ellos vale igual que las noches.
    const score = Run.modsMultiplier() > 1 ? Run.score(nights) : 0;
    // Cada subida espera al DataStore: va en su propio hilo para no frenar el amanecer.
    task.spawn(() => HardTables.submit(player, nights, score));
  }
}

export const HardRecords = new HardRecordsSystem();
