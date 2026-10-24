// Pantalla de amanecer (docs/diseno-loop.md, sección 4): «NOCHE N» grande sobre un cielo de
// amanecer, el bono por sobrevivir, la racha, las cosas de Sol y el récord. Dura
// rules().dawnSummary s y se salta con el botón (A / Enter / B con mando y teclado).
import { TweenService } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import * as Sfx from 'common/shared/Sfx';
import { Colors, Fonts, TextSizes } from 'common/shared/Theme';
import { rules } from 'game/client/Mode';
import { type DawnSummary, Remotes } from 'game/shared/Remotes';
import { HardStory } from 'game/shared/story/hard/HardStory';
import { SystemLines } from 'game/shared/story/SystemLines';

const DAWN_LINES = SystemLines.dawn;
const DAWN_SKY = new ColorSequence([
  new ColorSequenceKeypoint(0, Color3.fromRGB(206, 196, 240)),
  new ColorSequenceKeypoint(0.55, Color3.fromRGB(255, 196, 218)),
  new ColorSequenceKeypoint(1, Color3.fromRGB(255, 222, 186)),
]);
const SUN_START = UDim2.fromScale(0.5, 0.6);
const SUN_END = UDim2.fromScale(0.5, 0.3);

// Una línea por dato: bono (o que moriste), condiciones, racha, cosas de Sol, récord y curaciones.
function summaryLines(summary: DawnSummary): string {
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
  if (rules().storyOn) {
    lines.push(DAWN_LINES.objects(summary.delivered, summary.total));
  }
  if (summary.learned !== undefined && summary.learned.size() > 0) {
    lines.push(HardStory.dawnLearned(summary.learned.join(', ')));
  }
  lines.push(summary.newBest ? DAWN_LINES.newRecord : DAWN_LINES.record(summary.record));
  if (summary.crackHealed) {
    lines.push(DAWN_LINES.crackHealed);
  }
  if (summary.grietaHealed) {
    lines.push(DAWN_LINES.grietaHealed);
  }
  return lines.join('\n');
}

class DawnScreen {
  private readonly screen: CanvasGroup;
  private readonly sun: Frame;
  private readonly title: TextLabel;
  private readonly body: TextLabel;
  // Cada amanecer nuevo sube este número: así el cierre automático del anterior no cierra este.
  private showToken = 0;

  constructor() {
    const gui = Ui.screenGui('DawnUi', true);
    gui.DisplayOrder = 120;

    this.screen = Ui.make(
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
    Ui.make('UIGradient', { Rotation: 90, Color: DAWN_SKY }, this.screen);

    // El sol que sale, detrás del título
    this.sun = Ui.make(
      'Frame',
      {
        Size: UDim2.fromOffset(220, 220),
        Position: UDim2.fromScale(0.5, 0.42),
        AnchorPoint: new Vector2(0.5, 0.5),
        BackgroundColor3: Colors.butter,
        BackgroundTransparency: 0.25,
      },
      this.screen,
    );
    Ui.round(this.sun, 0, 0.5);

    const content = Ui.make('Frame', { Size: UDim2.fromScale(1, 1), BackgroundTransparency: 1 }, this.screen);
    this.title = this.buildTitle(content);
    this.body = this.buildSummaryCard(content);
    this.buildSkipButton(content);
  }

  private buildTitle(content: Frame): TextLabel {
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
    Ui.make('UITextSizeConstraint', { MaxTextSize: 86 }, title);
    Ui.fitToScreen(title);
    return title;
  }

  private buildSummaryCard(content: Frame): TextLabel {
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
    return body;
  }

  private buildSkipButton(content: Frame) {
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
      () => this.hide(),
    );
    Ui.glyphHint(skip, Enum.KeyCode.Return, Enum.KeyCode.ButtonA);
    Ui.fitToScreen(skip);
  }

  start() {
    Ui.registerModal(this.screen, { silent: true, onBack: () => this.hide() });
    Remotes.Dawn.onClient((summary) => this.show(summary));
  }

  // Aparece el cielo, el sol sube y, tras rules().dawnSummary segundos, se va solo.
  private show(summary: DawnSummary) {
    Ui.waitForFonts();
    this.showToken += 1;
    const myToken = this.showToken;

    this.title.Text = DAWN_LINES.title(summary.night);
    this.body.Text = summaryLines(summary);
    this.screen.Visible = true;
    this.screen.GroupTransparency = 1;
    this.sun.Position = SUN_START;

    TweenService.Create(this.screen, new TweenInfo(0.8), { GroupTransparency: 0 }).Play();
    TweenService.Create(this.sun, new TweenInfo(2.5, Enum.EasingStyle.Sine), { Position: SUN_END }).Play();
    Sfx.play('ui.dawn', { volume: 0.7 });
    if (summary.newBest) {
      task.delay(0.9, () => Sfx.play('ui.record', { volume: 0.7 }));
    }

    task.delay(rules().dawnSummary, () => {
      if (this.showToken === myToken) {
        this.hide();
      }
    });
  }

  private hide() {
    this.showToken += 1;
    const fadeOut = TweenService.Create(this.screen, new TweenInfo(0.6), { GroupTransparency: 1 });
    fadeOut.Completed.Connect(() => {
      // Si mientras tanto llegó otro amanecer, ya no está transparente: no se esconde
      if (this.screen.GroupTransparency > 0.99) {
        this.screen.Visible = false;
      }
    });
    fadeOut.Play();
  }
}

export function startDawnUi() {
  new DawnScreen().start();
}
