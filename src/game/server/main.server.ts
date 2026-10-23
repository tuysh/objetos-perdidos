// Punto de entrada del servidor del JUEGO: crea los remotes y arranca cada sistema en orden.
// El orden importa: cada sistema puede usar a los de arriba en su start(), y las señales avisan a
// quien escucha en el orden en que se conectó. Si uno falla al arrancar, queda el aviso en Output
// y los demás siguen.
import 'game/shared/Remotes';
import { startAvatar } from 'common/server/Avatar';
import { Collection } from 'common/server/Collection';
import { removeTemplateLeftovers } from 'common/server/TemplateCleanup';
import { Companion } from './creatures/Companion';
import { Creature } from './creatures/Creature';
import { Sewer } from './creatures/Sewer';
import { DayNight } from './cycle/DayNight';
import { Deck } from './cycle/Deck';
import { Nights } from './cycle/Nights';
import { Consumables } from './economy/Consumables';
import { Digging } from './economy/Digging';
import { Shop } from './economy/Shop';
import { Dialogue } from './npcs/Dialogue';
import { Npcs } from './npcs/Npcs';
import { Death } from './run/Death';
import { Endings } from './run/Endings';
import { Metrics } from './run/Metrics';
import { PlayerData } from './run/PlayerData';
import { Run } from './run/Run';
import { Vote } from './run/Vote';
import { Liminal } from './world/Liminal';
import { Markers } from './world/Markers';
import { Mines } from './world/Mines';
import { TerrainGen } from './world/TerrainGen';
import { World } from './world/World';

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

// Los del juego
startSafely('TerrainGen', () => {
  return TerrainGen.start();
});
startSafely('Run', () => {
  return Run.start();
}); // la partida compartida: objetos entregados, piedad, medidor, modificadores
startSafely('PlayerData', () => {
  return PlayerData.start();
});
startSafely('World', () => {
  return World.start();
}); // el refugio y sus partes
startSafely('DayNight', () => {
  return DayNight.start();
});
startSafely('Shop', () => {
  return Shop.start();
});
startSafely('Consumables', () => {
  return Consumables.start();
});
startSafely('Markers', () => {
  return Markers.start();
});
startSafely('Digging', () => {
  return Digging.start();
});
startSafely('Creature', () => {
  return Creature.start();
});
startSafely('Death', () => {
  return Death.start();
});
startSafely('Mines', () => {
  return Mines.start();
});
startSafely('Liminal', () => {
  return Liminal.start();
});
startSafely('Companion', () => {
  return Companion.start();
});
startSafely('Nights', () => {
  return Nights.start();
});
startSafely('Dialogue', () => {
  return Dialogue.start();
});
startSafely('Sewer', () => {
  return Sewer.start();
});
startSafely('Npcs', () => {
  return Npcs.start();
});
startSafely('Vote', () => {
  return Vote.start();
});
startSafely('Endings', () => {
  return Endings.start();
});
startSafely('Deck', () => {
  return Deck.start();
}); // casi al final: las cartas usan todos los sistemas de arriba
startSafely('Metrics', () => {
  return Metrics.start();
});
