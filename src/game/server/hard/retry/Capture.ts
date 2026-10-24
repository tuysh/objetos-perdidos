// Cómo te encontró (docs/modo-dificil.md, sección 11). El golpe anota la razón antes de que
// el daño borre el escondite; la pantalla de muerte y la final leen esa nota.
import { Lighting } from '@rbxts/services';
import { Run } from 'game/server/run/Run';
import * as Config from 'game/shared/Config';
import { type HardFinalInfo, Remotes } from 'game/shared/Remotes';
import { HardStory } from 'game/shared/story/hard/HardStory';
import { LEARN_TEXTS } from 'game/shared/story/hard/LearnTexts';
import { zoneName } from 'game/shared/story/hard/ZoneNames';
import { readPlayer } from 'game/shared/WorldState';
import { HeatSampler } from '../heat/HeatSampler';
import { Learning } from '../heat/Learning';
import { HardHunt } from '../hunt/HardHunt';
import { Mimic } from '../escalation/Mimic';
import { type NoiseKind, Noise } from '../Noise';
import { Presence } from '../Presence';
import { Hideouts } from '../shelter/Hideouts';

const H = Config.HardMode;

export type CaptureReason = 'dig' | 'hide' | 'door' | 'lamp' | 'noise' | 'route' | 'mimic';

interface Snapshot {
  reason: CaptureReason;
  info: HardFinalInfo;
}

class CaptureSystem {
  private started = false;
  private signalMisses = 0; // §15: capturas sin señal previa. Los golpes ya exigen SIGNAL_MIN_TIME.
  private readonly last = new Map<Player, Snapshot>();

  start() {
    if (this.started) {
      return;
    }
    this.started = true;
    HardHunt.captureHook = (player) => this.remember(player);
    Run.restarted.connect(() => {
      this.last.clear();
      this.signalMisses = 0;
    });
  }

  misses(): number {
    return this.signalMisses;
  }

  reasonOf(player: Player): CaptureReason {
    return this.last.get(player)?.reason ?? 'route';
  }

  // La línea para la pantalla de muerte, y la tarjeta con el minimapa.
  lineFor(player: Player): string | undefined {
    const snapshot = this.last.get(player);
    if (!snapshot) {
      return undefined;
    }
    Remotes.HardCapture.fireClient(player, snapshot.info);
    return snapshot.info.line;
  }

  finalFor(player: Player): HardFinalInfo {
    return this.last.get(player)?.info ?? {};
  }

  private remember(player: Player) {
    const reason = this.infer(player);
    const info = this.describe(player, reason);
    this.last.set(player, { reason, info });
  }

  private infer(player: Player): CaptureReason {
    if (readPlayer(player, 'HiddenIn') !== undefined) {
      return 'hide';
    }
    if (HardHunt.anyWaitingAtDoor() && this.nearRefuge(player)) {
      return 'door';
    }
    const kind = this.loudestKind(player);
    if (kind === 'dig') {
      return 'dig';
    }
    if (kind === 'run') {
      return 'noise';
    }
    if (Presence.lampOn(player)) {
      return 'lamp';
    }
    if (os.clock() - Mimic.lastActiveTime() <= H.CAPTURE_MIMIC_WINDOW) {
      return 'mimic';
    }
    return 'route';
  }

  private nearRefuge(player: Player): boolean {
    const root = player.Character?.FindFirstChild('HumanoidRootPart');
    if (!root?.IsA('BasePart')) {
      return false;
    }
    return root.Position.sub(Config.REFUGE_CENTER).Magnitude <= Config.REFUGE_RADIUS * 2;
  }

  private loudestKind(player: Player): NoiseKind | undefined {
    let best: NoiseKind | undefined;
    let radius = 0;
    const since = os.clock() - H.CAPTURE_NOISE_WINDOW;
    for (const event of Noise.since(since)) {
      if (event.source === player && event.radius > radius) {
        radius = event.radius;
        best = event.kind;
      }
    }
    return best;
  }

  private describe(player: Player, reason: CaptureReason): HardFinalInfo {
    const root = player.Character?.FindFirstChild('HumanoidRootPart') as BasePart | undefined;
    const where = root ? zoneName(root.Position) : 'el claro';
    const hidden = readPlayer(player, 'HiddenIn');
    const hideout = hidden !== undefined ? Hideouts.get(hidden) : undefined;
    const hideName = hideout ? (HardStory.hideKind[hideout.kind] ?? hideout.kind) : HardStory.hideKind.closet;
    const hour = this.clockText(Lighting.ClockTime);
    return {
      line: this.line(reason, where, hideName, hour),
      learned: this.learned(),
      route: this.route(player),
    };
  }

  private line(reason: CaptureReason, zona: string, escondite: string, hora: string): string {
    if (reason === 'dig') {
      return HardStory.captureDig(zona);
    }
    if (reason === 'hide') {
      return HardStory.captureHide(escondite);
    }
    if (reason === 'door') {
      return HardStory.captureDoor(hora);
    }
    if (reason === 'lamp') {
      return HardStory.captureLamp;
    }
    if (reason === 'noise') {
      return HardStory.captureNoise;
    }
    if (reason === 'mimic') {
      return HardStory.captureMimic;
    }
    return HardStory.captureRoute;
  }

  private learned(): string[] {
    const seen = new Set<string>();
    const lines: string[] = [];
    for (const item of Learning.active()) {
      const text = LEARN_TEXTS[item.id];
      if (!seen.has(text)) {
        seen.add(text);
        lines.push(text);
      }
    }
    return lines;
  }

  // De noche, la ruta del hijo en los últimos 20 s. Si no hay hijo, la del jugador.
  private route(player: Player): Vector2[] {
    const trail = HardHunt.recentTrail();
    if (trail.size() >= 2) {
      const points: Vector2[] = [];
      for (const point of trail) {
        points.push(new Vector2(point.X, point.Z));
      }
      return points;
    }
    return HeatSampler.positionHistoryOf(player);
  }

  private clockText(hour: number): string {
    const whole = math.floor(hour) % 24;
    const minutes = math.floor((hour % 1) * 60);
    return string.format('%d:%02d', whole, minutes);
  }
}

export const Capture = new CaptureSystem();
