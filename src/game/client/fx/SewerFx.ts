// Alcantarilla (cliente): oscuridad roja, voces, pasos y goteo, y los estados de Remotes.SewerState.
import {
  Lighting,
  Players,
  RunService,
  SoundService,
  TweenService,
  Workspace,
} from '@rbxts/services';
import * as Ui from 'common/client/ui';
import * as Sfx from 'common/shared/Sfx';
import { Fonts } from 'common/shared/Theme';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { SystemLines } from 'game/shared/story/SystemLines';
import { writePlayer } from 'game/shared/WorldState';

const SEWER_HALF_EXTENT = Config.SEWER_CELLS * Config.SEWER_CELL_SIZE + 30;

function isInsideSewer(pos: Vector3): boolean {
  const delta = pos.sub(Config.SEWER_ORIGIN);
  return (
    math.abs(delta.X) <= SEWER_HALF_EXTENT &&
    math.abs(delta.Z) <= SEWER_HALF_EXTENT &&
    math.abs(delta.Y) <= 80
  );
}

interface ActiveSewerFx {
  cc?: ColorCorrectionEffect;
  voices?: Sound;
  water?: Sound;
  growl?: Sound;
  dist?: DistortionSoundEffect;
  light?: PointLight;
}

export function startSewerFx() {
  const player = Players.LocalPlayer;
  const gui = Ui.screenGui('SewerFx', true);
  gui.DisplayOrder = 90; // debajo del VHS: las líneas y el ruido quedan encima

  const makeFullscreenFrame = (color: Color3): Frame => {
    return Ui.make(
      'Frame',
      {
        Size: UDim2.fromScale(1, 1),
        BackgroundColor3: color,
        BackgroundTransparency: 1,
        BorderSizePixel: 0,
        Active: false,
        Interactable: false,
      },
      gui,
    );
  };

  const black = makeFullscreenFrame(new Color3(0, 0, 0));
  const white = makeFullscreenFrame(new Color3(1, 1, 1));

  const makeSewerText = (props: Ui.Props<'TextLabel'>): TextLabel => {
    return Ui.label(
      {
        TextColor3: new Color3(1, 1, 1),
        FontFace: Fonts.typewriter,
        TextTransparency: 1,
        TextStrokeTransparency: 1,
        ZIndex: 2,
        Active: false,
        Interactable: false,
        ...props,
      },
      gui,
    );
  };

  const msg = makeSewerText({
    Size: UDim2.fromScale(0.8, 0.07),
    Position: UDim2.fromScale(0.1, 0.72),
    TextColor3: Color3.fromRGB(220, 200, 200),
  });

  const runLabel = makeSewerText({
    Text: SystemLines.sewer.run,
    Size: UDim2.fromScale(0.7, 0.3),
    Position: UDim2.fromScale(0.5, 0.5),
    AnchorPoint: new Vector2(0.5, 0.5),
    TextColor3: Color3.fromRGB(255, 20, 20),
    FontFace: Fonts.typewriter,
    Visible: false,
  });

  const caughtText = makeSewerText({
    Size: UDim2.fromScale(0.8, 0.5),
    Position: UDim2.fromScale(0.1, 0.25),
    TextScaled: false,
    TextSize: 28,
    TextWrapped: true,
    TextYAlignment: Enum.TextYAlignment.Center,
    FontFace: Fonts.pixel,
  });

  let token = 0; // cancela textos/secuencias anteriores
  const showMessage = (label: TextLabel, text: string, holdSeconds: number) => {
    token += 1;
    const myToken = token;
    label.Text = text;
    label.TextTransparency = 0;
    label.TextStrokeTransparency = 0.5;
    task.delay(holdSeconds, () => {
      if (token === myToken) {
        TweenService.Create(label, new TweenInfo(1.5), {
          TextTransparency: 1,
          TextStrokeTransparency: 1,
        }).Play();
      }
    });
  };

  const flashFrame = (
    frame: Frame,
    fromTransparency: number,
    fadeSeconds: number,
  ) => {
    frame.BackgroundTransparency = fromTransparency;
    TweenService.Create(frame, new TweenInfo(fadeSeconds), {
      BackgroundTransparency: 1,
    }).Play();
  };

  // Efectos mientras estás dentro
  let fx: ActiveSewerFx = {};
  let inside = false;
  let chasing = false;
  let nextStepAt = 0;
  let nextWhisperAt = 0;
  let closeness = 0;

  const setStatic = (amount: number) => {
    writePlayer(player, 'Static', amount);
  };

  const enterFx = () => {
    inside = true;
    fx.cc = Ui.make(
      'ColorCorrectionEffect',
      {
        Name: 'SewerDark',
        Brightness: -0.35,
        Contrast: 0.25,
        Saturation: -0.5,
        TintColor: Color3.fromRGB(200, 120, 115),
      },
      Lighting,
    );
    fx.voices = Sfx.loop('amb.voices', SoundService, {
      volume: 0.5,
    });
    Ui.make(
      'EqualizerSoundEffect',
      {
        HighGain: -25,
        MidGain: -6,
        LowGain: 3,
      },
      fx.voices,
    );
    fx.water = Sfx.loop('amb.sewer', SoundService, {
      volume: 0.6,
    });
    fx.growl = Sfx.loop('drowned.growl', SoundService, {
      volume: 0,
    });
    fx.dist = Ui.make(
      'DistortionSoundEffect',
      {
        Level: 0.3,
      },
      fx.growl,
    );

    const now = os.clock();
    nextStepAt = now + math.random(3, 7);
    nextWhisperAt = now + math.random(15, 30);
  };

  const stopChase = () => {
    chasing = false;
    runLabel.Visible = false;
    runLabel.TextTransparency = 1;
    RunService.UnbindFromRenderStep('SewerShake');
    fx.growl?.Stop();
    setStatic(0);
  };

  const leaveFx = () => {
    inside = false;
    stopChase();
    fx.cc?.Destroy();
    fx.voices?.Destroy();
    fx.water?.Destroy();
    fx.growl?.Destroy();
    fx.dist?.Destroy();
    fx.light?.Destroy();
    fx = {};
  };

  const findChaserPosition = (): Vector3 | undefined => {
    const model =
      Workspace.FindFirstChild(`Ahogado_${player.UserId}`) ??
      Workspace.FindFirstChild(`Ahogado_${player.Name}`);
    if (model && model.IsA('PVInstance')) {
      return model.GetPivot().Position;
    }
    return undefined;
  };

  const startChase = () => {
    chasing = true;
    runLabel.Visible = true;
    runLabel.TextTransparency = 0;
    fx.growl?.Play();

    RunService.BindToRenderStep(
      'SewerShake',
      Enum.RenderPriority.Camera.Value + 1,
      () => {
        if (closeness < 0.3) {
          return;
        }
        // Latido: dos golpes rápidos, más seguidos cuanto más cerca
        const phase = (os.clock() * (1 + closeness * 1.5)) % 1;
        const beat =
          math.max(0, 1 - phase * 8) +
          0.6 * math.max(0, 1 - math.abs(phase - 0.22) * 8);
        const angle = beat * closeness * 0.03;
        const camera = Workspace.CurrentCamera;
        if (camera) {
          camera.CFrame = camera.CFrame.mul(
            CFrame.Angles(
              (math.random() - 0.5) * angle,
              (math.random() - 0.5) * angle,
              0,
            ),
          );
        }
      },
    );
  };

  let lastInsideCheckAt = 0;
  RunService.Heartbeat.Connect(() => {
    const now = os.clock();
    const root = player.Character?.FindFirstChild('HumanoidRootPart') as
      | BasePart
      | undefined;

    if (now - lastInsideCheckAt > 0.25) {
      lastInsideCheckAt = now;
      const nowInside = root !== undefined && isInsideSewer(root.Position);
      if (nowInside && !inside) {
        enterFx();
      } else if (!nowInside && inside) {
        leaveFx();
      }
      // Luz tenue en el personaje (se rehace si reaparece)
      if (inside && root && !root.FindFirstChild('SewerLight')) {
        fx.light?.Destroy();
        fx.light = Ui.make(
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

    if (!inside || !root) {
      return;
    }

    if (now >= nextStepAt) {
      nextStepAt = now + math.random(4, 11);
      const dir = CFrame.Angles(0, math.random() * math.pi * 2, 0).LookVector;
      const pos = root.Position.add(dir.mul(math.random(10, 25)));
      if (math.random() < 0.6) {
        Sfx.at(pos, 'drowned.step', {
          volume: 0.8,
          vary: 0.1,
          maxDistance: 60,
        });
      } else {
        Sfx.at(pos.add(new Vector3(0, 4, 0)), 'splash', {
          volume: 0.25,
          speed: 1.6,
          vary: 0.2,
          maxDistance: 60,
        });
      }
    }

    if (now >= nextWhisperAt) {
      nextWhisperAt = now + math.random(20, 45);
      const camera = Workspace.CurrentCamera;
      if (camera) {
        Sfx.at(camera.CFrame.mul(new CFrame(0, 0, 1.5)).Position, 'whisper', {
          volume: 0.7,
          speed: 0.8,
          minDistance: 2,
          maxDistance: 10,
        });
      }
    }

    if (chasing) {
      const chaserPos = findChaserPosition();
      closeness = chaserPos
        ? math.clamp(
            1 - (chaserPos.sub(root.Position).Magnitude - 4) / 40,
            0,
            1,
          )
        : 0;
      setStatic(closeness);
      if (fx.growl) {
        fx.growl.Volume = 0.2 + 1.8 * closeness;
      }
      if (fx.dist) {
        fx.dist.Level = 0.3 + 0.7 * closeness;
      }
      const pulse = 1 + 0.12 * math.sin(now * 10) + 0.1 * closeness;
      const jitter = 6 + 20 * closeness;
      runLabel.Size = UDim2.fromScale(0.7 * pulse, 0.3 * pulse);
      runLabel.Position = new UDim2(
        0.5,
        (math.random() - 0.5) * jitter,
        0.5,
        (math.random() - 0.5) * jitter,
      );
      runLabel.TextTransparency = (0.15 * (1 + math.sin(now * 14))) / 2;
    }
  });

  Remotes.SewerState.onClient((update) => {
    if (update.state === 'enter') {
      if (!inside) {
        enterFx();
      }
      flashFrame(black, 0, 2);
      showMessage(msg, SystemLines.sewer.enter, 3);
    } else if (update.state === 'reward') {
      const name = update.name.sub(1, 60);
      showMessage(msg, SystemLines.sewer.rewardPrefix + name, 4);
    } else if (update.state === 'chase') {
      startChase();
    } else if (update.state === 'escaped') {
      stopChase();
      flashFrame(white, 0, 1.5);
      showMessage(msg, SystemLines.sewer.escaped, 3);
    } else if (update.state === 'caught') {
      stopChase();
      token += 1;
      const myToken = token;
      const lines = update.lines
        .filter((line) => {
          return typeIs(line, 'string');
        })
        .map((line) => {
          return line.sub(1, 120);
        });

      black.BackgroundTransparency = 0;
      setStatic(1);
      caughtText.Text = '';
      caughtText.TextTransparency = 0;

      task.spawn(() => {
        let shown = '';
        for (const line of lines) {
          let typed = '';
          for (const [, code] of utf8.codes(line)) {
            if (token !== myToken) {
              return;
            }
            typed += utf8.char(code);
            caughtText.Text = shown + typed;
            task.wait(0.045);
          }
          shown += `${line}\n`;
          task.wait(0.6);
        }
        if (token !== myToken) {
          return;
        }

        // Silencio de golpe
        setStatic(0);
        fx.voices?.Stop();
        fx.water?.Stop();
        fx.growl?.Stop();

        task.wait(2.5);
        if (token === myToken) {
          caughtText.TextTransparency = 1;
          flashFrame(black, 0, 1.5);
        }
      });
    }
  });
}
