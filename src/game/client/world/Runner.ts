// Criatura deformada que cruza corriendo de día (solo cliente): pasa de largo a tu lado, chillando,
// con las patas sacudiéndose; cuando pasa por delante, la cámara tiembla.
// El modelo está en game/shared/appearances/Runner.ts; aquí la carrera, el sonido y el temblor.
import { Players, RunService, Workspace } from '@rbxts/services';
import { rumble } from 'common/client/Input';
import { CollectionRemotes } from 'common/shared/CollectionRemotes';
import * as Sfx from 'common/shared/Sfx';
import * as RunnerLook from 'game/shared/appearances/Runner';
import * as Config from 'game/shared/Config';
import * as Ground from 'game/shared/Ground';
import { readWorld } from 'game/shared/WorldState';

// Dónde sale cada pata del torso, cuánto mide y hacia dónde apunta en reposo.
interface Limb {
  offsetX: number;
  offsetY: number;
  length: number;
  restPitch: number;
}

const LIMBS: Limb[] = [
  { offsetX: 0.8, offsetY: 2, length: 7, restPitch: 0.5 },
  { offsetX: -0.8, offsetY: 2.4, length: 6.5, restPitch: -0.5 },
  { offsetX: 0.4, offsetY: -2.4, length: 6, restPitch: 0.2 },
  { offsetX: -0.4, offsetY: -2.4, length: 7, restPitch: -0.2 },
  { offsetX: 0, offsetY: 1, length: 5, restPitch: 2.6 },
];
const RUN_SECONDS = 3.5;
const DISTANCE_PAST_YOU = 120;
const ACHIEVEMENT_DISTANCE = 25;
const SHAKE_SECONDS = 0.3;

function rootPart(): BasePart | undefined {
  const root = Players.LocalPlayer.Character?.FindFirstChild('HumanoidRootPart');
  return root?.IsA('BasePart') ? root : undefined;
}

function groundHeightAt(position: Vector3, fallback: number): number {
  const hit = Workspace.Raycast(
    new Vector3(position.X, 500, position.Z),
    new Vector3(0, -1000, 0),
    Ground.raycastParams(),
  );
  return hit ? hit.Position.Y : fallback;
}

function isInField(position: Vector3): boolean {
  return math.max(math.abs(position.X), math.abs(position.Z)) <= Config.MAP_SIZE / 2 + 50;
}

// Una carrera: de un lado de ti al otro, en línea recta, en RUN_SECONDS.
class RunnerCrossing {
  private readonly look: RunnerLook.RunnerParts;
  private readonly screech: Sound;
  private readonly distortion: DistortionSoundEffect;
  private readonly equalizer: EqualizerSoundEffect;
  private readonly start: Vector3;
  private readonly direction: Vector3;
  private readonly startDistance: number;
  private readonly totalDistance: number;

  private elapsed = 0;
  // 0 = lejos de ti, 1 = pasando a tu lado (se suaviza)
  private nearness = 0;
  private groundHeight: number;
  private hasShaken = false;

  constructor(
    origin: Vector3,
    private readonly onPassInFront: () => void,
    private readonly onCloseToYou: () => void,
  ) {
    // Una dirección al azar, a 12-20 studs de un costado, empezando 35-43 studs detrás
    const angle = math.random() * math.pi * 2;
    this.direction = new Vector3(math.cos(angle), 0, math.sin(angle));
    const sideSign = math.random() < 0.5 ? 1 : -1;
    const sideOffset = new Vector3(-this.direction.Z, 0, this.direction.X).mul(
      sideSign * (12 + math.random() * 8),
    );
    this.startDistance = 35 + math.random() * 8;
    this.start = origin.add(sideOffset).sub(this.direction.mul(this.startDistance));
    this.totalDistance = this.startDistance + DISTANCE_PAST_YOU;

    this.look = RunnerLook.build(LIMBS.map((limb) => limb.length));
    this.look.model.Parent = Workspace;

    this.screech = Sfx.make('runner.screech', undefined, {
      volume: 1.2,
      looped: true,
      minDistance: 10,
      maxDistance: 150,
    });
    // Al pasar cerca satura: más volumen, distorsión y graves
    this.distortion = new Instance('DistortionSoundEffect');
    this.distortion.Level = 0.4;
    this.distortion.Parent = this.screech;
    this.equalizer = new Instance('EqualizerSoundEffect');
    this.equalizer.LowGain = 0;
    this.equalizer.MidGain = 0;
    this.equalizer.HighGain = 0;
    this.equalizer.Parent = this.screech;
    this.screech.Parent = this.look.sound;
    this.screech.Play();

    this.groundHeight = groundHeightAt(this.start, origin.Y - 3);
  }

