// Punto de entrada del cliente del JUEGO: arranca la interfaz y los efectos.
// Cada módulo arranca en su propio hilo: uno lento (que espera algo del servidor) o roto no
// bloquea a los demás. Si uno falla, queda el aviso en Output.
import { startAnimator } from 'common/client/animation/Animator';
import { collectionUi } from 'common/client/CollectionUi';
import { startNameTags } from 'common/client/NameTags';
import { startPromptUi } from 'common/client/PromptUi';
import { startShell } from 'common/client/Shell';
import { onWorldChanged, readWorld } from 'game/shared/WorldState';
import { startRoad } from './road/RoadClient';
import { startCreatureFx } from './fx/CreatureFx';
import { startEyeTransition } from './fx/EyeTransition';
import { startGlitches } from './fx/Glitches';
import { startHallucination } from './fx/Hallucination';
import { startSewerFx } from './fx/SewerFx';
import { startVhs } from './fx/Vhs';
import { HardClient } from './hard/HardClient';
import { startAlarm } from './hud/Alarm';
import { startDawnUi } from './hud/DawnUi';
import { startDigInput } from './hud/DigInput';
import { startEventCardUi } from './hud/EventCardUi';
import { startHotbar } from './hud/Hotbar';
import { startHud } from './hud/Hud';
import { startSolMessages } from './hud/SolMessages';
import { collectionPosition } from './hud/SurvivalLayout';
import { startSpeech } from './hud/Speech';
import { startAlbum } from './menus/Album';
import { startDeathScreen } from './menus/DeathScreen';
import { startDialogueUi } from './menus/DialogueUi';
import { startFinalUi } from './menus/FinalUi';
import { startMapUi } from './menus/map/MapUi';
import { startNoteUi } from './menus/NoteUi';
import { startShopUi } from './menus/ShopUi';
import { startSpectateUi } from './menus/SpectateUi';
import { startVisionUi } from './menus/VisionUi';
import { startVoteUi } from './menus/VoteUi';
import { startAmbience } from './world/Ambience';
import { startBeacons } from './world/Beacons';
import { startBorder } from './world/Border';
import { startClouds } from './world/Clouds';
import { startDistantHouse } from './world/DistantHouse';
import { startFarRing } from './world/FarRing';
import { startMoon } from './world/Moon';
import { startNightSky } from './world/NightSky';
import { startRunner } from './world/Runner';
import { startScenery } from './world/Scenery';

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

// El capítulo instala sus propios controles.
function startSurvival() {
  startSafely('CollectionUi', () => collectionUi.start(collectionPosition));

  startSafely('Hud', startHud);
  startSafely('Hotbar', startHotbar);
  startSafely('DigInput', startDigInput);
  startSafely('ShopUi', startShopUi);
  startSafely('MapUi', startMapUi);
  startSafely('Beacons', startBeacons);
  startSafely('NoteUi', startNoteUi);
  startSafely('Alarm', startAlarm);
  startSafely('Hallucination', startHallucination);
  startSafely('Vhs', startVhs);
  startSafely('Runner', startRunner);
  startSafely('Border', startBorder);
  startSafely('Moon', startMoon);
  startSafely('DistantHouse', startDistantHouse);
  startSafely('Ambience', startAmbience);
  startSafely('Glitches', startGlitches);
  startSafely('Clouds', startClouds);
  startSafely('FarRing', startFarRing);
  startSafely('Scenery', startScenery);
  startSafely('NightSky', startNightSky);
  startSafely('EyeTransition', startEyeTransition);
  startSafely('DeathScreen', startDeathScreen);
  startSafely('SewerFx', startSewerFx);
  startSafely('DialogueUi', startDialogueUi);
  startSafely('Speech', startSpeech);
  startSafely('VisionUi', startVisionUi);
  startSafely('SolMessages', startSolMessages);
  startSafely('CreatureFx', startCreatureFx);
  startSafely('DawnUi', startDawnUi);
  startSafely('EventCardUi', startEventCardUi);
  startSafely('VoteUi', startVoteUi);
  startSafely('FinalUi', startFinalUi);
  startSafely('SpectateUi', startSpectateUi);
  startSafely('Album', startAlbum);
  startSafely('HardClient', () => HardClient.start()); // solo hace algo si el servidor es de modo difícil
}

// El modo se fija una vez, tanto si ya llegó como si todavía se está construyendo la partida.
function startDestination() {
  const mode = readWorld('Mode');
  if (mode === undefined) {
    return;
  }
  waiting.Disconnect();
  if (mode === 'dream') {
    startSafely('Road', startRoad);
  } else {
    startSurvival();
  }
}
const waiting = onWorldChanged('Mode', startDestination);
startDestination();
