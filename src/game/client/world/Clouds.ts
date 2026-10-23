// Nubes low-poly con ojos en el cielo (Config.CLOUDS): flotan con un bamboleo suave,
// miran hacia la cámara, parpadean y se quedan quietas cuando el jugador deja de moverse.
import { Players, RunService, Workspace } from '@rbxts/services';
import * as LowPoly from 'common/shared/LowPoly';
import { Colors } from 'common/shared/Theme';
import * as Config from 'game/shared/Config';

const CLOUD_WHITE = Color3.fromRGB(252, 248, 244);
const CLOUD_SHADE = Color3.fromRGB(232, 220, 236);
const EYE_WHITE = Color3.fromRGB(255, 250, 246);
const EYE_RING = Color3.fromRGB(48, 34, 56);
const EYE_PUPIL = Color3.fromRGB(24, 16, 32);

interface CloudEye {
  localCf: CFrame;
  radius: number;
  irisColor: Color3;
  iris: Part;
  pupil: Part;
  glint: Part;
  topLid: Part;
  bottomLid: Part;
  look: Vector2;
  targetLook: Vector2;
  nextSaccadeAt: number;
  blinkStartedAt: number;
  nextBlinkAt: number;
}

interface CloudInstance {
  model: Model;
  baseCf: CFrame;
  scale: number;
  bobTime: number;
  eyes: CloudEye[];
}

const IRIS_PALETTE = [
  Color3.fromRGB(92, 118, 84),
  Color3.fromRGB(116, 88, 132),
  Color3.fromRGB(138, 96, 82),
  Color3.fromRGB(78, 112, 138),
];

function buildCloudEye(
  model: Model,
  localCf: CFrame,
  radius: number,
  lidColor: Color3,
  irisColor: Color3,
  rng: Random,
): CloudEye {
  const partProps: LowPoly.PartProps = {
    Material: Enum.Material.SmoothPlastic,
    CastShadow: false,
    Parent: model,
  };

  // Borde oscuro y globo ocular facetado
  LowPoly.prism(LowPoly.regularPolygon(8, radius * 1.08), 0.8, localCf, {
    ...partProps,
    Color: EYE_RING,
  });
  LowPoly.blob(
    localCf.mul(new CFrame(0, 0, -0.3)),
    new Vector3(radius * 1.85, radius * 1.35, radius * 0.9),
    {
      ...partProps,
      Color: EYE_WHITE,
    },
    {
      detail: 'octa',
      jitter: 0.04,
      seed: rng.NextInteger(1, 999),
    },
  );

  const iris = LowPoly.part(
    {
      ...partProps,
      Color: irisColor,
    },
    {
      Size: new Vector3(radius * 0.78, radius * 0.78, 0.5),
      CFrame: localCf.mul(new CFrame(0, 0, -0.8)),
    },
  );
  const pupil = LowPoly.part(
    {
      ...partProps,
      Color: EYE_PUPIL,
    },
    {
      Size: new Vector3(radius * 0.42, radius * 0.42, 0.55),
      CFrame: localCf.mul(new CFrame(0, 0, -0.95)),
    },
  );
  const glint = LowPoly.part(
    {
      ...partProps,
      Color: new Color3(1, 1, 1),
      Material: Enum.Material.Neon,
    },
    {
      Size: new Vector3(radius * 0.18, radius * 0.18, 0.6),
      CFrame: localCf.mul(new CFrame(-radius * 0.14, radius * 0.14, -1.05)),
    },
  );

  const topLid = LowPoly.part(
    {
      ...partProps,
      Color: lidColor,
    },
    {
      Size: new Vector3(radius * 2.0, radius * 0.2, 1.1),
      CFrame: localCf.mul(new CFrame(0, radius * 0.62, -0.75)),
    },
  );
  const bottomLid = LowPoly.part(
    {
      ...partProps,
      Color: lidColor,
    },
    {
      Size: new Vector3(radius * 2.0, radius * 0.2, 1.1),
      CFrame: localCf.mul(new CFrame(0, -radius * 0.62, -0.75)),
    },
  );

  const now = os.clock();
  return {
    localCf,
    radius,
    irisColor,
    iris,
    pupil,
    glint,
    topLid,
    bottomLid,
    look: Vector2.zero,
    targetLook: Vector2.zero,
    nextSaccadeAt: now + rng.NextNumber(0.3, 1.8),
    blinkStartedAt: -1,
    nextBlinkAt: now + rng.NextNumber(1.5, 4.5),
  };
}

