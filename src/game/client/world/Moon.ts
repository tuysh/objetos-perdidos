// La Luna con ojos: aparece de noche desde el día MOON_FROM_DAY, mira hacia la cámara,
// parpadea, sincroniza FaseLuna con RedMoon y castiga al jugador que la mira fijamente
// disparando Remotes.MoonStare (rompe a Eco).
import {
  RunService,
  SoundService,
  TweenService,
  Workspace,
} from '@rbxts/services';
import * as Ui from 'common/client/ui';
import * as LowPoly from 'common/shared/LowPoly';
import * as Sfx from 'common/shared/Sfx';
import { Colors, Fonts } from 'common/shared/Theme';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { SystemLines } from 'game/shared/story/SystemLines';
import {
  type MoonPhase,
  onWorldChanged,
  readWorld,
  writeWorld,
} from 'game/shared/WorldState';

const EYE_SOCKET_COLOR = Color3.fromRGB(24, 16, 34);
const EYE_WHITE_COLOR = Color3.fromRGB(246, 240, 236);
const PUPIL_COLOR = Color3.fromRGB(12, 8, 18);
const TEAR_COLOR = Color3.fromRGB(36, 22, 48);

const PHASE_BODY_COLORS: Record<MoonPhase, Color3> = {
  llena: Colors.moon,
  roja: Color3.fromRGB(200, 32, 44),
  creciente: Color3.fromRGB(190, 200, 235),
  nueva: Color3.fromRGB(34, 28, 52),
};

const PHASE_IRIS_COLORS: Record<MoonPhase, Color3> = {
  llena: Color3.fromRGB(78, 66, 112),
  roja: Color3.fromRGB(255, 65, 75),
  creciente: Color3.fromRGB(90, 110, 150),
  nueva: Color3.fromRGB(48, 40, 68),
};

interface MoonEyeRig {
  center: Vector3;
  width: number;
  height: number;
  iris: Part;
  pupil: Part;
  glint: Part;
  topLid: Part;
  bottomLid: Part;
}

interface LowPolyMoon {
  model: Model;
  bodyParts: Array<{
    part: BasePart;
    shade: number;
  }>;
  lidParts: BasePart[];
  irisParts: BasePart[];
  tearParts: BasePart[];
  eyes: MoonEyeRig[];
}

// Fuera del mapa (alcantarilla o habitación) no hay cielo jugable.
function isInPlayableSky(camPos: Vector3): boolean {
  return (
    math.max(math.abs(camPos.X), math.abs(camPos.Z)) <= Config.MAP_SIZE / 2 + 50
  );
}

function isMoonActive(camPos: Vector3): boolean {
  return (
    readWorld('Phase') === 'Night' &&
    (readWorld('DayNumber') ?? 0) >= Config.MOON_FROM_DAY &&
    isInPlayableSky(camPos)
  );
}

function shadeColor(base: Color3, shade: number): Color3 {
  return new Color3(
    math.clamp(base.R * shade, 0, 1),
    math.clamp(base.G * shade, 0, 1),
    math.clamp(base.B * shade, 0, 1),
  );
}