  // Corre hasta terminar (bloquea el hilo mientras dura).
  run() {
    const connection = RunService.RenderStepped.Connect((dt) => {
      this.elapsed += dt;
      if (this.elapsed < RUN_SECONDS) {
        this.step(dt);
      }
    });
    task.wait(RUN_SECONDS);
    connection.Disconnect();
    this.screech.Stop();
    this.look.model.Destroy();
    task.wait(0.2);
  }

  private step(dt: number) {
    const progress = this.elapsed / RUN_SECONDS;
    const position = this.start.add(this.direction.mul(this.totalDistance * progress));
    const root = rootPart();
    const distanceToYou = root ? root.Position.sub(position).Magnitude : math.huge;

    this.updateSound(dt, distanceToYou);
    if (distanceToYou < ACHIEVEMENT_DISTANCE) {
      this.onCloseToYou();
    }
    this.pose(position);

    // Justo cuando pasa por delante de ti
    if (!this.hasShaken && progress >= this.startDistance / this.totalDistance) {
      this.hasShaken = true;
      this.onPassInFront();
    }
  }

  private updateSound(dt: number, distanceToYou: number) {
    const targetNearness = math.clamp(1 - distanceToYou / 30, 0, 1);
    this.nearness += (targetNearness - this.nearness) * math.min(1, dt * 8);
    this.screech.Volume = 1.2 + this.nearness * 3;
    this.distortion.Level = 0.4 + this.nearness * 0.5;
    this.equalizer.LowGain = this.nearness * 10;
    this.equalizer.HighGain = -this.nearness * 8;
  }

  // El torso va inclinado hacia delante; la cabeza, los ojos y las patas se sacuden al azar.
  private pose(position: Vector3) {
    this.groundHeight = groundHeightAt(position, this.groundHeight);
    const center = new Vector3(position.X, this.groundHeight + 5.5, position.Z);
    const torso = CFrame.lookAt(center, center.add(this.direction)).mul(CFrame.Angles(-0.4, 0, 0));
    this.look.torso.PivotTo(torso);

    const head = torso
      .mul(new CFrame(0, 4, -0.3))
      .mul(CFrame.Angles(math.random() * 0.4 - 0.2, 0, math.random() * 0.6 - 0.3));
    this.look.head.PivotTo(head);
    this.look.eyes[0].CFrame = head.mul(new CFrame(-0.2, 0.5, -0.38)).mul(CFrame.Angles(0, 0, math.rad(45)));
    this.look.eyes[1].CFrame = head.mul(new CFrame(0.25, 0.1, -0.38)).mul(CFrame.Angles(0, 0, math.rad(45)));

    LIMBS.forEach((limb, index) => {
      const swing = limb.restPitch + (math.random() - 0.5) * 1.6;
      const limbCFrame = torso
        .mul(new CFrame(limb.offsetX, limb.offsetY, 0))
        .mul(CFrame.Angles(swing, 0, (math.random() - 0.5) * 1.2))
        .mul(new CFrame(0, -limb.length / 2, 0));
      this.look.limbs[index].PivotTo(limbCFrame);
    });
  }
}

class Runner {
  private shakeUntil = 0;
  private hasReportedAchievement = false;

  start() {
    RunService.BindToRenderStep('RunnerShake', Enum.RenderPriority.Camera.Value + 1, () =>
      this.shakeCamera(),
    );
    task.spawn(() => {
      for (;;) {
        task.wait(Config.RUNNER_INTERVAL);
        if (readWorld('Phase') === 'Day' && math.random() < Config.RUNNER_CHANCE) {
          this.crossNearPlayer();
        }
      }
    });
  }

  // Solo si estás en el campo (no en la alcantarilla ni en la habitación).
  private crossNearPlayer() {
    const root = rootPart();
    if (!root || !isInField(root.Position)) {
      return;
    }
    const shake = () => {
      this.shakeUntil = os.clock() + SHAKE_SECONDS;
      rumble(0.7, 0.28, true);
    };
    // El logro "corredor" se pide una sola vez por partida
    const reportAchievement = () => {
      if (!this.hasReportedAchievement) {
        this.hasReportedAchievement = true;
        CollectionRemotes.ClientAchievement.fireServer('corredor');
      }
    };
    new RunnerCrossing(root.Position, shake, reportAchievement).run();
  }

  private shakeCamera() {
    const camera = Workspace.CurrentCamera;
    if (os.clock() >= this.shakeUntil || !camera) {
      return;
    }
    const jolt = new CFrame((math.random() - 0.5) * 0.5, (math.random() - 0.5) * 0.5, 0);
    camera.CFrame = camera.CFrame.mul(jolt).mul(CFrame.Angles(0, 0, (math.random() - 0.5) * 0.04));
  }
}

export function startRunner() {
  new Runner().start();
}
