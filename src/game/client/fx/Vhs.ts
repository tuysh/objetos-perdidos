// Filtro VHS: color, desenfoque, líneas, viñeta, ruido, banda de tracking y OSD.
// Atributos locales "Static" y "StaticCreature" (0..1) del jugador: más ruido, bandas,
// temblor, tinte rojo y cortes.
import { Lighting, Players, RunService, Workspace } from '@rbxts/services';
import { isTenFoot } from 'common/client/Input';
import * as Ui from 'common/client/ui';
import { Fonts } from 'common/shared/Theme';
import { readPlayer, readWorld } from 'game/shared/WorldState';

const BASE_TINT = Color3.fromRGB(255, 245, 235);
const RED_TINT = Color3.fromRGB(255, 165, 155);

// Todo overlay deja pasar clics.
function makeOverlayFrame(props: Ui.Props<'Frame'>, parent: Instance): Frame {
  return Ui.make(
    'Frame',
    {
      ...props,
      Active: false,
      Interactable: false,
      BorderSizePixel: 0,
    },
    parent,
  );
}

function makeOsdLabel(
  props: Ui.Props<'TextLabel'>,
  parent: Instance,
): TextLabel {
  return Ui.make(
    'TextLabel',
    {
      ...props,
      BackgroundTransparency: 1,
      TextColor3: new Color3(1, 1, 1),
      TextTransparency: 0.15,
      TextStrokeTransparency: 0.4,
      FontFace: Fonts.pixel,
      TextSize: 18,
      Active: false,
      Interactable: false,
    },
    parent,
  );
}

