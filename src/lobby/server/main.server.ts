// Punto de entrada del servidor del LOBBY: crea los remotes y arranca cada sistema en orden.
// El orden importa: la cola usa los cuartos de Room.
import 'lobby/shared/Remotes';
import { startAvatar } from 'common/server/Avatar';
import { Collection } from 'common/server/Collection';
import { removeTemplateLeftovers } from 'common/server/TemplateCleanup';
import { Boards } from './Boards';
import { Queue } from './Queue';
import { Room } from './Room';

function startSafely(name: string, start: () => void) {
  const [ok, problem] = pcall(start);
  if (!ok) {
    warn(`[main] ${name} falló al arrancar: ${problem}`);
  }
}

// Comunes a los dos places. El soñador (Avatar) va primero: tiene que estar en StarterPlayer
// antes de que aparezca nadie.
startSafely('Avatar', startAvatar);
startSafely('TemplateCleanup', removeTemplateLeftovers);
startSafely('Collection', () => {
  return Collection.start();
});

// Los del lobby
startSafely('Room', () => {
  return Room.start();
});
startSafely('Boards', () => {
  return Boards.start();
});
startSafely('Queue', () => {
  return Queue.start();
});
