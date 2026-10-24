// Arranque de los sistemas exclusivos del modo difícil (docs/modo-dificil.md). Solo lo llama
// main.server.ts, y solo si Run.mode() es 'hard': el modo normal no carga nada de esta carpeta.
// Cada sistema duro (hunt/, heat/, tools/…) es clase + singleton con start() y se agrega aquí
// con su propio startSafely, en orden, para que uno roto no deje al juego sin días.
// Cada sistema se reinicia solo con su propio Run.restarted (el modo no cambia en vivo).

import { Nights } from 'game/server/cycle/Nights';
import { Death } from 'game/server/run/Death';
import { setFinalHook } from 'game/server/run/Endings';
import { setNoteProvider } from 'game/server/world/refuge/SolTable';
import * as Config from 'game/shared/Config';
import { writeWorld } from 'game/shared/WorldState';
import { HardPhase } from './HardPhase';
import { HardRecords } from './HardRecords';
import { HeatMap } from './heat/HeatMap';
import { HeatSampler } from './heat/HeatSampler';
import { Learning } from './heat/Learning';
import { HardHunt } from './hunt/HardHunt';
import { IntelProviders } from './hunt/IntelProviders';
import { Lamp } from './lamp/Lamp';
import { Pact } from './lamp/Pact';
import { NoiseSources } from './NoiseSources';
import { Presence } from './Presence';
import { Blackout } from './shelter/Blackout';
import { HardShelter } from './shelter/HardShelter';
import { Hideouts } from './shelter/Hideouts';
import { Tools } from './tools/Tools';
import { Escalation } from './escalation/Escalation';
import { Fog } from './escalation/Fog';
import { Scent } from './escalation/Scent';
import { FalseDawn } from './escalation/FalseDawn';
import { Pack } from './escalation/Pack';
import { Bosses } from './escalation/Bosses';
import { Variants } from './escalation/Variants';
import { Mimic } from './escalation/Mimic';
import { FakeEco } from './escalation/FakeEco';
import { FakeDoor } from './escalation/FakeDoor';
import { HabitNotes } from './notes/HabitNotes';
import { AfkWatch } from './retry/AfkWatch';
import { Capture } from './retry/Capture';
import { ColdZones } from './retry/ColdZones';
import { Ghost } from './retry/Ghost';
import { HardMetrics } from './retry/HardMetrics';

function startSafely(name: string, start: () => void) {
  const [ok, problem] = pcall(start);
  if (!ok) {
    warn(`[HardServer] ${name} falló al arrancar: ${problem}`);
  }
}

class HardServerSystem {
  private started = false;

  start() {
    if (this.started) {
      return;
    }
    this.started = true;
    writeWorld('BreathRange', Config.HardMode.BREATH_HEAR_DIST); // el cliente oye la respiración desde aquí
    // Cada rebanada agrega aquí su línea: startSafely('Nombre', () => Nombre.start());
    startSafely('HardPhase', () => HardPhase.start());
    startSafely('HardRecords', () => HardRecords.start());
    startSafely('Presence', () => Presence.start());
    startSafely('NoiseSources', () => NoiseSources.start());
    startSafely('HeatMap', () => HeatMap.start());
    startSafely('HeatSampler', () => HeatSampler.start());
    startSafely('Learning', () => Learning.start());
    startSafely('Hideouts', () => Hideouts.start());
    startSafely('IntelProviders', () => IntelProviders.start());
    startSafely('HardHunt', () => HardHunt.start());
    startSafely('HideoutsHunter', () =>
      Hideouts.setHunterHooks(
        (position) => HardHunt.hunterNear(position),
        (player) => HardHunt.strikeHidden(player),
      ),
    );
    startSafely('Lamp', () => Lamp.start());
    startSafely('Pact', () => Pact.start());
    startSafely('Tools', () => Tools.start());
    startSafely('HardShelter', () => HardShelter.start());
    startSafely('Blackout', () => Blackout.start());
    startSafely('Escalation', () => Escalation.start());
    startSafely('Fog', () => Fog.start());
    startSafely('Scent', () => Scent.start());
    startSafely('FalseDawn', () => {
      FalseDawn.start();
      FalseDawn.triggered.connect(() => HardHunt.stationAtRefugeDoor());
    });
    startSafely('Pack', () => Pack.start());
    startSafely('Bosses', () => Bosses.start());
    startSafely('Variants', () => Variants.start());
    startSafely('Mimic', () => Mimic.start());
    startSafely('FakeEco', () => FakeEco.start());
    startSafely('FakeDoor', () => FakeDoor.start());
    startSafely('HabitNotes', () => {
      HabitNotes.start();
      setNoteProvider(() => HabitNotes.todaysNote());
      Nights.dawnExtras = (summary) => {
        HabitNotes.onDawn(summary.night);
        const learned = HabitNotes.learnedLines();
        if (learned.size() > 0) {
          summary.learned = learned;
        }
      };
    });
    startSafely('Capture', () => {
      Capture.start();
      Death.captionHook = (player, cause) => (cause === 'Criatura' ? Capture.lineFor(player) : undefined);
      setFinalHook((player, survived) => {
        Ghost.saveIfBest(player, survived);
        return Capture.finalFor(player);
      });
    });
    startSafely('Ghost', () => Ghost.start());
    startSafely('AfkWatch', () => AfkWatch.start());
    startSafely('ColdZones', () => ColdZones.start());
    startSafely('HardMetrics', () => HardMetrics.start());
    startSafely('HardMode', () => print('[HardServer] modo difícil activo'));
  }
}

export const HardServer = new HardServerSystem();
