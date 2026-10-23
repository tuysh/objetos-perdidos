// Interfaz de la partida (docs/direccion-arte.md, sección 8), en tarjetas de papel. Cada tarjeta es
// una clase de hud/cards/:
//   PhaseCard      arriba al centro: DÍA/NOCHE N, reloj, tiempo que queda, carta y condiciones
//   StatsCard      arriba a la izquierda: dinero, mochila, cosas de Sol, lo que cargas y el bote
//   VitalsCard     arriba a la derecha: vida, grietas y racha
//   Toasts         avisos sobre la barra de herramientas
//   DetectorBar    el detector, también sobre la barra
//   ScreenOverlay  grietas en la pantalla y la quemadura del día que no termina
// Este archivo solo las crea, las refresca cinco veces por segundo y les pasa lo que llega del servidor.
import { Players } from '@rbxts/services';
import { rumble } from 'common/client/Input';
import * as Ui from 'common/client/ui';
import * as Sfx from 'common/shared/Sfx';
import { Colors } from 'common/shared/Theme';
import { type DigResult, Remotes } from 'game/shared/Remotes';
import { SystemLines } from 'game/shared/story/SystemLines';
import { onPlayerChanged, onWorldChanged, readPlayer } from 'game/shared/WorldState';
import { DetectorBar } from './cards/DetectorBar';
import { PhaseCard } from './cards/PhaseCard';
import { ScreenOverlay } from './cards/ScreenOverlay';
import { StatsCard } from './cards/StatsCard';
import { tierColor } from './cards/TierColors';
import { Toasts } from './cards/Toasts';
import { VitalsCard } from './cards/VitalsCard';

const HUD_LINES = SystemLines.hud;
const REFRESH_SECONDS = 0.2;

class Hud {
  private readonly phaseCard: PhaseCard;
  private readonly statsCard: StatsCard;
  private readonly vitalsCard: VitalsCard;
  private readonly toasts: Toasts;
  private readonly detector: DetectorBar;
  private readonly overlay: ScreenOverlay;

  constructor() {
    const gui = Ui.screenGui('Hud');
    this.phaseCard = new PhaseCard(gui);
    this.statsCard = new StatsCard(gui);
    this.vitalsCard = new VitalsCard(gui);
    this.toasts = new Toasts(gui);
    this.detector = new DetectorBar(gui);
    this.overlay = new ScreenOverlay();
  }

  start() {
    Remotes.Notify.onClient((text) => {
      this.toasts.show(text);
      Sfx.play('ui.toast', { volume: 0.12, vary: 0.05 });
    });
    Remotes.DigResult.onClient((result) => this.showDigResult(result));
    Remotes.Detector.onClient((reading) => this.detector.setReading(reading));
    this.detector.startBeeping();

    this.watchCracks();
    this.playPhaseSounds();

    task.spawn(() => {
      for (;;) {
        this.refresh();
        task.wait(REFRESH_SECONDS);
      }
    });
  }

  private refresh() {
    this.phaseCard.refresh();
    this.statsCard.refresh();
    this.vitalsCard.refresh();
    this.detector.refresh();
    this.overlay.refresh();
  }

  // Cada palada avisa algo distinto; el mando vibra más fuerte cuanto mejor es lo que salió.
  private showDigResult(result: DigResult) {
    if (result.kind === 'progress') {
      rumble(0.22, 0.06, false);
      this.toasts.show(HUD_LINES.digging(result.hits, result.need), Colors.sky);
    } else if (result.kind === 'empty') {
      rumble(0.14, 0.05, false);
      this.toasts.show(HUD_LINES.empty, Colors.paperDim);
    } else if (result.kind === 'dug') {
      rumble(0.14, 0.05, false);
      this.toasts.show(HUD_LINES.dug, Colors.paperDim);
    } else if (result.kind === 'common') {
      const isRare = result.tier === 'rare';
      rumble(isRare ? 0.42 : 0.3, 0.11, isRare);
      this.toasts.show(HUD_LINES.found(result.name, Ui.money(result.value)), tierColor(result.tier));
    } else if (result.kind === 'lost') {
      Sfx.play('ui.lost', { volume: 0.7 });
      rumble(0.65, 0.25, true);
      this.toasts.show(HUD_LINES.lost(result.name), tierColor('lost'));
      if (result.desc !== '') {
        this.toasts.show(result.desc, Colors.butter);
      }
    } else if (result.kind === 'bagfull') {
      Sfx.play('bag.full', { volume: 0.6 });
      rumble(0.45, 0.14, true);
      this.toasts.show(HUD_LINES.bagfull, Colors.danger);
    }
  }

  // Una grieta nueva hace vibrar el mando y se dibuja en la pantalla.
  private watchCracks() {
    const player = Players.LocalPlayer;
    let previousCracks = readPlayer(player, 'Grietas') ?? 0;
    this.overlay.drawCracks(previousCracks);

    onPlayerChanged(player, 'Grietas', (value) => {
      const cracks = value ?? 0;
      if (cracks > previousCracks) {
        rumble(0.6, 0.22, true);
      }
      previousCracks = cracks;
      this.overlay.drawCracks(cracks);
    });
  }

  // Campanada al atardecer, golpe grave al anochecer.
  private playPhaseSounds() {
    onWorldChanged('Dusk', (isDusk) => {
      if (isDusk === true) {
        Sfx.play('ui.dusk', { volume: 0.5 });
      }
    });
    onWorldChanged('Phase', (phase) => {
      if (phase === 'Night') {
        Sfx.play('ui.night', { volume: 0.6 });
      }
    });
  }
}

export function startHud() {
  new Hud().start();
}
