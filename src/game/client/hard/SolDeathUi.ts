// Pantalla «Sol murió» del modo difícil (docs/modo-dificil.md, sección 1): al entregar el 8.º objeto
// el mundo se oscurece, «Sol murió.» sale en grande y las otras dos líneas se escriben a máquina.
// Se puede seguir pasados unos segundos y se cierra sola. No hay pantalla final ni voto: la
// supervivencia empieza la noche siguiente (server/hard/HardPhase).
import { TweenService } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import * as Sfx from 'common/shared/Sfx';
import { Colors, Fonts } from 'common/shared/Theme';
import { typeOut } from 'game/client/menus/FinalUi';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { HardStory } from 'game/shared/story/hard/HardStory';

const Hard = Config.HardMode;
const FADE_IN_SECONDS = 1.5;
const FADE_OUT_SECONDS = 1.2;
const FIRST_LINE_MAX_SIZE = 72;
const STORY_LINE_MAX_SIZE = 32;

class SolDeathScreen {
  private readonly background: Frame;
  private readonly firstLine: TextLabel;
  private readonly storyLine: TextLabel;
  private readonly continueButton: TextButton;
  // Cada vez que se muestra sube este número: así el cierre automático de una vez anterior no cierra esta.
  private showToken = 0;

  constructor() {
    const gui = Ui.screenGui('SolDeathUi', true);
    gui.DisplayOrder = 230; // por debajo de la pantalla final (240)

    this.background = Ui.make(
      'Frame',
      {
        Size: UDim2.fromScale(1, 1),
        BackgroundColor3: Colors.void,
        BackgroundTransparency: 1,
        BorderSizePixel: 0,
        Visible: false,
        Active: true,
      },
      gui,
    );
    this.firstLine = this.buildFirstLine();
    this.storyLine = this.buildStoryLine();
    this.continueButton = this.buildContinueButton();
  }

  private buildFirstLine(): TextLabel {
    const label = Ui.label(
      {
        Size: UDim2.fromScale(0.8, 0.18),
        Position: UDim2.fromScale(0.5, 0.32),
        AnchorPoint: new Vector2(0.5, 0.5),
        FontFace: Fonts.title,
        TextColor3: Colors.deathInk,
        TextTransparency: 1,
      },
      this.background,
    );
    Ui.make('UITextSizeConstraint', { MaxTextSize: FIRST_LINE_MAX_SIZE }, label);
    return label;
  }

  private buildStoryLine(): TextLabel {
    const label = Ui.label(
      {
        Size: UDim2.fromScale(0.72, 0.16),
        Position: UDim2.fromScale(0.5, 0.52),
        AnchorPoint: new Vector2(0.5, 0.5),
        FontFace: Fonts.typewriter,
        TextColor3: Colors.deathInk,
        TextWrapped: true,
      },
      this.background,
    );
    Ui.make('UITextSizeConstraint', { MaxTextSize: STORY_LINE_MAX_SIZE }, label);
    return label;
  }

  private buildContinueButton(): TextButton {
    const button = Ui.button(
      HardStory.continueButton,
      {
        Name: 'Continue',
        Size: UDim2.fromOffset(220, 50),
        Position: UDim2.fromScale(0.5, 0.82),
        AnchorPoint: new Vector2(0.5, 0),
        BackgroundColor3: Colors.rose,
        Modal: true,
        Visible: false,
      },
      this.background,
      () => this.close(this.showToken),
    );
    Ui.glyphHint(button, Enum.KeyCode.Return, Enum.KeyCode.ButtonA);
    Ui.fitToScreen(button);
    return button;
  }

  start() {
    // No se cierra con B: la pantalla dura poco y se puede seguir con el botón
    Ui.registerModal(this.background, { silent: true, onBack: () => {} });
    Remotes.HardSolDeath.onClient(() => this.show());
  }

  private show() {
    this.showToken += 1;
    const token = this.showToken;
    this.firstLine.Text = HardStory.solDeath[0];
    this.firstLine.TextTransparency = 1;
    this.storyLine.Text = '';
    this.storyLine.TextTransparency = 0;
    this.continueButton.Visible = false;
    this.background.BackgroundTransparency = 1;
    this.background.Visible = true;
    Sfx.play('ui.night', { volume: 0.6 });

    const fadeIn = new TweenInfo(FADE_IN_SECONDS);
    TweenService.Create(this.background, fadeIn, { BackgroundTransparency: 1 - Hard.SOL_DEATH_DIM }).Play();
    TweenService.Create(this.firstLine, fadeIn, { TextTransparency: 0 }).Play();

    task.spawn(() => this.typeStory(token));
    task.delay(Hard.SOL_DEATH_CONTINUE_AFTER, () => this.offerContinue(token));
    task.delay(Hard.SOL_DEATH_CLOSE_AFTER, () => this.close(token));
  }

  // Las líneas 2 y 3, una después de la otra.
  private typeStory(token: number) {
    task.wait(FADE_IN_SECONDS + Hard.SOL_DEATH_LINE_PAUSE);
    for (let index = 1; index < HardStory.solDeath.size(); index++) {
      if (token !== this.showToken) {
        return;
      }
      typeOut(this.storyLine, HardStory.solDeath[index]);
      task.wait(Hard.SOL_DEATH_LINE_PAUSE);
    }
  }

  private offerContinue(token: number) {
    if (token !== this.showToken || !this.background.Visible) {
      return;
    }
    this.continueButton.Visible = true;
    Ui.selectFirstButton(this.background);
  }

  private close(token: number) {
    if (token !== this.showToken || !this.background.Visible) {
      return;
    }
    this.showToken += 1; // lo que siga pendiente de esta vez ya no hace nada
    const fadeOut = new TweenInfo(FADE_OUT_SECONDS);
    TweenService.Create(this.background, fadeOut, { BackgroundTransparency: 1 }).Play();
    TweenService.Create(this.firstLine, fadeOut, { TextTransparency: 1 }).Play();
    TweenService.Create(this.storyLine, fadeOut, { TextTransparency: 1 }).Play();
    this.continueButton.Visible = false;
    task.delay(FADE_OUT_SECONDS, () => {
      if (this.showToken === token + 1) {
        this.background.Visible = false;
      }
    });
  }
}

export function startSolDeathUi() {
  new SolDeathScreen().start();
}
