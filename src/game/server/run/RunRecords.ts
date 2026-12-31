// A dónde va el récord de una partida, según el modo: el normal en sus récords y su tabla diaria;
// el difícil en los suyos (Collection.records(player, 'hard')) y, por el gancho `hardSink` que
// conecta HardServer, en las tablas duras. Una partida dura nunca toca lo normal.
import { Players } from '@rbxts/services';
import { Collection } from 'common/server/Collection';
import { Records } from 'common/server/Records';
import { Run } from './Run';

class RunRecordsSystem {
  // Lo asigna HardRecords.start(): sube las noches a las tablas duras (si la partida es válida).
  hardSink?: (player: Player, nights: number, previousBest: number) => void;

  // Una marca guardada al amanecer sigue siendo nueva para el resumen de esta partida.
  private readonly improved = new Map<Player, number>();

  start() {
    Run.restarted.connect(() => this.improved.clear());
    Players.PlayerRemoving.Connect((player) => this.improved.delete(player));
  }

  // Al amanecer: récord personal y tablas del modo.
  dawn(player: Player, nights: number, previousBest: number) {
    if (nights > previousBest) this.improved.set(player, nights);
    Collection.submitRecord(player, nights, Run.score(nights), Run.mode());
    if (Run.isHard()) {
      this.hardSink?.(player, nights, previousBest);
    } else {
      Records.submit(player, nights);
    }
  }

  // Al terminar la partida: solo el récord personal (las tablas ya se subieron al amanecer).
  final(player: Player, nights: number) {
    const before = Collection.records(player, Run.mode()).best;
    const newBest = nights > before || (nights === before && this.improved.get(player) === nights);
    this.improved.delete(player);
    Collection.submitRecord(player, nights, Run.score(nights), Run.mode());
    return { best: math.max(before, nights), newBest, missing: math.max(0, before - nights) };
  }
}

export const RunRecords = new RunRecordsSystem();
