// La batida con Los Otros (docs/diseno-loop.md, 6.2): una fila barre el campo. Dejarlos cavar (te
// dan cosas, Verdad +10) o distraerlos (te donan dinero, Víctima +10). Ver npcs/Others.
import { Others } from 'game/server/npcs/Others';
import type { DeckEvent } from './DeckEvent';

export const BatidaEvent: DeckEvent = {
  start() {
    Others.startBatida();
  },
  stop() {
    Others.stopBatida();
  },
};
