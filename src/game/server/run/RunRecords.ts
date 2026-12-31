// A dónde va el récord de una partida, según el modo: el normal en sus récords y su tabla diaria;
// el difícil en los suyos (Collection.records(player, 'hard')) y, por el gancho `hardSink` que
// conecta HardServer, en las tablas duras. Una partida dura nunca toca lo normal.
import { Collection } from 'common/server/Collection';
import { Records } from 'common/server/Records';
import { Run } from './Run';

class RunRecordsSystem {
  // Lo asigna HardRecords.start(): sube las noches a las tablas duras (si la partida es válida).
  hardSink?: (player: Player, nights: number, previousBest: number) => void;

  // Al amanecer: récord personal y tablas del modo.
  dawn(player: Player, nights: number, previousBest: number) {
    Collection.submitRecord(player, nights, Run.score(nights), Run.mode());
    if (Run.isHard()) {
      this.hardSink?.(player, nights, previousBest);
    } else {
      Records.submit(player, nights);
    }
  }

  // Al terminar la partida: solo el récord personal (las tablas ya se subieron al amanecer).
  final(player: Player, nights: number) {
    Collection.submitRecord(player, nights, Run.score(nights), Run.mode());
  }
}

export const RunRecords = new RunRecordsSystem();
