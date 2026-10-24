// Señal del hijo (docs/modo-dificil.md, sección 5): la lámpara del jugador parpadea cuando un hijo
// está a menos de LAMP_FLICKER_DIST studs. Es solo visual y local (cambia el brillo de la PointLight
// «Lamp» de su personaje en este cliente), y sin zumbido, para no confundirse con el apagón de la
// lámpara. Los hijos se buscan como en CreatureFx (modelos «Criatura» en Workspace).
import { Players, RunService, Workspace } from '@rbxts/services';
import * as Config from 'game/shared/Config';

const H = Config.HardMode;

const SCAN_SECONDS = 0.5;
const FLICKER_SECONDS = 0.08; // cada cuánto cambia el brillo mientras parpadea
const FLICKER_MIN = 0.05; // el brillo va de esta fracción del normal…
const FLICKER_MAX = 1.3; // …a esta

function isCreature(instance: Instance): instance is Model {
  return instance.IsA('Model') && instance.Name === 'Criatura' && instance.PrimaryPart !== undefined;
}

class LampFlicker {
  private creatures: Model[] = [];
  private nextScanAt = 0;
  private nextStepAt = 0;
  private lamp: PointLight | undefined; // la lámpara que está parpadeando
  private normalBrightness = 0;

  start() {
    RunService.Heartbeat.Connect(() => this.update(os.clock()));
  }

  private update(now: number) {
    if (now >= this.nextScanAt) {
      this.nextScanAt = now + SCAN_SECONDS;
      this.creatures = Workspace.GetChildren().filter(isCreature);
    }
    const root = Players.LocalPlayer.Character?.FindFirstChild('HumanoidRootPart');
    const lamp = root?.FindFirstChild('Lamp');
    if (!root?.IsA('BasePart') || !lamp?.IsA('PointLight') || !this.isCreatureNear(root.Position)) {
      this.restore();
      return;
    }
    if (this.lamp !== lamp) {
      this.restore();
      this.lamp = lamp;
      this.normalBrightness = lamp.Brightness;
    }
    if (now >= this.nextStepAt) {
      this.nextStepAt = now + FLICKER_SECONDS;
      lamp.Brightness = this.normalBrightness * (FLICKER_MIN + math.random() * (FLICKER_MAX - FLICKER_MIN));
    }
  }

  private isCreatureNear(from: Vector3): boolean {
    return this.creatures.some(
      (creature) =>
        creature.Parent !== undefined &&
        creature.PrimaryPart !== undefined &&
        creature.PrimaryPart.Position.sub(from).Magnitude < H.LAMP_FLICKER_DIST,
    );
  }

  // Deja la lámpara como estaba.
  private restore() {
    if (this.lamp) {
      if (this.lamp.Parent) {
        this.lamp.Brightness = this.normalBrightness;
      }
      this.lamp = undefined;
    }
  }
}

export function startLampFlicker() {
  new LampFlicker().start();
}
