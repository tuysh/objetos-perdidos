// La Luna con ojos: aparece de noche desde el día Config.MOON_FROM_DAY, siempre de cara a la
// cámara, se mece, mira a sacudidas y parpadea. Sincroniza el atributo FaseLuna con RedMoon.
// Si la miras fijamente Config.MOON_STARE_TIME segundos, castiga una vez: Remotes.MoonStare
// (rompe a Eco). El modelo está en moon/MoonModel.ts y el efecto en pantalla en
// moon/MoonStareEffect.ts.
import { RunService, Workspace } from '@rbxts/services';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { type MoonPhase, onWorldChanged, readWorld, writeWorld } from 'game/shared/WorldState';
import { MoonModel } from './moon/MoonModel';
import { MoonStareEffect } from './moon/MoonStareEffect';

const MOON_POSITION = Config.MOON_DIRECTION.mul(Config.MOON_DISTANCE);
const STARE_DOT = 0.985; // qué tan centrada en la pantalla cuenta como "mirarla"
const BLINK_SECONDS = 0.22;

// Fuera del mapa (alcantarilla o habitación) no hay cielo jugable.
function isMoonUp(cameraPosition: Vector3): boolean {
  const isInPlayableSky =
    math.max(math.abs(cameraPosition.X), math.abs(cameraPosition.Z)) <= Config.MAP_SIZE / 2 + 50;
  const isLateEnough = (readWorld('DayNumber') ?? 0) >= Config.MOON_FROM_DAY;
  return readWorld('Phase') === 'Night' && isLateEnough && isInPlayableSky;
}

// La fase que todos ven: roja con la Luna roja, si no llena.
function syncPhaseAttribute() {
  const phase: MoonPhase = readWorld('RedMoon') === true ? 'roja' : 'llena';
  if (readWorld('FaseLuna') !== phase) {
    writeWorld('FaseLuna', phase);
  }
}

class Moon {
  private readonly moon = new MoonModel(Config.MOON_RADIUS, Config.MOON_SEED);
  private readonly stareEffect = new MoonStareEffect();
  private isVisible = false;

  // Hacia dónde miran los ojos (-1..1), suavizado hacia un objetivo que cambia a sacudidas
  private look = Vector2.zero;
  private lookTarget = Vector2.zero;
  private nextLookChangeAt = 0;
  private blinkStartedAt = -1;
  private nextBlinkAt = os.clock() + 2.5;

  private secondsStaredAt = 0;
  private hasPunished = false;

  start() {
    let currentPhase: MoonPhase = 'llena';
    onWorldChanged('FaseLuna', (phase) => {
      const newPhase = phase ?? 'llena';
      if (newPhase !== currentPhase) {
        currentPhase = newPhase;
        this.moon.applyPhase(newPhase);
      }
    });
    RunService.RenderStepped.Connect((dt) => this.update(dt));
  }

  private update(dt: number) {
    const camera = Workspace.CurrentCamera;
    if (!camera) {
      return;
    }
    const cameraPosition = camera.CFrame.Position;
    const isUp = isMoonUp(cameraPosition);
    if (isUp !== this.isVisible) {
      this.isVisible = isUp;
      this.moon.model.Parent = isUp ? Workspace : undefined;
    }
    if (!isUp) {
      this.secondsStaredAt = 0;
      this.stareEffect.setProgress(0);
      return;
    }

    syncPhaseAttribute();
    const now = os.clock();
    this.updateLook(now, dt);
    this.moon.pose(this.facingCamera(now, cameraPosition), this.look, this.openness(now));
    this.checkStare(dt, camera);
  }

  private updateLook(now: number, dt: number) {
    if (now > this.nextLookChangeAt) {
      this.nextLookChangeAt = now + 0.6 + math.random() * 1.4;
      this.lookTarget = new Vector2((math.random() * 2 - 1) * 0.6, (math.random() * 2 - 1) * 0.5);
    }
    this.look = this.look.Lerp(this.lookTarget, math.min(1, dt * 10));
  }

  // 1 = abiertos; durante un parpadeo bajan a 0 y vuelven a subir.
  private openness(now: number): number {
    if (now > this.nextBlinkAt) {
      this.blinkStartedAt = now;
      this.nextBlinkAt = now + 2.4 + math.random() * 3.5;
    }
    const blinkProgress = (now - this.blinkStartedAt) / BLINK_SECONDS;
    const isBlinking = blinkProgress >= 0 && blinkProgress < 1;
    return isBlinking ? math.abs(math.cos(blinkProgress * math.pi)) : 1;
  }

  // De cara a la cámara, meciéndose despacio.
  private facingCamera(now: number, cameraPosition: Vector3): CFrame {
    const sway = CFrame.Angles(
      math.sin(now * 0.35) * 0.03,
      math.cos(now * 0.27) * 0.03,
      math.sin(now * 0.2) * 0.04,
    );
    return CFrame.lookAt(MOON_POSITION, cameraPosition).mul(sway);
  }

  // Mirarla suma tiempo; dejar de mirarla resta el doble de rápido.
  private checkStare(dt: number, camera: Camera) {
    const toMoon = MOON_POSITION.sub(camera.CFrame.Position);
    if (toMoon.Magnitude < 1) {
      return;
    }
    if (camera.CFrame.LookVector.Dot(toMoon.Unit) > STARE_DOT) {
      this.secondsStaredAt += dt;
    } else {
      this.secondsStaredAt = math.max(0, this.secondsStaredAt - dt * 2);
    }
    this.stareEffect.setProgress(math.clamp(this.secondsStaredAt / Config.MOON_STARE_TIME, 0, 1));

    if (!this.hasPunished && this.secondsStaredAt >= Config.MOON_STARE_TIME) {
      this.hasPunished = true;
      this.secondsStaredAt = 0;
      Remotes.MoonStare.fireServer();
      this.stareEffect.playPunishment();
    }
  }
}

export function startMoon() {
  new Moon().start();
}
