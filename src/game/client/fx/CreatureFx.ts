// Pánico por cercanía del hijo de Sol y la Luna: gruñido saturado, latido, respiración, viñeta,
// parpadeo rojo, cámara que se cierra y tiembla, estática (atributo StaticCreature) y la carita
// que aparece una vez por noche. Con la Luna roja, sus ojos brillan rojos.
// Cómo se mueve (cojea, corre a cuatro patas, se queda mirando) lo hace el Animator.
import { Players, RunService, SoundService, Workspace } from '@rbxts/services';
import { rumble } from 'common/client/Input';
import * as Ui from 'common/client/ui';
import * as Sfx from 'common/shared/Sfx';
import { readWorld, writePlayer } from 'game/shared/WorldState';

const FAR_DISTANCE = 70;
const NEAR_DISTANCE = 10;
const EYE_WHITE = new Color3(1, 1, 1);
const EYE_RED = Color3.fromRGB(255, 40, 50);

function isCreature(instance: Instance): instance is Model {
  return (
    instance.IsA('Model') &&
    instance.PrimaryPart !== undefined &&
    (instance.Name === 'Criatura' || instance.Name.sub(1, 4) === 'Hijo')
  );
}

function makeCircleBlob(
  x: number,
  y: number,
  w: number,
  h: number,
  color: Color3,
  parent: Instance,
): Frame {
  const frame = Ui.make(
    'Frame',
    {
      AnchorPoint: new Vector2(0.5, 0.5),
      Position: UDim2.fromScale(x, y),
      Size: UDim2.fromScale(w, h),
      BackgroundColor3: color,
      BorderSizePixel: 0,
      ZIndex: 6,
    },
    parent,
  );
  Ui.make(
    'UICorner',
    {
      CornerRadius: new UDim(0.5, 0),
    },
    frame,
  );
  return frame;
}

