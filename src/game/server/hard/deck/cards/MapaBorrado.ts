// Mapa borrado (docs/modo-dificil.md, sección 9): el hijo olvida su aprendizaje más fuerte
// y se limpia la capa de calor de rutas. Da un respiro de hábitos.
import type { DeckEvent, EventContext } from 'game/server/cycle/events/DeckEvent';
import { HeatMap } from 'game/server/hard/heat/HeatMap';
import { Learning } from 'game/server/hard/heat/Learning';
import { Remotes } from 'game/shared/Remotes';
import { HardEventCopy } from 'game/shared/story/hard/HardEventCopy';

class MapaBorradoEvent implements DeckEvent {
  start(_context: EventContext) {
    Learning.forgetStrongest();
    HeatMap.clear('route');
    Remotes.Notify.fireAll(HardEventCopy.lines.mapaBorrado);
  }
}

export const MapaBorrado = new MapaBorradoEvent();
