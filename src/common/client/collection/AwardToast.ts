// El aviso al conseguir algo de la colección (logro, cosa, fragmento o cosmético): una tarjeta
// que baja desde arriba con una estrellita que tiembla. Los fragmentos tienen su propio sonido,
// color y duran más.
import { TweenService } from '@rbxts/services';
import { achievementById, collectibleById, skinById } from 'common/shared/Catalog';
import { CollectionCopy } from 'common/shared/CollectionCopy';
import { type AwardKind, CollectionRemotes } from 'common/shared/CollectionRemotes';
import { fragmentById } from 'common/shared/Fragments';
import * as Sfx from 'common/shared/Sfx';
import { Colors, Fonts } from 'common/shared/Theme';
import { isTenFoot, rumble } from '../Input';
import * as Ui from '../ui';

const SHOWN_Y = isTenFoot() ? 112 : 90; // bajo la tarjeta de la fase
const HIDDEN_POSITION = new UDim2(0.5, 0, 0, -120);
const COPY = CollectionCopy.toast;

export class AwardToast {
  private readonly card: Frame;
  private readonly star: Frame;
  private readonly title: TextLabel;
  private readonly detail: TextLabel;
  // Cada aviso nuevo sube este número: así el que se estaba yendo no esconde el nuevo.
  private showToken = 0;

  constructor(gui: ScreenGui) {
    this.card = Ui.card(
      {
        Size: new UDim2(0.5, 0, 0, 76),
        AnchorPoint: new Vector2(0.5, 0),
        Position: HIDDEN_POSITION,
        Visible: false,
      },
      gui,
    );
    Ui.make('UISizeConstraint', { MaxSize: new Vector2(460, 76), MinSize: new Vector2(240, 76) }, this.card);
    Ui.fitToScreen(this.card);

    this.star = Ui.icon('sparkle', 34, Colors.butter, this.card);
    this.star.Position = new UDim2(0, 32, 0.5, 0);
    this.title = Ui.label(
      {
        Size: new UDim2(1, -72, 0, 26),
        Position: UDim2.fromOffset(60, 8),
        FontFace: Fonts.title,
        TextXAlignment: Enum.TextXAlignment.Left,
        TextColor3: Colors.rose,
      },
      this.card,
    );
    this.detail = Ui.label(
      {
        Size: new UDim2(1, -72, 0, 30),
        Position: UDim2.fromOffset(60, 36),
        TextXAlignment: Enum.TextXAlignment.Left,
        TextColor3: Colors.inkSoft,
      },
      this.card,
    );
  }

  start() {
    CollectionRemotes.Award.onClient((kind, id) => this.onAward(kind, id));
  }

  private onAward(kind: AwardKind, id: string) {
    if (kind === 'achievement') {
      const achievement = achievementById.get(id);
      if (achievement) {
        this.show(COPY.achievement(achievement.name), achievement.desc, false);
      }
    } else if (kind === 'collectible') {
      const collectible = collectibleById.get(id);
      if (collectible) {
        this.show(COPY.collectible(collectible.name), collectible.desc, false);
      }
    } else if (kind === 'fragment') {
      const fragment = fragmentById.get(id);
      if (fragment) {
        this.show(COPY.fragment(fragment.title), fragment.hint, true);
      }
    } else {
      const skin = skinById.get(id);
      if (skin) {
        this.show(COPY.skin(skin.name), COPY.skinHint, false);
      }
    }
  }

  private show(title: string, detail: string, isFragment: boolean) {
    this.showToken += 1;
    const myToken = this.showToken;

    this.title.Text = title;
    this.detail.Text = detail;
    this.card.BackgroundColor3 = isFragment ? Colors.lavender : Colors.paper;
    Ui.tintIcon(this.star, isFragment ? Colors.plum : Colors.warn);
    this.card.Visible = true;
    this.card.Position = HIDDEN_POSITION;

    Sfx.play(isFragment ? 'ui.fragment' : 'ui.achievement', { volume: isFragment ? 0.8 : 0.6 });
    rumble(isFragment ? 0.45 : 0.3, 0.16, isFragment);
    TweenService.Create(this.card, new TweenInfo(0.6, Enum.EasingStyle.Back), {
      Position: new UDim2(0.5, 0, 0, SHOWN_Y),
    }).Play();

    task.spawn(() => this.wiggleStar(myToken));
    task.delay(isFragment ? 6 : 4, () => this.hide(myToken));
  }

  private wiggleStar(myToken: number) {
    for (let i = 0; i < 6; i++) {
      task.wait(0.07);
      if (this.showToken !== myToken) {
        return;
      }
      this.star.Rotation = math.random(-25, 25);
    }
    this.star.Rotation = 0;
  }

  private hide(myToken: number) {
    if (this.showToken !== myToken) {
      return;
    }
    TweenService.Create(this.card, new TweenInfo(0.5), { Position: HIDDEN_POSITION }).Play();
    task.delay(0.5, () => {
      if (this.showToken === myToken) {
        this.card.Visible = false;
      }
    });
  }
}
