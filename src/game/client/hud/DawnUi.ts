// Pantalla de amanecer (docs/diseno-loop.md, sección 4): «NOCHE N» grande sobre un cielo de
// amanecer, el bono por sobrevivir, la racha, las cosas de Sol y el récord. Dura
// Config.DAWN_SUMMARY s y se salta con el botón (A / Enter / B con mando y teclado).
import { TweenService } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import * as Sfx from 'common/shared/Sfx';
import { Colors, Fonts, TextSizes } from 'common/shared/Theme';
import * as Config from 'game/shared/Config';
import { type DawnSummary, Remotes } from 'game/shared/Remotes';
import { SystemLines } from 'game/shared/story/SystemLines';

const DAWN_LINES = SystemLines.dawn;

function buildSummaryText(summary: DawnSummary): string {
  const lines: string[] = [];
  if (summary.died) {
    lines.push(DAWN_LINES.died);
  } else {
    lines.push(DAWN_LINES.bonus(Ui.money(summary.bonus)));
    if (summary.outside) {
      lines.push(DAWN_LINES.outside);
    }
  }
  if (summary.conditions.size() > 0) {
    lines.push(DAWN_LINES.conditions(summary.conditions.join(' + ')));
  }
  lines.push(DAWN_LINES.streak(summary.streak));
  lines.push(DAWN_LINES.objects(summary.delivered, summary.total));
  if (summary.newBest) {
    lines.push(DAWN_LINES.newRecord);
  } else {
    lines.push(DAWN_LINES.record(summary.record));
  }
  if (summary.crackHealed) {
    lines.push(DAWN_LINES.crackHealed);
  }
  if (summary.grietaHealed) {
    lines.push(DAWN_LINES.grietaHealed);
  }
  return lines.join('\n');
}

export function startDawnUi() {
  const gui = Ui.screenGui('DawnUi', true);
  gui.DisplayOrder = 120;

  const bg = Ui.make(
    'CanvasGroup',
    {
      Size: UDim2.fromScale(1, 1),
      BackgroundColor3: new Color3(1, 1, 1),
      BorderSizePixel: 0,
      GroupTransparency: 1,
      Visible: false,
    },
    gui,
  );
  Ui.make(
    'UIGradient',
    {
      Rotation: 90,
      Color: new ColorSequence([
        new ColorSequenceKeypoint(0, Color3.fromRGB(206, 196, 240)),
        new ColorSequenceKeypoint(0.55, Color3.fromRGB(255, 196, 218)),
        new ColorSequenceKeypoint(1, Color3.fromRGB(255, 222, 186)),
      ]),
    },
    bg,
  );

  // El sol que sale, detrás del título
  const sun = Ui.make(
    'Frame',
    {
      Size: UDim2.fromOffset(220, 220),
      Position: UDim2.fromScale(0.5, 0.42),
      AnchorPoint: new Vector2(0.5, 0.5),
      BackgroundColor3: Colors.butter,
      BackgroundTransparency: 0.25,
    },
    bg,
  );
  Ui.round(sun, 0, 0.5);

  const content = Ui.make(
    'Frame',
    {
      Size: UDim2.fromScale(1, 1),
      BackgroundTransparency: 1,
    },
    bg,
  );
  const title = Ui.label(
    {
      Size: new UDim2(0.8, 0, 0, 90),
      Position: UDim2.fromScale(0.5, 0.26),
      AnchorPoint: new Vector2(0.5, 0.5),
      FontFace: Fonts.title,
      TextColor3: Colors.ink,
    },
    content,
  );
  Ui.make(
    'UITextSizeConstraint',
    {
      MaxTextSize: 86,
    },
    title,
  );
  Ui.fitToScreen(title);

  const card = Ui.card(
    {
      Size: new UDim2(0, 460, 0, 0),
      AutomaticSize: Enum.AutomaticSize.Y,
      Position: UDim2.fromScale(0.5, 0.42),
      AnchorPoint: new Vector2(0.5, 0),
    },
    content,
  );
  const body = Ui.label(
    {
      Size: new UDim2(1, -32, 0, 0),
      AutomaticSize: Enum.AutomaticSize.Y,
      Position: UDim2.fromOffset(16, 0),
      TextScaled: false,
      TextSize: TextSizes.big,
      TextWrapped: true,
      LineHeight: 1.15,
      FontFace: Fonts.bodyBold,
    },
    card,
  );
  Ui.padding(body, 0, 0, 14, 14);
  Ui.fitToScreen(card);

  let token = 0;
  const hide = () => {
    token += 1;
    const out = TweenService.Create(bg, new TweenInfo(0.6), {
      GroupTransparency: 1,
    });
    out.Completed.Connect(() => {
      if (bg.GroupTransparency > 0.99) {
        bg.Visible = false;
      }
    });
    out.Play();
  };

  const skip = Ui.button(
    DAWN_LINES.skip,
    {
      Name: 'Skip',
      Size: UDim2.fromOffset(170, 46),
      Position: new UDim2(0.5, 0, 0.88, 0),
      AnchorPoint: new Vector2(0.5, 0),
      BackgroundColor3: Colors.rose,
      Modal: true,
    },
    content,
    hide,
  );
  Ui.glyphHint(skip, Enum.KeyCode.Return, Enum.KeyCode.ButtonA);
  Ui.fitToScreen(skip);
  Ui.registerModal(bg, {
    silent: true,
    onBack: hide,
  });

  Remotes.Dawn.onClient((summary) => {
    Ui.waitForFonts();
    token += 1;
    const currentToken = token;

    title.Text = DAWN_LINES.title(summary.night);
    body.Text = buildSummaryText(summary);
    bg.Visible = true;
    bg.GroupTransparency = 1;
    sun.Position = UDim2.fromScale(0.5, 0.6);

    TweenService.Create(bg, new TweenInfo(0.8), {
      GroupTransparency: 0,
    }).Play();
    TweenService.Create(sun, new TweenInfo(2.5, Enum.EasingStyle.Sine), {
      Position: UDim2.fromScale(0.5, 0.3),
    }).Play();
    Sfx.play('ui.dawn', {
      volume: 0.7,
    });
    if (summary.newBest) {
      task.delay(0.9, () => {
        return Sfx.play('ui.record', {
          volume: 0.7,
        });
      });
    }
    task.delay(Config.DAWN_SUMMARY, () => {
      if (token === currentToken) {
        hide();
      }
    });
  });
}