function buildCloud(
  definition: Config.CloudDefinition,
  folder: Instance,
): CloudInstance {
  const scale = definition.Escala;
  const rng = new Random(definition.Semilla);
  const baseCf = new CFrame(definition.Posicion).mul(
    CFrame.Angles(0, math.rad(definition.Giro), 0),
  );

  const model = new Instance('Model');
  model.Name = `Cloud_${definition.Semilla}`;
  model.WorldPivot = CFrame.identity;

  // Silueta base con LowPoly.cloudPoints y bultos facetados encima
  const silhouette = LowPoly.cloudPoints(46 * scale, 18 * scale);
  LowPoly.prism(silhouette, 14 * scale, CFrame.Angles(math.rad(90), 0, 0), {
    Color: CLOUD_SHADE,
    Material: Enum.Material.SmoothPlastic,
    CastShadow: true,
    Parent: model,
  });

  const puffLayout: Array<
    [
      number,
      number,
      number,
      number,
      number,
      number,
    ]
  > = [
    [
      0,
      3.5,
      0,
      28,
      16,
      22,
    ],
    [
      -12,
      1.5,
      2,
      20,
      13,
      18,
    ],
    [
      12,
      2.0,
      -1,
      21,
      14,
      18,
    ],
    [
      -5,
      2.5,
      -6,
      18,
      12,
      16,
    ],
    [
      6,
      1.8,
      6,
      18,
      12,
      16,
    ],
  ];
  for (let i = 0; i < puffLayout.size(); i++) {
    const [ox, oy, oz, sx, sy, sz] = puffLayout[i];
    const jitterX = (ox + rng.NextNumber(-2, 2)) * scale;
    const jitterY = (oy + rng.NextNumber(-1, 1.5)) * scale;
    const jitterZ = (oz + rng.NextNumber(-2, 2)) * scale;
    const tint = CLOUD_WHITE.Lerp(Colors.pink, rng.NextNumber(0, 0.12));
    LowPoly.blob(
      new CFrame(jitterX, jitterY, jitterZ),
      new Vector3(sx * scale, sy * scale, sz * scale),
      {
        Color: tint,
        Material: Enum.Material.SmoothPlastic,
        CastShadow: true,
        Parent: model,
      },
      {
        detail: 'ico',
        jitter: 0.14,
        seed: definition.Semilla + i * 17,
      },
    );
  }

  // Ojos repartidos en la panza y el frente de la nube para mirar hacia abajo y al campo
  const eyePlacements: Array<
    [
      Vector3,
      number,
    ]
  > = [
    [
      new Vector3(-7 * scale, -2.5 * scale, -9 * scale),
      3.4 * scale,
    ],
    [
      new Vector3(6.5 * scale, -2.0 * scale, -8.5 * scale),
      3.1 * scale,
    ],
    [
      new Vector3(0, -4.2 * scale, -3.5 * scale),
      3.8 * scale,
    ],
    [
      new Vector3(-11 * scale, -1.5 * scale, 3 * scale),
      2.7 * scale,
    ],
  ];

  const eyes: CloudEye[] = [];
  for (let i = 0; i < eyePlacements.size(); i++) {
    const [pos, radius] = eyePlacements[i];
    const outward = new Vector3(pos.X * 0.25, -1, pos.Z * 0.25 - 0.6).Unit;
    const localCf = CFrame.lookAt(pos, pos.add(outward));
    const irisColor =
      IRIS_PALETTE[(definition.Semilla + i) % IRIS_PALETTE.size()];
    eyes.push(
      buildCloudEye(model, localCf, radius, CLOUD_SHADE, irisColor, rng),
    );
  }

  model.PivotTo(baseCf);
  model.Parent = folder;

  return {
    model,
    baseCf,
    scale,
    bobTime: rng.NextNumber(0, 20),
    eyes,
  };
}