export function startVhs() {
  const player = Players.LocalPlayer;
  const colorCorrection = Ui.make(
    'ColorCorrectionEffect',
    {
      Name: 'VhsColor',
      Contrast: 0.1,
      Saturation: -0.1,
      TintColor: BASE_TINT,
    },
    Lighting,
  );
  Ui.make(
    'BlurEffect',
    {
      Name: 'VhsBlur',
      Size: 1.5,
    },
    Lighting,
  );

  const gui = Ui.screenGui('Vhs', true);
  gui.DisplayOrder = 100;

  // Líneas: una cada ~3 px de alto de pantalla (en consola/TV menos densas para ahorrar lotes de UI)
  const linesContainer = makeOverlayFrame(
    {
      Size: UDim2.fromScale(1, 1),
      BackgroundTransparency: 1,
    },
    gui,
  );
  let lineCount = 0;

  const buildLines = () => {
    const camera = Workspace.CurrentCamera;
    const tenFoot = isTenFoot();
    const step = tenFoot ? 6 : 3;
    const maxLines = tenFoot ? 140 : 300;
    const viewportHeight = camera ? camera.ViewportSize.Y : 750;
    const count = math.clamp(math.floor(viewportHeight / step), 60, maxLines);
    if (count === lineCount) {
      return;
    }

    lineCount = count;
    linesContainer.ClearAllChildren();
    for (let i = 0; i < count; i++) {
      makeOverlayFrame(
        {
          Size: new UDim2(1, 0, 0, 1),
          Position: UDim2.fromScale(0, i / count),
          BackgroundColor3: new Color3(0, 0, 0),
          BackgroundTransparency: 0.85,
        },
        linesContainer,
      );
    }
  };

  let viewportConnection: RBXScriptConnection | undefined;
  const watchCamera = () => {
    viewportConnection?.Disconnect();
    const camera = Workspace.CurrentCamera;
    if (camera) {
      viewportConnection = camera
        .GetPropertyChangedSignal('ViewportSize')
        .Connect(buildLines);
    }
    buildLines();
  };
  Workspace.GetPropertyChangedSignal('CurrentCamera').Connect(watchCamera);
  watchCamera();

  // Viñeta: borde -> centro, opaco -> transparente
  const edges: Array<
    [
      UDim2,
      UDim2,
      number,
    ]
  > = [
    [
      new UDim2(1, 0, 0.18, 0),
      UDim2.fromScale(0, 0),
      90,
    ],
    [
      new UDim2(1, 0, 0.18, 0),
      UDim2.fromScale(0, 0.82),
      270,
    ],
    [
      new UDim2(0.12, 0, 1, 0),
      UDim2.fromScale(0, 0),
      0,
    ],
    [
      new UDim2(0.12, 0, 1, 0),
      UDim2.fromScale(0.88, 0),
      180,
    ],
  ];
  for (const [size, position, rotation] of edges) {
    const frame = makeOverlayFrame(
      {
        Size: size,
        Position: position,
        BackgroundColor3: new Color3(0, 0, 0),
      },
      gui,
    );
    Ui.make(
      'UIGradient',
      {
        Rotation: rotation,
        Transparency: new NumberSequence(0.45, 1),
      },
      frame,
    );
  }

  const noise = makeOverlayFrame(
    {
      Size: UDim2.fromScale(1, 1),
      BackgroundColor3: new Color3(0.05, 0.05, 0.05),
      BackgroundTransparency: 0.96,
    },
    gui,
  );

  const band = makeOverlayFrame(
    {
      Size: UDim2.fromScale(1, 0.035),
      Position: UDim2.fromScale(0, -0.1),
      BackgroundColor3: Color3.fromRGB(235, 235, 245),
      BackgroundTransparency: 0.88,
      Visible: false,
    },
    gui,
  );

  // Corte: franja desplazada con rayas, simula una copia de la imagen corrida de lado
  const tear = makeOverlayFrame(
    {
      Size: UDim2.fromScale(1.2, 0.06),
      BackgroundColor3: Color3.fromRGB(200, 190, 190),
      BackgroundTransparency: 0.6,
      Visible: false,
    },
    gui,
  );
  Ui.make(
    'UIGradient',
    {
      Transparency: new NumberSequence([
        new NumberSequenceKeypoint(0, 0.2),
        new NumberSequenceKeypoint(0.3, 0.9),
        new NumberSequenceKeypoint(0.31, 0.1),
        new NumberSequenceKeypoint(0.7, 0.7),
        new NumberSequenceKeypoint(0.71, 0.2),
        new NumberSequenceKeypoint(1, 0.8),
      ]),
    },
    tear,
  );

  const playLabel = makeOsdLabel(
    {
      Text: 'PLAY',
      Size: UDim2.fromOffset(160, 30),
      Position: UDim2.fromOffset(24, 20),
      TextXAlignment: Enum.TextXAlignment.Left,
    },
    gui,
  );

  const clockLabel = makeOsdLabel(
    {
      Size: UDim2.fromOffset(340, 30),
      Position: new UDim2(1, -364, 1, -50),
      TextXAlignment: Enum.TextXAlignment.Right,
    },
    gui,
  );

  const startTime = os.clock();
  let lastSecond = -1;
  let nextBandAt = startTime + math.random(8, 20);
  let bandStartedAt: number | undefined;
  let tearEndsAt = 0;
  let lastStatic = 0;
  let nextNoiseAt = 0;

  RunService.Heartbeat.Connect(() => {
    const now = os.clock();
    const dayStatic = readWorld('DayEvent') === 'Estatica' ? 0.22 : 0; // evento Estática
    const sewerStatic = readPlayer(player, 'Static') ?? 0;
    const creatureStatic = readPlayer(player, 'StaticCreature') ?? 0;
    const staticLevel = math.clamp(
      math.max(sewerStatic, creatureStatic, dayStatic),
      0,
      1,
    );

    if (staticLevel > 0 || now >= nextNoiseAt) {
      nextNoiseAt = now + 0.07;
      noise.BackgroundTransparency =
        0.94 - 0.39 * staticLevel + math.random() * (0.04 + 0.2 * staticLevel);
      if (staticLevel > 0) {
        const gray = math.random() * 0.5 * staticLevel;
        noise.BackgroundColor3 = new Color3(gray, gray, gray);
      }
    }

    if (staticLevel !== lastStatic) {
      lastStatic = staticLevel;
      colorCorrection.TintColor = BASE_TINT.Lerp(RED_TINT, staticLevel);
      if (staticLevel === 0) {
        noise.BackgroundColor3 = new Color3(0.05, 0.05, 0.05);
        playLabel.Position = UDim2.fromOffset(24, 20);
        clockLabel.Position = new UDim2(1, -364, 1, -50);
      }
    }

    if (staticLevel > 0 && math.random() < staticLevel) {
      const jitter = (math.random() - 0.5) * 24 * staticLevel;
      playLabel.Position = UDim2.fromOffset(24 + jitter, 20);
      clockLabel.Position = new UDim2(1, -364 - jitter, 1, -50);
    }

    if (now < tearEndsAt) {
      tear.Position = new UDim2(
        -0.1,
        (math.random() - 0.5) * 80 * staticLevel,
        tear.Position.Y.Scale,
        0,
      );
    } else if (tear.Visible) {
      tear.Visible = false;
    } else if (math.random() < staticLevel * 0.03) {
      tearEndsAt = now + 0.06 + math.random() * 0.15;
      tear.Size = UDim2.fromScale(1.2, 0.02 + math.random() * 0.1);
      tear.Position = UDim2.fromScale(-0.1, math.random() * 0.9);
      tear.Visible = true;
    }

    const elapsedSeconds = math.floor(now - startTime);
    if (elapsedSeconds !== lastSecond) {
      lastSecond = elapsedSeconds;
      const totalMinutes = 3 * 60 + 17 + elapsedSeconds;
      clockLabel.Text = string.format(
        'AM %02d:%02d  OCT.18 1996',
        math.floor(totalMinutes / 60) % 12,
        totalMinutes % 60,
      );
    }

    if (bandStartedAt !== undefined) {
      const alpha = (now - bandStartedAt) / (1.2 / (1 + 2 * staticLevel));
      if (alpha >= 1) {
        bandStartedAt = undefined;
        band.Visible = false;
        nextBandAt = now + math.random(8, 20);
      } else {
        band.Position = UDim2.fromScale(0, -0.05 + alpha * 1.1);
      }
    } else if (now >= nextBandAt || staticLevel > 0.3) {
      bandStartedAt = now;
      band.Visible = true;
    }
  });
}
