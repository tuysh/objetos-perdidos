// Punto de entrada del servidor del LOBBY: crea los remotes y arranca cada sistema en orden.
// El orden importa: Departure necesita la cama de Room.
import 'lobby/shared/Remotes';
import { Collection } from 'common/server/Collection';
import { removeTemplateLeftovers } from 'common/server/TemplateCleanup';
import { Titles } from 'common/server/Titles';
import { Boards } from './Boards';
import { Departure } from './Departure';
import { Room } from './Room';

function startSafely(name: string, start: () => void) {
  const [ok, problem] = pcall(start);
  if (!ok) {
    warn(`[main] ${name} falló al arrancar: ${problem}`);
  }
}

startSafely('TemplateCleanup', removeTemplateLeftovers);
startSafely('Collection', () => Collection.start());
startSafely('Titles', () => Titles.start()); // título del modo difícil junto al nombre

// Los del lobby
startSafely('Room', () => Room.start());
startSafely('Boards', () => Boards.start());
startSafely('Departure', () => Departure.start());