function stepCloudEye(
  eye: CloudEye,
  cloudCf: CFrame,
  targetPos: Vector3,
  far: boolean,
  still: boolean,
  now: number,
  dt: number,
) {
  if (now > eye.nextSaccadeAt) {
    eye.nextSaccadeAt = now + 0.4 + math.random() * 1.6;
    let spread = 0.25;
    if (far) {
      spread = 0.5;
    } else if (still) {
      spread = 0.05;
    }
    eye.targetLook = new Vector2(
      (math.random() * 2 - 1) * spread,
      (math.random() * 2 - 1) * spread,
    );
  }

  const worldSocketCf = cloudCf.mul(eye.localCf);
  let desiredLook = eye.targetLook;
  if (!far) {
    const localTarget = worldSocketCf.PointToObjectSpace(targetPos);
    if (localTarget.Magnitude > 0.01) {
      const unit = localTarget.Unit;
      const trackX = math.clamp(-unit.X * 0.8, -0.55, 0.55);
      const trackY = math.clamp(unit.Y * 0.8, -0.45, 0.45);
      desiredLook = new Vector2(
        math.clamp(trackX + (still ? 0 : eye.targetLook.X), -0.6, 0.6),
        math.clamp(trackY + (still ? 0 : eye.targetLook.Y), -0.5, 0.5),
      );
    }
  }
  eye.look = eye.look.Lerp(desiredLook, math.min(1, dt * (still ? 20 : 12)));

  if (now > eye.nextBlinkAt) {
    eye.blinkStartedAt = now;
    eye.nextBlinkAt = now + 2.2 + math.random() * 3.8;
  }
  const blinkProgress = (now - eye.blinkStartedAt) / 0.2;
  const openness =
    blinkProgress >= 0 && blinkProgress < 1
      ? math.abs(math.cos(blinkProgress * math.pi))
      : 1;
  const clampedOpen = math.clamp(openness, 0.06, 1);

  const dx = eye.look.X * eye.radius * 0.45;
  const dy = eye.look.Y * eye.radius * 0.35;
  eye.iris.CFrame = worldSocketCf.mul(new CFrame(dx, dy, -0.8));
  eye.pupil.CFrame = worldSocketCf.mul(new CFrame(dx * 1.12, dy * 1.12, -0.95));
  eye.glint.CFrame = worldSocketCf.mul(
    new CFrame(
      dx * 0.8 - eye.radius * 0.14,
      dy * 0.8 + eye.radius * 0.14,
      -1.05,
    ),
  );

  const closedFraction = 1 - clampedOpen;
  const lidHeight = math.max(
    eye.radius * 0.18,
    eye.radius * 0.72 * closedFraction,
  );
  const lidOffsetY = eye.radius * 0.68 - lidHeight * 0.5;
  eye.topLid.Size = new Vector3(eye.radius * 2.0, lidHeight, 1.1);
  eye.bottomLid.Size = new Vector3(eye.radius * 2.0, lidHeight, 1.1);
  eye.topLid.CFrame = worldSocketCf.mul(new CFrame(0, lidOffsetY, -0.75));
  eye.bottomLid.CFrame = worldSocketCf.mul(new CFrame(0, -lidOffsetY, -0.75));
}

export function startClouds() {
  const folder = new Instance('Folder');
  folder.Name = 'Clouds';
  folder.Parent = Workspace;

  const clouds: CloudInstance[] = [];
  for (let i = 0; i < Config.CLOUDS.size(); i++) {
    const def = Config.CLOUDS[i];
    clouds.push(
      buildCloud(
        {
          Posicion: def.Posicion,
          Giro: def.Giro ?? 0,
          Escala: def.Escala ?? 1,
          Semilla: def.Semilla ?? Config.CLOUD_SEED + i * 1013,
        },
        folder,
      ),
    );
  }

  const player = Players.LocalPlayer;
  const maxLookRange = Config.WORLD_RADIUS + Config.MAP_SIZE;
  let lastMoveAt = os.clock();
  let lastCameraLook = Vector3.zero;

  RunService.RenderStepped.Connect((dt) => {
    const stepDt = math.min(dt, 0.05);
    const now = os.clock();
    const camera = Workspace.CurrentCamera;
    if (!camera) {
      return;
    }

    const character = player.Character;
    const root = character?.FindFirstChild('HumanoidRootPart') as
      | BasePart
      | undefined;
    const cameraLook = camera.CFrame.LookVector;
    if (
      (root && root.AssemblyLinearVelocity.Magnitude > 0.8) ||
      cameraLook.sub(lastCameraLook).Magnitude > 0.002
    ) {
      lastMoveAt = now;
    }
    lastCameraLook = cameraLook;
    const still = now - lastMoveAt > 1.4;
    const targetPos = camera.CFrame.Position;

    for (const cloud of clouds) {
      const toCloud = cloud.baseCf.Position.sub(targetPos);
      const distance = toCloud.Magnitude;
      if (distance > 220 && cameraLook.Dot(toCloud.div(distance)) < -0.35) {
        continue;
      }
      if (!still) {
        cloud.bobTime += stepDt;
      }
      const cloudCf = cloud.baseCf
        .mul(
          new CFrame(0, math.sin(cloud.bobTime * 0.45) * 0.6 * cloud.scale, 0),
        )
        .mul(CFrame.Angles(0, math.sin(cloud.bobTime * 0.13) * 0.06, 0));
      cloud.model.PivotTo(cloudCf);

      const far = distance > maxLookRange;
      for (const eye of cloud.eyes) {
        stepCloudEye(eye, cloudCf, targetPos, far, still, now, stepDt);
      }
    }
  });
}
