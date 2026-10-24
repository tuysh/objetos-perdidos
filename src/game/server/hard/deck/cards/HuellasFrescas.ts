// Huellas frescas (docs/modo-dificil.md, sección 9): muestra las huellas de la ruta
// de anoche y las zonas de mayor calor en el mapa durante el día. Da información de hábitos.
import { Players } from '@rbxts/services';
import type { DeckEvent, EventContext } from 'game/server/cycle/events/DeckEvent';
import { HeatMap } from 'game/server/hard/heat/HeatMap';
import { Learning } from 'game/server/hard/heat/Learning';
import { HardHunt } from 'game/server/hard/hunt/HardHunt';
import { Remotes } from 'game/shared/Remotes';
import { HardEventCopy } from 'game/shared/story/hard/HardEventCopy';
import { LEARN_TEXTS } from 'game/shared/story/hard/LearnTexts';

class HuellasFrescasEvent implements DeckEvent {
  private markerKeys: string[] = [];
  private playerConn?: RBXScriptConnection;

  start(_context: EventContext) {
    this.cleanMarkers();

    const points: Vector3[] = [];
    const trail = HardHunt.lastNightTrail();
    if (trail.size() > 0) {
      const step = math.max(1, math.floor(trail.size() / 15));
      for (let i = 0; i < trail.size(); i += step) {
        points.push(trail[i]);
      }
    }

    for (const cell of HeatMap.top5('route')) {
      points.push(HeatMap.cellToWorld(cell.cx, cell.cz));
    }

    this.markerKeys = points.map((_, i) => `huella_${i}`);
    for (let i = 0; i < points.size(); i++) {
      Remotes.Marker.fireAll({
        key: this.markerKeys[i],
        position: points[i],
        label: 'Huella',
      });
    }

    this.playerConn = Players.PlayerAdded.Connect((player) => {
      task.delay(1, () => {
        for (let i = 0; i < points.size(); i++) {
          Remotes.Marker.fireClient(player, {
            key: this.markerKeys[i],
            position: points[i],
            label: 'Huella',
          });
        }
      });
    });

    const activeLearned = Learning.active();
    if (activeLearned.size() > 0) {
      const habitNames = activeLearned.map((item) => LEARN_TEXTS[item.id] ?? item.id).join(' • ');
      Remotes.Notify.fireAll(HardEventCopy.lines.huellasInfo(habitNames));
    } else {
      Remotes.Notify.fireAll(HardEventCopy.lines.huellasNoLearn);
    }
  }

  stop() {
    this.cleanMarkers();
  }

  private cleanMarkers() {
    this.playerConn?.Disconnect();
    this.playerConn = undefined;
    for (const key of this.markerKeys) {
      Remotes.Marker.fireAll({ key });
    }
    this.markerKeys = [];
  }
}

export const HuellasFrescas = new HuellasFrescasEvent();
