// Arranca los cinco sistemas de NPC del juego y limpia los NPC llevados por el hijo al reiniciar.
import { Run } from 'game/server/run/Run';
import { Cartero } from './Cartero';
import { Nest } from './Nest';
import { forgetTakenNpcs } from './NpcKit';
import { Oculista } from './Oculista';
import { Others } from './Others';
import { Visitor } from './Visitor';

class AllNpcs {
  start() {
    Cartero.start();
    Oculista.start();
    Visitor.start();
    Others.start();
    Nest.start();
    Run.restarted.connect(() => {
      return forgetTakenNpcs();
    });
  }
}

export const Npcs = new AllNpcs();
