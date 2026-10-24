// Arranque de la interfaz y los efectos exclusivos del modo difícil. main.client.ts solo llama a
// HardClient.start(): vigila el atributo "Mode" y, cuando vale 'hard', arranca los módulos
// duros UNA vez. En el modo normal no carga nada de esta carpeta.
import { onWorldChanged, readWorld } from 'game/shared/WorldState';
import { startHardHud } from './HardHud';
import { startLampFlicker } from './LampFlicker';
import { startLearnNotice } from './LearnNotice';
import { startPostureInput } from './PostureInput';
import { startSolDeathUi } from './SolDeathUi';
import { startBarkInput } from './BarkInput';
import { startToolInput } from './ToolInput';
import { startFogFx } from './FogFx';
import { startFalseDawnFx } from './FalseDawnFx';
import { startCaptureCard } from './CaptureCard';
import { startFrostFx } from './FrostFx';
import { startGhostFx } from './GhostFx';

// Como en main.client.ts: cada módulo corre en su hilo para que uno roto no bloquee a los demás.
function startSafely(name: string, start: () => void) {
  task.spawn(() => {
    const [ok, problem] = pcall(start);
    if (!ok) {
      warn(`[HardClient] ${name} falló al arrancar: ${problem}`);
    }
  });
}

class HardClientSystem {
  private started = false;

  // Arranca los módulos duros una sola vez, y solo si el servidor es de modo difícil.
  start() {
    this.startOnce();
    onWorldChanged('Mode', () => this.startOnce());
  }

  private startOnce() {
    if (this.started || readWorld('Mode') !== 'hard') {
      return;
    }
    this.started = true;
    // Cada rebanada agrega aquí su línea: startSafely('Nombre', () => new Nombre().start());
    startSafely('SolDeathUi', startSolDeathUi);
    startSafely('PostureInput', startPostureInput);
    startSafely('LampFlicker', startLampFlicker);
    startSafely('LearnNotice', startLearnNotice);
    startSafely('HardHud', startHardHud);
    startSafely('BarkInput', startBarkInput);
    startSafely('ToolInput', startToolInput);
    startSafely('FogFx', startFogFx);
    startSafely('FalseDawnFx', startFalseDawnFx);
    startSafely('CaptureCard', startCaptureCard);
    startSafely('GhostFx', startGhostFx);
    startSafely('FrostFx', startFrostFx);
    startSafely('HardMode', () => print('[HardClient] modo difícil activo'));
  }
}

export const HardClient = new HardClientSystem();
