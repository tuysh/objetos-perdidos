// Pánico por cercanía del hijo de Sol y la Luna: gruñido saturado, latido, respiración, viñeta,
// parpadeo rojo, cámara que se cierra y tiembla, estática (atributo StaticCreature) y la carita
// que aparece una vez por noche. Con la Luna roja, sus ojos brillan rojos.
// Cómo se mueve (cojea, corre a cuatro patas, se queda mirando) lo hace el Animator.
import { Players, RunService, SoundService, Workspace } from '@rbxts/services';
import { rumble } from 'common/client/Input';
import * as Ui from 'common/client/ui';
import * as Sfx from 'common/shared/Sfx';
import { readWorld, writePlayer } from 'game/shared/WorldState';

// El pánico empieza a 70 studs y es total a 10.
const FAR_DISTANCE = 70;
const NEAR_DISTANCE = 10;
const BREATH_START_DISTANCE = 25;
const SHAKE_START_DISTANCE = 20;
const FACE_FLASH_DISTANCE = 45;
const FACE_FLASH_SECONDS = 0.2;
const SCAN_SECONDS = 0.5;
const FOV_SQUEEZE = 14;
const BLACK = new Color3(0, 0, 0);
const EYE_WHITE = new Color3(1, 1, 1);
const EYE_RED = Color3.fromRGB(255, 40, 50);

function isCreature(instance: Instance): instance is Model {
  const hasCreatureName = instance.Name === 'Criatura' || instance.Name.sub(1, 4) === 'Hijo';
  return instance.IsA('Model') && instance.PrimaryPart !== undefined && hasCreatureName;
}

function makeOval(
  x: number,
  y: number,
  width: number,
  height: number,
  color: Color3,
  parent: Instance,
): Frame {
  const oval = Ui.make(
    'Frame',
    {
      AnchorPoint: new Vector2(0.5, 0.5),
      Position: UDim2.fromScale(x, y),
      Size: UDim2.fromScale(width, height),
      BackgroundColor3: color,
      BorderSizePixel: 0,
      ZIndex: 6,
    },
    parent,
  );
  Ui.make('UICorner', { CornerRadius: new UDim(0.5, 0) }, oval);
  return oval;
}

function listenerPosition(camera: Camera): Vector3 {
  const root = Players.LocalPlayer.Character?.FindFirstChild('HumanoidRootPart');
  return root?.IsA('BasePart') ? root.Position : camera.CFrame.Position;
}

class CreatureFx {
  private readonly gui: ScreenGui;
  private readonly darkEdges: Frame[];
  private readonly redFlash: Frame;
  private readonly face: Frame;
  private readonly growl: Sound;
  private readonly growlDistortion: DistortionSoundEffect;
  private readonly heartbeat: Sound;
  private readonly breath: Sound;

  private creatures: Model[] = [];
  private nextScanAt = 0;
  // 0 = tranquilo, 1 = la criatura está encima (se suaviza para que no salte)
  private panic = 0;
  private fieldOfViewBeforePanic: number | undefined;
  private lastStaticSent = 0;
  private nextRumbleAt = 0;
  private faceShownOnNight = -1;

  constructor() {
    this.gui = Ui.screenGui('CreatureFx', true);
    this.gui.DisplayOrder = 40;

    // La vista se cierra: bordes negros
    this.darkEdges = Ui.darkEdges(this.gui, 0.35);
    this.redFlash = Ui.make(
      'Frame',
      {
        Size: UDim2.fromScale(1, 1),
        BackgroundColor3: Color3.fromRGB(150, 0, 0),
        BackgroundTransparency: 1,
        BorderSizePixel: 0,
        Active: false,
      },
      this.gui,
    );
    this.face = this.buildFace();

    this.growl = Sfx.loop('son.growl', SoundService, { volume: 0 });
    this.growlDistortion = Ui.make('DistortionSoundEffect', { Level: 0 }, this.growl);
    Ui.make('EqualizerSoundEffect', { LowGain: 10, MidGain: 6, HighGain: 2 }, this.growl);
    this.heartbeat = Sfx.loop('heartbeat', SoundService, { volume: 0 });
    this.breath = Sfx.loop('son.breath', SoundService, { volume: 0 });
  }

  // ---------- Construcción ----------

  // La carita que Sol le dio, sobre blanco: la máscara de porcelana con sus diez rayos.
  private buildFace(): Frame {
    const face = Ui.make(
      'Frame',
      {
        Size: UDim2.fromScale(1, 1),
        BackgroundColor3: new Color3(1, 1, 1),
        BorderSizePixel: 0,
        Visible: false,
        ZIndex: 5,
      },
      this.gui,
    );
    for (let i = 0; i < 10; i++) {
      const ray = Ui.make(
        'Frame',
        {
          AnchorPoint: new Vector2(0.5, 1),
          Position: UDim2.fromScale(0.5, 0.5),
          Size: UDim2.fromScale(0.05, 0.42),
          Rotation: i * 36,
          BackgroundColor3: Color3.fromRGB(232, 206, 128),
          BorderSizePixel: 0,
          ZIndex: 5,
        },
        face,
      );
      Ui.make('UIAspectRatioConstraint', { AspectRatio: 0.12 }, ray);
    }
    const mask = makeOval(0.5, 0.5, 0.42, 0.8, Color3.fromRGB(240, 234, 222), face);
    Ui.make('UIAspectRatioConstraint', { AspectRatio: 0.85 }, mask);
    makeOval(0.32, 0.4, 0.2, 0.18, BLACK, mask); // ojo izquierdo
    makeOval(0.68, 0.42, 0.17, 0.16, BLACK, mask); // ojo derecho, un poco más chico
    makeOval(0.5, 0.76, 0.14, 0.05, Color3.fromRGB(70, 5, 5), mask); // boca
    return face;
  }

