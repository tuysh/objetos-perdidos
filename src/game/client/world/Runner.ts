// Criatura deformada que cruza corriendo de día (solo cliente).
// El modelo está en game/shared/appearances/Runner.ts; aquí la carrera, el sonido y el temblor.
import { Players, RunService, Workspace } from '@rbxts/services';
import { rumble } from 'common/client/Input';
import { CollectionRemotes } from 'common/shared/CollectionRemotes';
import * as Sfx from 'common/shared/Sfx';
import * as RunnerLook from 'game/shared/appearances/Runner';
import * as Config from 'game/shared/Config';
import * as Ground from 'game/shared/Ground';
import { readWorld } from 'game/shared/WorldState';

interface LimbDefinition {
  ox: number;
  oy: number;
  length: number;
  basePitch: number;
}

const LIMB_DEFINITIONS: LimbDefinition[] = [
  {
    ox: 0.8,
    oy: 2,
    length: 7,
    basePitch: 0.5,
  },
  {
    ox: -0.8,
    oy: 2.4,
    length: 6.5,
    basePitch: -0.5,
  },
  {
    ox: 0.4,
    oy: -2.4,
    length: 6,
    basePitch: 0.2,
  },
  {
    ox: -0.4,
    oy: -2.4,
    length: 7,
    basePitch: -0.2,
  },
  {
    ox: 0,
    oy: 1,
    length: 5,
    basePitch: 2.6,
  },
];

function groundYAt(pos: Vector3, fallback: number): number {
  const hit = Workspace.Raycast(
    new Vector3(pos.X, 500, pos.Z),
    new Vector3(0, -1000, 0),
    Ground.raycastParams(),
  );
  return hit ? hit.Position.Y : fallback;
}

export function startRunner() {
  const player = Players.LocalPlayer;
  let shakeUntil = 0;
  let achievementReported = false;

  const runAcross = () => {
    const character = player.Character;
    const hrp = character?.FindFirstChild('HumanoidRootPart') as
      | BasePart
      | undefined;
    if (!hrp) {
      return;
    }

    const origin = hrp.Position;
    if (
      math.max(math.abs(origin.X), math.abs(origin.Z)) >
      Config.MAP_SIZE / 2 + 50
    ) {
      return;
    }

    const angle = math.random() * math.pi * 2;
    const dir = new Vector3(math.cos(angle), 0, math.sin(angle));
    const sideSign = math.random() < 0.5 ? 1 : -1;
    const side = new Vector3(-dir.Z, 0, dir.X).mul(
      sideSign * (12 + math.random() * 8),
    );
    const startDist = 35 + math.random() * 8;
    const from = origin.add(side).sub(dir.mul(startDist));
    const totalDistance = startDist + 120;
    const duration = 3.5;

    const lengths = LIMB_DEFINITIONS.map((def) => {
      return def.length;
    });
    const look = RunnerLook.build(lengths);
    const { model, eyes, limbs } = look;
    model.Parent = Workspace;

    const sound = Sfx.make('runner.screech', undefined, {
      volume: 1.2,
      looped: true,
      minDistance: 10,
      maxDistance: 150,
    });
    // Satura al pasar cerca: más volumen, distorsión y graves
    const distortion = new Instance('DistortionSoundEffect');
    distortion.Level = 0.4;
    distortion.Parent = sound;

    const equalizer = new Instance('EqualizerSoundEffect');
    equalizer.LowGain = 0;
    equalizer.MidGain = 0;
    equalizer.HighGain = 0;
    equalizer.Parent = sound;

    let proximity = 0;
    sound.Parent = look.sound;
    sound.Play();

    let elapsed = 0;
    let shook = false;
    let currentY = groundYAt(from, origin.Y - 3);

    let connection: RBXScriptConnection | undefined;
    connection = RunService.RenderStepped.Connect((dt) => {
      elapsed += dt;
      const fraction = elapsed / duration;
      if (fraction >= 1) {
        connection?.Disconnect();
        sound.Stop();
        model.Destroy();
        return;
      }

      const pos = from.add(dir.mul(totalDistance * fraction));
      const myRoot = player.Character?.FindFirstChild('HumanoidRootPart') as
        | BasePart
        | undefined;
      const distance = myRoot ? myRoot.Position.sub(pos).Magnitude : 999;

      proximity +=
        (math.clamp(1 - distance / 30, 0, 1) - proximity) * math.min(1, dt * 8);
      sound.Volume = 1.2 + proximity * 3;
      distortion.Level = 0.4 + proximity * 0.5;
      equalizer.LowGain = proximity * 10;
      equalizer.HighGain = -proximity * 8;

      if (!achievementReported && distance < 25) {
        achievementReported = true;
        CollectionRemotes.ClientAchievement.fireServer('corredor');
      }

      currentY = groundYAt(pos, currentY);
      const center = new Vector3(pos.X, currentY + 5.5, pos.Z);
      const cf = CFrame.lookAt(center, center.add(dir)).mul(
        CFrame.Angles(-0.4, 0, 0),
      );
      look.torso.PivotTo(cf);

      const headCf = cf
        .mul(new CFrame(0, 4, -0.3))
        .mul(
          CFrame.Angles(
            math.random() * 0.4 - 0.2,
            0,
            math.random() * 0.6 - 0.3,
          ),
        );
      look.head.PivotTo(headCf);

      eyes[0].CFrame = headCf
        .mul(new CFrame(-0.2, 0.5, -0.38))
        .mul(CFrame.Angles(0, 0, math.rad(45)));
      eyes[1].CFrame = headCf
        .mul(new CFrame(0.25, 0.1, -0.38))
        .mul(CFrame.Angles(0, 0, math.rad(45)));

      for (let i = 0; i < LIMB_DEFINITIONS.size(); i++) {
        const limbDef = LIMB_DEFINITIONS[i];
        const swing = limbDef.basePitch + (math.random() - 0.5) * 1.6;
        const limbCf = cf
          .mul(new CFrame(limbDef.ox, limbDef.oy, 0))
          .mul(CFrame.Angles(swing, 0, (math.random() - 0.5) * 1.2))
          .mul(new CFrame(0, -limbDef.length / 2, 0));
        limbs[i].PivotTo(limbCf);
      }

      if (!shook && fraction >= startDist / totalDistance) {
        shook = true;
        shakeUntil = os.clock() + 0.3;
        rumble(0.7, 0.28, true);
      }
    });

    task.wait(duration + 0.2);
  };

  RunService.BindToRenderStep(
    'RunnerShake',
    Enum.RenderPriority.Camera.Value + 1,
    () => {
      if (os.clock() < shakeUntil) {
        const cam = Workspace.CurrentCamera;
        if (cam) {
          cam.CFrame = cam.CFrame.mul(
            new CFrame(
              (math.random() - 0.5) * 0.5,
              (math.random() - 0.5) * 0.5,
              0,
            ),
          ).mul(CFrame.Angles(0, 0, (math.random() - 0.5) * 0.04));
        }
      }
    },
  );

  task.spawn(() => {
    for (;;) {
      task.wait(Config.RUNNER_INTERVAL);
      if (
        readWorld('Phase') === 'Day' &&
        math.random() < Config.RUNNER_CHANCE
      ) {
        runAcross();
      }
    }
  });
}
