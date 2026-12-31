// Una parada en el arcén. El tablero de récords y la salida se conectan después del montaje.
import { Workspace } from '@rbxts/services';
import { bed } from 'lobby/shared/appearances/Bed';
import { road } from 'lobby/shared/appearances/Road';
import { stop } from 'lobby/shared/appearances/Stop';
import { SPAWN } from 'lobby/shared/Config';

class LobbyRoom {
  bed!: BasePart;

  start() {
    const folder = new Instance('Folder');
    folder.Name = 'Lobby';
    road(folder);
    stop(folder);
    this.bed = bed(folder);

    const spawn = new Instance('SpawnLocation');
    spawn.Name = 'Spawn';
    spawn.Anchored = true;
    spawn.Neutral = true;
    spawn.Size = new Vector3(4, 0.2, 4);
    spawn.CFrame = new CFrame(SPAWN);
    spawn.Transparency = 1;
    spawn.CanCollide = false;
    spawn.Duration = 0;
    spawn.Parent = folder;
    folder.Parent = Workspace;
  }
}

export const Room = new LobbyRoom();