export function startCreatureFx() {
  const player = Players.LocalPlayer;
  const gui = Ui.screenGui('CreatureFx', true);
  gui.DisplayOrder = 40;

  const edgeSpecs: Array<
    [
      number,
      number,
      number,
      number,
      number,
    ]
  > = [
    [
      0,
      0,
      0.35,
      1,
      0,
    ],
    [
      0.65,
      0,
      0.35,
      1,
      180,
    ],
    [
      0,
      0,
      1,
      0.35,
      90,
    ],
    [
      0,
      0.65,
      1,
      0.35,
      270,
    ],
  ];
  const edges: Frame[] = [];
  for (const [px, py, sx, sy, rotation] of edgeSpecs) {
    const frame = Ui.make(
      'Frame',
      {
        Position: UDim2.fromScale(px, py),
        Size: UDim2.fromScale(sx, sy),
        BackgroundColor3: new Color3(0, 0, 0),
        BackgroundTransparency: 1,
        BorderSizePixel: 0,
        Active: false,
      },
      gui,
    );
    Ui.make(
      'UIGradient',
      {
        Rotation: rotation,
        Transparency: new NumberSequence(0, 1),
      },
      frame,
    );
    edges.push(frame);
  }

  const redFlash = Ui.make(
    'Frame',
    {
      Size: UDim2.fromScale(1, 1),
      BackgroundColor3: Color3.fromRGB(150, 0, 0),
      BackgroundTransparency: 1,
      BorderSizePixel: 0,
      Active: false,
    },
    gui,
  );

  // La carita que Sol le dio, en blanco, 0.2 s: la máscara de porcelana con sus rayos
  const face = Ui.make(
    'Frame',
    {
      Size: UDim2.fromScale(1, 1),
      BackgroundColor3: new Color3(1, 1, 1),
      BorderSizePixel: 0,
      Visible: false,
      ZIndex: 5,
    },
    gui,
  );
  for (let i = 0; i <= 9; i++) {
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
    Ui.make(
      'UIAspectRatioConstraint',
      {
        AspectRatio: 0.12,
      },
      ray,
    );
  }
  const mask = makeCircleBlob(
    0.5,
    0.5,
    0.42,
    0.8,
    Color3.fromRGB(240, 234, 222),
    face,
  );
  Ui.make(
    'UIAspectRatioConstraint',
    {
      AspectRatio: 0.85,
    },
    mask,
  );
  makeCircleBlob(0.32, 0.4, 0.2, 0.18, new Color3(0, 0, 0), mask);
  makeCircleBlob(0.68, 0.42, 0.17, 0.16, new Color3(0, 0, 0), mask);
  makeCircleBlob(0.5, 0.76, 0.14, 0.05, Color3.fromRGB(70, 5, 5), mask);

  const growl = Sfx.loop('son.growl', SoundService, {
    volume: 0,
  });
  const distortion = Ui.make(
    'DistortionSoundEffect',
    {
      Level: 0,
    },
    growl,
  );
  Ui.make(
    'EqualizerSoundEffect',
    {
      LowGain: 10,
      MidGain: 6,
      HighGain: 2,
    },
    growl,
  );
  const heart = Sfx.loop('heartbeat', SoundService, {
    volume: 0,
  });
  const breath = Sfx.loop('son.breath', SoundService, {
    volume: 0,
  });

  let creatures: Model[] = [];
  let nextScanAt = 0;
  let baseFov: number | undefined;
  let shownIntensity = 0;
  let flashedNight = -1;
  let lastStatic = 0;
  let nextBeatAt = 0;

  RunService.BindToRenderStep(
    'CreatureFx',
    Enum.RenderPriority.Camera.Value + 1,
    (dt) => {
      const now = os.clock();
      if (now >= nextScanAt) {
        nextScanAt = now + 0.5;
        creatures = [];
        const eyeColor = readWorld('RedMoon') === true ? EYE_RED : EYE_WHITE;
        const black = new Color3(0, 0, 0);
        for (const child of Workspace.GetChildren()) {
          if (isCreature(child)) {
            creatures.push(child);
            for (const descendant of child.GetDescendants()) {
              if (
                descendant.Name === 'Eye' &&
                descendant.IsA('BasePart') &&
                descendant.Color !== black
              ) {
                descendant.Color = eyeColor;
              }
            }
          }
        }
      }

      const cam = Workspace.CurrentCamera;
      if (!cam) {
        return;
      }

      let listenerPos = cam.CFrame.Position;
      const root = player.Character?.FindFirstChild('HumanoidRootPart') as
        | BasePart
        | undefined;
      if (root) {
        listenerPos = root.Position;
      }

      let closestDistance = math.huge;
      for (const creature of creatures) {
        const primary = creature.PrimaryPart;
        if (primary && creature.Parent) {
          closestDistance = math.min(
            closestDistance,
            primary.Position.sub(listenerPos).Magnitude,
          );
        }
      }

      const targetIntensity = math.clamp(
        (FAR_DISTANCE - closestDistance) / (FAR_DISTANCE - NEAR_DISTANCE),
        0,
        1,
      );
      shownIntensity +=
        (targetIntensity - shownIntensity) * math.min(1, dt * 4);
      const intensity = shownIntensity;

      growl.Volume = intensity * 1.6;
      distortion.Level = intensity;
      heart.Volume = math.min(1, intensity * 2);
      heart.PlaybackSpeed = 0.8 + intensity;
      breath.Volume = math.clamp((25 - closestDistance) / 15, 0, 1) * 0.9;

      for (const frame of edges) {
        frame.BackgroundTransparency = 1 - intensity * 0.9;
      }
      redFlash.BackgroundTransparency =
        1 - intensity * (0.08 + math.random() * 0.2);

      if (intensity > 0.01) {
        baseFov = baseFov ?? cam.FieldOfView;
        cam.FieldOfView =
          baseFov -
          14 * intensity +
          math.sin(now * (4 + 6 * intensity)) * 2 * intensity;
        if (closestDistance < 20) {
          const shakeAngle = 0.012 * (1 - closestDistance / 20);
          cam.CFrame = cam.CFrame.mul(
            CFrame.Angles(
              (math.random() - 0.5) * shakeAngle,
              (math.random() - 0.5) * shakeAngle,
              0,
            ),
          );
        }
      } else if (baseFov !== undefined) {
        cam.FieldOfView = baseFov;
        baseFov = undefined;
      }

      const quantizedStatic = math.floor(intensity * 50 + 0.5) / 50;
      if (quantizedStatic !== lastStatic) {
        lastStatic = quantizedStatic;
        writePlayer(player, 'StaticCreature', quantizedStatic);
      }

      if (intensity > 0.18 && now >= nextBeatAt) {
        nextBeatAt = now + math.clamp(0.85 - 0.52 * intensity, 0.28, 0.85);
        rumble(math.clamp(intensity * 0.55, 0.12, 0.6), 0.08, intensity > 0.5);
      }

      const nightId =
        readWorld('Phase') === 'Night' ? (readWorld('DayNumber') ?? 0) : -1;
      if (closestDistance < 45 && nightId !== -1 && flashedNight !== nightId) {
        flashedNight = nightId;
        face.Visible = true;
        Sfx.play('static', {
          volume: 0.6,
        });
        rumble(0.75, 0.22, true);
        task.delay(0.2, () => {
          face.Visible = false;
        });
      }
    },
  );
}
