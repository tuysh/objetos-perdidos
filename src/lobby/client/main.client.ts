// Punto de entrada del cliente del LOBBY: arranca la interfaz común y la del lobby.
// Cada módulo arranca en su propio hilo: uno lento o roto no bloquea a los demás.
import { startAnimator } from 'common/client/animation/Animator';
import { collectionUi } from 'common/client/CollectionUi';
import { startNameTags } from 'common/client/NameTags';
import { startPromptUi } from 'common/client/PromptUi';
import { startShell } from 'common/client/Shell';
import { startHardBoardUi } from './HardBoardUi';
import { startMorning } from './Morning';
import { startTicketUi } from './TicketUi';
import { startTravelUi } from './TravelUi';

function startSafely(name: string, start: () => void) {
  task.spawn(() => {
    const [ok, problem] = pcall(start);
    if (!ok) {
      warn(`[main] ${name} falló al arrancar: ${problem}`);
    }
  });
}

// Comunes a los dos places
startSafely('Shell', startShell);
startSafely('PromptUi', startPromptUi);
startSafely('NameTags', startNameTags);
startSafely('Animator', startAnimator);
startSafely('CollectionUi', () => collectionUi.start());

// Los del lobby
startSafely('Morning', startMorning);
startSafely('TravelUi', startTravelUi);
startSafely('TicketUi', startTicketUi);
startSafely('HardBoardUi', startHardBoardUi);