  // ---------- Cada cuadro ----------

  start() {
    // Justo después de la cámara de Roblox, para poder moverla
    RunService.BindToRenderStep('CreatureFx', Enum.RenderPriority.Camera.Value + 1, (dt) => this.update(dt));
  }

  private update(dt: number) {
    const now = os.clock();
    if (now >= this.nextScanAt) {
      this.nextScanAt = now + SCAN_SECONDS;
      this.findCreatures();
    }

    const camera = Workspace.CurrentCamera;
    if (!camera) {
      return;
    }

    const distance = this.distanceToClosestCreature(listenerPosition(camera));
    const targetPanic = math.clamp((FAR_DISTANCE - distance) / (FAR_DISTANCE - NEAR_DISTANCE), 0, 1);
    this.panic += (targetPanic - this.panic) * math.min(1, dt * 4);

    this.updateSounds(distance);
    this.updateScreen();
    this.updateCamera(camera, now, distance);
    this.sendStatic();
    this.rumbleHeartbeat(now);
    this.flashFaceOncePerNight(distance);
  }

  // Busca las criaturas (cada medio segundo) y les pinta los ojos según la luna.
  private findCreatures() {
    const eyeColor = readWorld('RedMoon') === true ? EYE_RED : EYE_WHITE;
    this.creatures = Workspace.GetChildren().filter(isCreature);
    for (const creature of this.creatures) {
      for (const descendant of creature.GetDescendants()) {
        if (descendant.Name === 'Eye' && descendant.IsA('BasePart') && descendant.Color !== BLACK) {
          descendant.Color = eyeColor;
        }
      }
    }
  }

  private distanceToClosestCreature(from: Vector3): number {
    let closest = math.huge;
    for (const creature of this.creatures) {
      if (creature.PrimaryPart && creature.Parent) {
        closest = math.min(closest, creature.PrimaryPart.Position.sub(from).Magnitude);
      }
    }
    return closest;
  }

  private updateSounds(distance: number) {
    this.growl.Volume = this.panic * 1.6;
    this.growlDistortion.Level = this.panic;
    this.heartbeat.Volume = math.min(1, this.panic * 2);
    this.heartbeat.PlaybackSpeed = 0.8 + this.panic;
    // La respiración solo se oye ya muy cerca (de 25 a 10 studs; en el modo difícil, desde BreathRange)
    const breathStart = readWorld('BreathRange') ?? BREATH_START_DISTANCE;
    this.breath.Volume = math.clamp((breathStart - distance) / 15, 0, 1) * 0.9;
  }

  private updateScreen() {
    for (const edge of this.darkEdges) {
      edge.BackgroundTransparency = 1 - this.panic * 0.9;
    }
    this.redFlash.BackgroundTransparency = 1 - this.panic * (0.08 + math.random() * 0.2);
  }

  // La vista se cierra (menos campo de visión) y respira; muy cerca, además tiembla.
  private updateCamera(camera: Camera, now: number, distance: number) {
    if (this.panic <= 0.01) {
      if (this.fieldOfViewBeforePanic !== undefined) {
        camera.FieldOfView = this.fieldOfViewBeforePanic;
        this.fieldOfViewBeforePanic = undefined;
      }
      return;
    }

    this.fieldOfViewBeforePanic ??= camera.FieldOfView;
    const breathing = math.sin(now * (4 + 6 * this.panic)) * 2 * this.panic;
    camera.FieldOfView = this.fieldOfViewBeforePanic - FOV_SQUEEZE * this.panic + breathing;

    if (distance < SHAKE_START_DISTANCE) {
      const shakeAngle = 0.012 * (1 - distance / SHAKE_START_DISTANCE);
      camera.CFrame = camera.CFrame.mul(
        CFrame.Angles((math.random() - 0.5) * shakeAngle, (math.random() - 0.5) * shakeAngle, 0),
      );
    }
  }

  // fx/Vhs.ts dibuja la estática leyendo este atributo; se manda redondeado para no mandarlo cada cuadro.
  private sendStatic() {
    const rounded = math.floor(this.panic * 50 + 0.5) / 50;
    if (rounded !== this.lastStaticSent) {
      this.lastStaticSent = rounded;
      writePlayer(Players.LocalPlayer, 'StaticCreature', rounded);
    }
  }

  // El mando late como un corazón, más rápido cuanto más cerca.
  private rumbleHeartbeat(now: number) {
    if (this.panic <= 0.18 || now < this.nextRumbleAt) {
      return;
    }
    this.nextRumbleAt = now + math.clamp(0.85 - 0.52 * this.panic, 0.28, 0.85);
    rumble(math.clamp(this.panic * 0.55, 0.12, 0.6), 0.08, this.panic > 0.5);
  }

  // Una vez por noche, la primera vez que se te acerca: la carita, un instante.
  private flashFaceOncePerNight(distance: number) {
    if (readWorld('Phase') !== 'Night' || distance >= FACE_FLASH_DISTANCE) {
      return;
    }
    const night = readWorld('DayNumber') ?? 0;
    if (this.faceShownOnNight === night) {
      return;
    }
    this.faceShownOnNight = night;
    this.face.Visible = true;
    Sfx.play('static', { volume: 0.6 });
    rumble(0.75, 0.22, true);
    task.delay(FACE_FLASH_SECONDS, () => {
      this.face.Visible = false;
    });
  }
}

export function startCreatureFx() {
  new CreatureFx().start();
}