// Construye un ojo low-poly en la cara frontal (-Z local) de la Luna.
function buildMoonEye(
  parent: Instance,
  center: Vector3,
  width: number,
  height: number,
  lidParts: BasePart[],
  irisParts: BasePart[],
  tearParts: BasePart[],
): MoonEyeRig {
  const baseProps: LowPoly.PartProps = {
    Material: Enum.Material.Neon,
    CastShadow: false,
    Parent: parent,
  };

  // Cuenca oscura y esclerótica facetada
  const socketCf = new CFrame(center).mul(CFrame.Angles(0, math.pi, 0));
  LowPoly.prism(LowPoly.regularPolygon(8, width * 0.56), 1.6, socketCf, {
    ...baseProps,
    Color: EYE_SOCKET_COLOR,
    Material: Enum.Material.SmoothPlastic,
  });
  LowPoly.prism(
    LowPoly.regularPolygon(8, width * 0.46),
    1.8,
    socketCf.mul(new CFrame(0, 0, 0.6)),
    {
      ...baseProps,
      Color: EYE_WHITE_COLOR,
    },
  );

  const iris = LowPoly.part(
    {
      ...baseProps,
      Color: PHASE_IRIS_COLORS.llena,
    },
    {
      Size: new Vector3(height * 0.56, height * 0.56, 1.2),
      CFrame: new CFrame(center.add(new Vector3(0, 0, -1.6))),
    },
  );
  irisParts.push(iris);

  const pupil = LowPoly.part(
    {
      ...baseProps,
      Color: PUPIL_COLOR,
      Material: Enum.Material.SmoothPlastic,
    },
    {
      Size: new Vector3(height * 0.28, height * 0.28, 1.2),
      CFrame: new CFrame(center.add(new Vector3(0, 0, -2.0))),
    },
  );

  const glint = LowPoly.part(
    {
      ...baseProps,
      Color: new Color3(1, 1, 1),
    },
    {
      Size: new Vector3(height * 0.14, height * 0.14, 1.2),
      CFrame: new CFrame(
        center.add(new Vector3(-width * 0.1, height * 0.1, -2.4)),
      ),
    },
  );

  const topLid = LowPoly.part(
    {
      ...baseProps,
      Color: Colors.moon,
    },
    {
      Size: new Vector3(width * 1.1, height * 0.15, 2.6),
      CFrame: new CFrame(center.add(new Vector3(0, height * 0.45, -1.8))),
    },
  );
  const bottomLid = LowPoly.part(
    {
      ...baseProps,
      Color: Colors.moon,
    },
    {
      Size: new Vector3(width * 1.1, height * 0.15, 2.6),
      CFrame: new CFrame(center.add(new Vector3(0, -height * 0.45, -1.8))),
    },
  );
  lidParts.push(topLid, bottomLid);

  // Lágrima bajo el ojo
  const tear = LowPoly.part(
    {
      ...baseProps,
      Color: TEAR_COLOR,
      Material: Enum.Material.SmoothPlastic,
    },
    {
      Size: new Vector3(width * 0.18, height * 1.1, 1.2),
      CFrame: new CFrame(center.add(new Vector3(0, -height * 0.95, -0.4))),
    },
  );
  tearParts.push(tear);

  return {
    center,
    width,
    height,
    iris,
    pupil,
    glint,
    topLid,
    bottomLid,
  };
}

function buildLowPolyMoon(radius: number, seed: number): LowPolyMoon {
  const model = new Instance('Model');
  model.Name = 'Moon';
  model.WorldPivot = CFrame.identity;

  const bodyFolder = new Instance('Folder');
  bodyFolder.Name = 'Body';
  bodyFolder.Parent = model;

  LowPoly.blob(
    CFrame.identity,
    Vector3.one.mul(radius * 2),
    {
      Color: Colors.moon,
      Material: Enum.Material.Neon,
      CastShadow: false,
      Parent: bodyFolder,
    },
    {
      detail: 'ico',
      jitter: 0.08,
      seed,
    },
  );

  const rng = new Random(seed);
  const bodyParts: Array<{
    part: BasePart;
    shade: number;
  }> = [];
  for (const child of bodyFolder.GetChildren()) {
    if (child.IsA('BasePart')) {
      const shade = 0.82 + rng.NextNumber(-0.06, 0.06);
      child.Color = shadeColor(Colors.moon, shade);
      bodyParts.push({
        part: child,
        shade,
      });
    }
  }

  const lidParts: BasePart[] = [];
  const irisParts: BasePart[] = [];
  const tearParts: BasePart[] = [];
  const frontZ = -radius * 0.88;
  const eyes: MoonEyeRig[] = [
    buildMoonEye(
      model,
      new Vector3(-radius * 0.32, radius * 0.1, frontZ),
      radius * 0.42,
      radius * 0.3,
      lidParts,
      irisParts,
      tearParts,
    ),
    buildMoonEye(
      model,
      new Vector3(radius * 0.3, radius * 0.04, frontZ),
      radius * 0.36,
      radius * 0.26,
      lidParts,
      irisParts,
      tearParts,
    ),
  ];

  return {
    model,
    bodyParts,
    lidParts,
    irisParts,
    tearParts,
    eyes,
  };
}

