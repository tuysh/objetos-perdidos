// Alcantarilla (cliente). Mientras estás dentro: oscuridad roja, voces y agua de fondo, pasos y
// chapoteos al azar alrededor, susurros detrás de ti y una luz tenue en el personaje. Durante la
// persecución: gruñido, estática y la cámara late cuanto más cerca está el ahogado.
// Lo que sale en la pantalla (mensajes, CORRE, la captura) está en fx/sewer/SewerScreen.ts.
import { Lighting, Players, RunService, SoundService, Workspace } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import * as Sfx from 'common/shared/Sfx';
import * as Config from 'game/shared/Config';
import { Remotes, type SewerUpdate } from 'game/shared/Remotes';
import { SystemLines } from 'game/shared/story/SystemLines';
import { writePlayer } from 'game/shared/WorldState';
import { SewerScreen } from './sewer/SewerScreen';

const SEWER_HALF_SIZE = Config.SEWER_CELLS * Config.SEWER_CELL_SIZE + 30;
const SEWER_HALF_HEIGHT = 80;
const INSIDE_CHECK_SECONDS = 0.25;
// El ahogado empieza a notarse a 44 studs y está "encima" a 4.
const CHASER_NEAR = 4;
const CHASER_FAR_RANGE = 40;

function isInsideSewer(position: Vector3): boolean {
  const offset = position.sub(Config.SEWER_ORIGIN);
  return (
    math.abs(offset.X) <= SEWER_HALF_SIZE &&
    math.abs(offset.Z) <= SEWER_HALF_SIZE &&
    math.abs(offset.Y) <= SEWER_HALF_HEIGHT
  );
}

function rootPart(): BasePart | undefined {
  const root = Players.LocalPlayer.Character?.FindFirstChild('HumanoidRootPart');
  return root?.IsA('BasePart') ? root : undefined;
}

// El ahogado que te persigue a ti se llama Ahogado_<UserId> (o Ahogado_<Nombre>).
function chaserPosition(): Vector3 | undefined {
  const player = Players.LocalPlayer;
  const chaser =
    Workspace.FindFirstChild(`Ahogado_${player.UserId}`) ??
    Workspace.FindFirstChild(`Ahogado_${player.Name}`);
  return chaser?.IsA('PVInstance') ? chaser.GetPivot().Position : undefined;
}

// La estática de pantalla la dibuja fx/Vhs.ts leyendo este atributo.
function setStatic(amount: number) {
  writePlayer(Players.LocalPlayer, 'Static', amount);
}

// Todo lo que existe solo mientras estás dentro; al salir se destruye.
interface InsideEffects {
  darkness: ColorCorrectionEffect;
  voices: Sound;
  water: Sound;
  growl: Sound;
  growlDistortion: DistortionSoundEffect;
  light?: PointLight;
}

class SewerFx {
  private readonly screen = new SewerScreen();
  private inside: InsideEffects | undefined;
  private isChasing = false;
  // 0 = el ahogado está lejos, 1 = encima
  private chaserCloseness = 0;
  private nextStepAt = 0;
  private nextWhisperAt = 0;
  private lastInsideCheckAt = 0;

  start() {
    RunService.Heartbeat.Connect(() => this.update());
    Remotes.SewerState.onClient((update) => this.onStateChanged(update));
  }

  // ---------- Entrar y salir ----------

  private enter() {
    const voices = Sfx.loop('amb.voices', SoundService, { volume: 0.5 });
    Ui.make('EqualizerSoundEffect', { HighGain: -25, MidGain: -6, LowGain: 3 }, voices);
    const growl = Sfx.loop('drowned.growl', SoundService, { volume: 0 });

    this.inside = {
      darkness: Ui.make(
        'ColorCorrectionEffect',
        {
          Name: 'SewerDark',
          Brightness: -0.35,
          Contrast: 0.25,
          Saturation: -0.5,
          TintColor: Color3.fromRGB(200, 120, 115),
        },
        Lighting,
      ),
      voices,
      water: Sfx.loop('amb.sewer', SoundService, { volume: 0.6 }),
      growl,
      growlDistortion: Ui.make('DistortionSoundEffect', { Level: 0.3 }, growl),
    };

    const now = os.clock();
    this.nextStepAt = now + math.random(3, 7);
    this.nextWhisperAt = now + math.random(15, 30);
  }

  private leave() {
    this.stopChase();
    const inside = this.inside;
    this.inside = undefined;
    inside?.darkness.Destroy();
    inside?.voices.Destroy();
    inside?.water.Destroy();
    inside?.growl.Destroy();
    inside?.growlDistortion.Destroy();
    inside?.light?.Destroy();
  }

  // ---------- Cada cuadro ----------

  private update() {
    const root = rootPart();
    const now = os.clock();

    if (now - this.lastInsideCheckAt > INSIDE_CHECK_SECONDS) {
      this.lastInsideCheckAt = now;
      this.checkInside(root);
    }
    if (!this.inside || !root) {
      return;
    }

    if (now >= this.nextStepAt) {
      this.nextStepAt = now + math.random(4, 11);
      this.playNearbyNoise(root.Position);
    }
    if (now >= this.nextWhisperAt) {
      this.nextWhisperAt = now + math.random(20, 45);
      this.playWhisperBehind();
    }
    if (this.isChasing) {
      this.updateChase(root.Position);
    }
  }

