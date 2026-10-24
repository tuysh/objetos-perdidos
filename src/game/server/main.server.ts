// Punto de entrada del servidor del JUEGO: crea los remotes y arranca cada sistema en orden.
// El orden importa: cada sistema puede usar a los de arriba en su start(), y las señales avisan a
// quien escucha en el orden en que se conectó. Si uno falla al arrancar, queda el aviso en Output
// y los demás siguen.
import 'game/shared/Remotes';
import { RunService } from '@rbxts/services';
import { startAvatar } from 'common/server/Avatar';
import { Collection } from 'common/server/Collection';
import { removeTemplateLeftovers } from 'common/server/TemplateCleanup';
import { Titles } from 'common/server/Titles';
import { Companion } from './creatures/Companion';
import { Creature } from './creatures/Creature';
import { Sewer } from './creatures/Sewer';
import { DayNight } from './cycle/DayNight';
import { Deck } from './cycle/Deck';
import { Nights } from './cycle/Nights';
import { Consumables } from './economy/Consumables';
import { Digging } from './economy/Digging';
import { Shop } from './economy/Shop';
import { HardCatalog } from './hard/deck/HardCatalog';
import { HardServer } from './hard/HardServer';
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
startSafely('Collection', () => Collection.start());
startSafely('Titles', () => Titles.start()); // título del modo difícil junto al nombre

// Los del juego
startSafely('TerrainGen', () => TerrainGen.start());
startSafely('Run', () => Run.start()); // la partida compartida: objetos entregados, piedad, medidor, modificadores
startSafely('PlayerData', () => PlayerData.start());
startSafely('World', () => World.start()); // el refugio y sus partes
startSafely('Shop', () => Shop.start());
startSafely('Consumables', () => Consumables.start());
startSafely('Markers', () => Markers.start());
startSafely('Digging', () => Digging.start());
startSafely('Death', () => Death.start());
startSafely('Mines', () => Mines.start());
startSafely('Liminal', () => Liminal.start());
startSafely('Companion', () => Companion.start());
startSafely('Nights', () => Nights.start());
startSafely('Dialogue', () => Dialogue.start());
startSafely('Sewer', () => Sewer.start());
startSafely('Npcs', () => Npcs.start());
startSafely('Vote', () => Vote.start());
// Los que dependen del modo (Run lo sabe cuando llega el primer jugador): el modo normal empieza su
// día 1 en ese momento. Cada uno en su startSafely, para que un fallo no deje al juego sin días.
const mode = Run.waitForMode();
print(`[main] Servidor iniciado en modo: ${mode.upper()}`);
if (RunService.IsStudio() && mode === 'normal') {
  print(
    '[Studio] NOTA: Corriendo en modo NORMAL. Para probar el Modo Difícil: workspace:SetAttribute("StudioMode", "hard")',
  );
}
if (mode === 'hard') {
  startSafely('HardServer', () => HardServer.start()); // trae al hijo cazador (en vez de Creature)
} else {
  startSafely('Creature', () => Creature.start());
}
startSafely('Endings', () => Endings.start(mode));
startSafely('Deck', () => Deck.start(mode === 'hard' ? HardCatalog : undefined)); // casi al final: las cartas usan todos los sistemas de arriba
startSafely('Metrics', () => Metrics.start());
// El reloj va el último: su día 1 ya conoce el modo y todos los que escuchan sus señales están conectados.
startSafely('DayNight', () => DayNight.start());