function applyMoonPhaseColors(moon: LowPolyMoon, phase: MoonPhase) {
  const bodyColor = PHASE_BODY_COLORS[phase] ?? Colors.moon;
  const irisColor = PHASE_IRIS_COLORS[phase] ?? PHASE_IRIS_COLORS.llena;
  const tearColor = phase === 'roja' ? Color3.fromRGB(140, 12, 20) : TEAR_COLOR;

  for (const entry of moon.bodyParts) {
    entry.part.Color = shadeColor(bodyColor, entry.shade);
  }
  for (const lid of moon.lidParts) {
    lid.Color = shadeColor(bodyColor, 0.78);
  }
  for (const iris of moon.irisParts) {
    iris.Color = irisColor;
  }
  for (const tear of moon.tearParts) {
    tear.Color = tearColor;
  }
}

function updateMoonEyes(
  moon: LowPolyMoon,
  moonCf: CFrame,
  lookOffset: Vector2,
  openness: number,
) {
  const clampedOpen = math.clamp(openness, 0.05, 1);
  const closedFraction = 1 - clampedOpen;

  for (const eye of moon.eyes) {
    const dx = lookOffset.X * eye.width * 0.16;
    const dy = lookOffset.Y * eye.height * 0.14;
    const irisLocal = eye.center.add(new Vector3(dx, dy, -1.6));
    const pupilLocal = eye.center.add(new Vector3(dx * 1.1, dy * 1.1, -2.0));
    const glintLocal = eye.center.add(
      new Vector3(
        dx * 0.8 - eye.width * 0.08,
        dy * 0.8 + eye.height * 0.08,
        -2.4,
      ),
    );

    eye.iris.CFrame = moonCf.mul(new CFrame(irisLocal));
    eye.pupil.CFrame = moonCf.mul(new CFrame(pupilLocal));
    eye.glint.CFrame = moonCf.mul(new CFrame(glintLocal));

    const lidHeight = math.max(
      eye.height * 0.14,
      eye.height * 0.55 * closedFraction,
    );
    const lidOffsetY = eye.height * 0.5 - lidHeight * 0.5;
    eye.topLid.Size = new Vector3(eye.width * 1.1, lidHeight, 2.6);
    eye.bottomLid.Size = new Vector3(eye.width * 1.1, lidHeight, 2.6);
    eye.topLid.CFrame = moonCf.mul(
      new CFrame(eye.center.add(new Vector3(0, lidOffsetY, -1.8))),
    );
    eye.bottomLid.CFrame = moonCf.mul(
      new CFrame(eye.center.add(new Vector3(0, -lidOffsetY, -1.8))),
    );
  }
}

function syncMoonPhaseAttribute() {
  const desired: MoonPhase = readWorld('RedMoon') === true ? 'roja' : 'llena';
  if (readWorld('FaseLuna') !== desired) {
    writeWorld('FaseLuna', desired);
  }
}