  private checkInside(root: BasePart | undefined) {
    const isNowInside = root !== undefined && isInsideSewer(root.Position);
    if (isNowInside && !this.inside) {
      this.enter();
    } else if (!isNowInside && this.inside) {
      this.leave();
    }

    // Luz tenue en el personaje (se rehace si reapareció)
    if (this.inside && root && !root.FindFirstChild('SewerLight')) {
      this.inside.light?.Destroy();
      this.inside.light = Ui.make(
        'PointLight',
        {
          Name: 'SewerLight',
          Range: 9,
          Brightness: 0.5,
          Color: Color3.fromRGB(255, 190, 170),
          Shadows: true,
        },
        root,
      );
    }
  }

  // Un paso o un chapoteo en algún lugar a 10-25 studs de ti.
  private playNearbyNoise(center: Vector3) {
    const direction = CFrame.Angles(0, math.random() * math.pi * 2, 0).LookVector;
    const position = center.add(direction.mul(math.random(10, 25)));
    if (math.random() < 0.6) {
      Sfx.at(position, 'drowned.step', { volume: 0.8, vary: 0.1, maxDistance: 60 });
    } else {
      Sfx.at(position.add(new Vector3(0, 4, 0)), 'splash', {
        volume: 0.25,
        speed: 1.6,
        vary: 0.2,
        maxDistance: 60,
      });
    }
  }

  // Un susurro justo detrás de la cámara.
  private playWhisperBehind() {
    const camera = Workspace.CurrentCamera;
    if (!camera) {
      return;
    }
    const behind = camera.CFrame.mul(new CFrame(0, 0, 1.5)).Position;
    Sfx.at(behind, 'whisper', { volume: 0.7, speed: 0.8, minDistance: 2, maxDistance: 10 });
  }

  // ---------- Persecución ----------

  private startChase() {
    this.isChasing = true;
    this.screen.showRun(true);
    this.inside?.growl.Play();
    RunService.BindToRenderStep('SewerShake', Enum.RenderPriority.Camera.Value + 1, () => this.shakeCamera());
  }

  private stopChase() {
    this.isChasing = false;
    this.screen.showRun(false);
    RunService.UnbindFromRenderStep('SewerShake');
    this.inside?.growl.Stop();
    setStatic(0);
  }

  private updateChase(playerPosition: Vector3) {
    const chaser = chaserPosition();
    if (chaser) {
      const distance = chaser.sub(playerPosition).Magnitude;
      this.chaserCloseness = math.clamp(1 - (distance - CHASER_NEAR) / CHASER_FAR_RANGE, 0, 1);
    } else {
      this.chaserCloseness = 0;
    }

    setStatic(this.chaserCloseness);
    if (this.inside) {
      this.inside.growl.Volume = 0.2 + 1.8 * this.chaserCloseness;
      this.inside.growlDistortion.Level = 0.3 + 0.7 * this.chaserCloseness;
    }
    this.screen.animateRun(this.chaserCloseness);
  }

  // Latido: dos golpes rápidos, más fuertes y seguidos cuanto más cerca está el ahogado.
  private shakeCamera() {
    const closeness = this.chaserCloseness;
    const camera = Workspace.CurrentCamera;
    if (closeness < 0.3 || !camera) {
      return;
    }
    const beatPhase = (os.clock() * (1 + closeness * 1.5)) % 1;
    const firstBeat = math.max(0, 1 - beatPhase * 8);
    const secondBeat = 0.6 * math.max(0, 1 - math.abs(beatPhase - 0.22) * 8);
    const angle = (firstBeat + secondBeat) * closeness * 0.03;
    camera.CFrame = camera.CFrame.mul(
      CFrame.Angles((math.random() - 0.5) * angle, (math.random() - 0.5) * angle, 0),
    );
  }

  // ---------- Lo que avisa el servidor ----------

  private onStateChanged(update: SewerUpdate) {
    if (update.state === 'enter') {
      if (!this.inside) {
        this.enter();
      }
      this.screen.fadeFromBlack(2);
      this.screen.showMessage(SystemLines.sewer.enter, 3);
    } else if (update.state === 'reward') {
      this.screen.showMessage(SystemLines.sewer.rewardPrefix + update.name.sub(1, 60), 4);
    } else if (update.state === 'chase') {
      this.startChase();
    } else if (update.state === 'escaped') {
      this.stopChase();
      this.screen.fadeFromWhite(1.5);
      this.screen.showMessage(SystemLines.sewer.escaped, 3);
    } else if (update.state === 'caught') {
      this.stopChase();
      setStatic(1);
      const lines = update.lines.filter((line) => typeIs(line, 'string')).map((line) => line.sub(1, 120));
      // Al terminar de escribir: silencio de golpe
      this.screen.playCaught(lines, () => {
        setStatic(0);
        this.inside?.voices.Stop();
        this.inside?.water.Stop();
        this.inside?.growl.Stop();
      });
    }
  }
}

export function startSewerFx() {
  new SewerFx().start();
}
