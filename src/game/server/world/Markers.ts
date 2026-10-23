// Marcas del mapa (client/MapUi): cada quien pone hasta Config.MAX_MARKERS y borra solo las suyas;
// todos ven las de todos (con el color de quien las puso, también como banderitas en el mundo).
// Viven en el perfil de PlayerData (son de esta partida).
import { Players } from '@rbxts/services';
import { PlayerData } from 'game/server/run/PlayerData';
import * as Config from 'game/shared/Config';
import { type MapMarker, Remotes } from 'game/shared/Remotes';
import { SystemLines } from 'game/shared/story/SystemLines';

const HALF_MAP = Config.MAP_SIZE / 2;
const BROADCAST_DELAY_ON_JOIN = 2; // cuando ya tiene su PlayerData y su interfaz

// Coordenada del mapa que manda el cliente: un número (no NaN) dentro de la zona jugable.
function isMapCoordinate(value: unknown): value is number {
  return (
    typeIs(value, 'number') &&
    // biome-ignore lint/suspicious/noSelfCompare: check for NaN
    value === value &&
    value >= -HALF_MAP &&
    value <= HALF_MAP
  );
}

function roundToTenth(value: number): number {
  return math.round(value * 10) / 10;
}

class MapMarkers {
  start() {
    Remotes.AddMarker.onServer((player, x, z) => {
      return this.add(player, x, z);
    });
    Remotes.RemoveMarker.onServer((player, index) => {
      return this.remove(player, index);
    });
    Players.PlayerAdded.Connect(() => {
      return task.delay(BROADCAST_DELAY_ON_JOIN, () => {
        return this.broadcast();
      });
    });
    Players.PlayerRemoving.Connect((player) => {
      return this.broadcast(player);
    });
  }

  private add(player: Player, x: unknown, z: unknown) {
    const profile = PlayerData.get(player);
    if (!profile || !isMapCoordinate(x) || !isMapCoordinate(z)) {
      return;
    }
    if (profile.markers.size() >= Config.MAX_MARKERS) {
      Remotes.Notify.fireClient(player, SystemLines.mapUi.full);
      return;
    }
    profile.markers.push({
      x: roundToTenth(x),
      z: roundToTenth(z),
    });
    this.broadcast();
  }

  // `index` es el MapMarker.index que le mandamos (desde 0).
  private remove(player: Player, index: unknown) {
    const profile = PlayerData.get(player);
    if (!profile || !typeIs(index, 'number') || index !== math.floor(index)) {
      return;
    }
    if (index < 0 || index >= profile.markers.size()) {
      return;
    }
    profile.markers.remove(index);
    this.broadcast();
  }

  // Manda a todos las marcas de todos (`leaving` ya no cuenta: se está yendo).
  private broadcast(leaving?: Player) {
    const markers: MapMarker[] = [];
    for (const player of Players.GetPlayers()) {
      const profile = player !== leaving ? PlayerData.get(player) : undefined;
      if (!profile) {
        continue;
      }
      profile.markers.forEach((marker, index) => {
        markers.push({
          x: marker.x,
          z: marker.z,
          ownerId: player.UserId,
          index,
        });
      });
    }
    Remotes.Markers.fireAll(markers);
  }
}

export const Markers = new MapMarkers();