export function startMoon() {
  const direction = Config.MOON_DIRECTION;
  const worldPos = direction.mul(Config.MOON_DISTANCE);
  const moon = buildLowPolyMoon(Config.MOON_RADIUS, Config.MOON_SEED);

  let currentPhase: MoonPhase = 'llena';
  applyMoonPhaseColors(moon, currentPhase);

  onWorldChanged('FaseLuna', (phase) => {
    const nextPhase = phase ?? 'llena';
    if (nextPhase !== currentPhase) {
      currentPhase = nextPhase;
      applyMoonPhaseColors(moon, currentPhase);
    }
  });

  // Interfaz del efecto de mirar fijamente la Luna (viñeta + destello + texto)
  const gui = Ui.screenGui('MoonFx', true);
  gui.DisplayOrder = 45;

  const vignetteSpecs: Array<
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
      0.3,
      1,
      0,
    ],
    [
      0.7,
      0,
      0.3,
      1,
      180,
    ],
    [
      0,
      0,
      1,
      0.3,
      90,
    ],
    [
      0,
      0.7,
      1,
      0.3,
      270,
    ],
  ];
  const vignette: Frame[] = [];
  for (const [px, py, sx, sy, rotation] of vignetteSpecs) {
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
    vignette.push(frame);
  }

  const flash = Ui.make(
    'Frame',
    {
      Size: UDim2.fromScale(1, 1),
      BackgroundColor3: new Color3(1, 1, 1),
      BackgroundTransparency: 1,
      BorderSizePixel: 0,
      Active: false,
    },
    gui,
  );

  const text = Ui.label(
    {
      Text: SystemLines.moonStare,
      Size: UDim2.fromScale(0.6, 0.15),
      Position: UDim2.fromScale(0.5, 0.45),
      AnchorPoint: new Vector2(0.5, 0.5),
      FontFace: Fonts.typewriter,
      TextColor3: Color3.fromRGB(255, 60, 60),
      Visible: false,
    },
    gui,
  );

  const whisper = Sfx.loop('whisper', SoundService, {
    volume: 0,
    speed: 0.8,
  });

  let stare = 0;
  let fired = false;
  let wasVisible = false;
  let lookOffset = Vector2.zero;
  let targetLook = Vector2.zero;
  let nextSaccadeAt = 0;
  let blinkStartedAt = -1;
  let nextBlinkAt = os.clock() + 2.5;

  RunService.RenderStepped.Connect((dt) => {
    const cam = Workspace.CurrentCamera;
    if (!cam) {
      return;
    }

    const camPos = cam.CFrame.Position;
    const active = isMoonActive(camPos);

    if (active !== wasVisible) {
      wasVisible = active;
      moon.model.Parent = active ? Workspace : undefined;
    }
    if (active) {
      syncMoonPhaseAttribute();
    }

    if (!active) {
      stare = 0;
      whisper.Volume = 0;
      for (const frame of vignette) {
        frame.BackgroundTransparency = 1;
      }
      return;
    }

    const now = os.clock();
    if (now > nextSaccadeAt) {
      nextSaccadeAt = now + 0.6 + math.random() * 1.4;
      targetLook = new Vector2(
        (math.random() * 2 - 1) * 0.6,
        (math.random() * 2 - 1) * 0.5,
      );
    }
    lookOffset = lookOffset.Lerp(targetLook, math.min(1, dt * 10));

    if (now > nextBlinkAt) {
      blinkStartedAt = now;
      nextBlinkAt = now + 2.4 + math.random() * 3.5;
    }
    const blinkProgress = (now - blinkStartedAt) / 0.22;
    const openness =
      blinkProgress >= 0 && blinkProgress < 1
        ? math.abs(math.cos(blinkProgress * math.pi))
        : 1;

    const sway = CFrame.Angles(
      math.sin(now * 0.35) * 0.03,
      math.cos(now * 0.27) * 0.03,
      math.sin(now * 0.2) * 0.04,
    );
    const moonCf = CFrame.lookAt(worldPos, camPos).mul(sway);
    moon.model.PivotTo(moonCf);
    updateMoonEyes(moon, moonCf, lookOffset, openness);

    // Detectar si el jugador mira fijamente la Luna
    const toMoon = worldPos.sub(camPos);
    if (toMoon.Magnitude < 1) {
      return;
    }

    if (cam.CFrame.LookVector.Dot(toMoon.Unit) > 0.985) {
      stare += dt;
    } else {
      stare = math.max(0, stare - dt * 2);
    }

    const progress = math.clamp(stare / Config.MOON_STARE_TIME, 0, 1);
    for (const frame of vignette) {
      frame.BackgroundTransparency = 1 - progress * 0.8;
    }
    whisper.Volume = progress * 0.8;

    if (!fired && stare >= Config.MOON_STARE_TIME) {
      fired = true;
      stare = 0;
      Remotes.MoonStare.fireServer();
      flash.BackgroundTransparency = 0;
      TweenService.Create(flash, new TweenInfo(1.2), {
        BackgroundTransparency: 1,
      }).Play();
      const lull = Sfx.make('cry.moon', SoundService, {
        volume: 1,
        speed: 0.85,
      });
      lull.Play();
      text.Visible = true;
      task.delay(2, () => {
        text.Visible = false;
        lull.Destroy();
      });
    }
  });
}
