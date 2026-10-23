// Votación de grupo (server/Vote): la pregunta, los botones y la cuenta atrás.
// Votar no roba el stick: con mando se vota con la cruceta (← la primera, → la segunda, ↑ ↓
// las demás); con teclado, 1 · 2 · 3 · 4; o con un clic.
import { ContextActionService, TweenService } from '@rbxts/services';
import { rumble } from 'common/client/Input';
import * as Ui from 'common/client/ui';
import * as Sfx from 'common/shared/Sfx';
import { Colors, Fonts } from 'common/shared/Theme';
import { Remotes } from 'game/shared/Remotes';
import { SystemLines } from 'game/shared/story/SystemLines';

const VOTE_KEYS: Enum.KeyCode[] = [
  Enum.KeyCode.One,
  Enum.KeyCode.Two,
  Enum.KeyCode.Three,
  Enum.KeyCode.Four,
];
const VOTE_PADS: Enum.KeyCode[] = [
  Enum.KeyCode.DPadLeft,
  Enum.KeyCode.DPadRight,
  Enum.KeyCode.DPadUp,
  Enum.KeyCode.DPadDown,
];

interface ActiveOption {
  id: string;
  label: string;
  button: TextButton;
}

interface ActiveVote {
  id: string;
  options: ActiveOption[];
}

export function startVoteUi() {
  const gui = Ui.screenGui('VoteUi');
  gui.DisplayOrder = 130;

  const frame = Ui.card(
    {
      Size: new UDim2(0.9, 0, 0, 176),
      Position: UDim2.fromScale(0.5, 0.6),
      AnchorPoint: new Vector2(0.5, 0),
      Visible: false,
    },
    gui,
  );
  Ui.make(
    'UISizeConstraint',
    {
      MaxSize: new Vector2(540, 176),
    },
    frame,
  );
  Ui.fitToScreen(frame);

  const band = Ui.make(
    'Frame',
    {
      Size: new UDim2(1, -14, 0, 8),
      Position: UDim2.fromOffset(7, 7),
      BackgroundColor3: new Color3(1, 1, 1),
    },
    frame,
  );
  Ui.round(band, 0, 1);
  Ui.make(
    'UIGradient',
    {
      Color: new ColorSequence(Colors.pink, Colors.lavender),
    },
    band,
  );

  const questionLabel = Ui.label(
    {
      Size: new UDim2(1, -90, 0, 58),
      Position: UDim2.fromOffset(14, 20),
      TextScaled: false,
      TextSize: 20,
      TextWrapped: true,
      TextXAlignment: Enum.TextXAlignment.Left,
      FontFace: Fonts.bodyBold,
    },
    frame,
  );

  const timerLabel = Ui.label(
    {
      Size: UDim2.fromOffset(60, 30),
      Position: new UDim2(1, -72, 0, 22),
      FontFace: Fonts.title,
      TextColor3: Colors.rose,
    },
    frame,
  );

  const buttonsContainer = Ui.make(
    'Frame',
    {
      Size: new UDim2(1, -60, 0, 50),
      Position: UDim2.fromOffset(44, 84),
      BackgroundTransparency: 1,
    },
    frame,
  );
  Ui.make(
    'UIListLayout',
    {
      FillDirection: Enum.FillDirection.Horizontal,
      Padding: new UDim(0, 40),
      HorizontalAlignment: Enum.HorizontalAlignment.Center,
    },
    buttonsContainer,
  );

  const statusLabel = Ui.label(
    {
      Size: new UDim2(1, -24, 0, 20),
      Position: UDim2.fromOffset(12, 144),
      TextColor3: Colors.inkSoft,
    },
    frame,
  );

  let token = 0;
  let currentVote: ActiveVote | undefined;

  const castVote = (optionIndex: number) => {
    const option = currentVote?.options[optionIndex];
    if (!currentVote || !option) {
      return;
    }

    Remotes.VoteCast.fireServer(currentVote.id, option.id);
    Sfx.play('ui.vote', {
      volume: 0.6,
    });
    rumble(0.2, 0.06, false);
    statusLabel.Text = SystemLines.vote.voted;

    currentVote.options.forEach((item, index) => {
      item.button.BackgroundTransparency = index === optionIndex ? 0 : 0.6;
      item.button.BackgroundColor3 =
        index === optionIndex ? Colors.rose : Colors.lavender;
    });
  };

  Remotes.Vote.onClient((ballot) => {
    token += 1;
    const currentToken = token;

    for (const child of buttonsContainer.GetChildren()) {
      if (child.IsA('TextButton')) {
        child.Destroy();
      }
    }

    if (!ballot || ballot.options.size() === 0) {
      frame.Visible = false;
      currentVote = undefined;
      ContextActionService.UnbindAction('VoteKeys');
      return;
    }

    currentVote = {
      id: ballot.id,
      options: [],
    };
    questionLabel.Text =
      ballot.question !== '' ? ballot.question : SystemLines.vote.title;
    statusLabel.Text = '';

    const count = ballot.options.size();
    ballot.options.forEach((option, i) => {
      const voteButton = Ui.button(
        option.label,
        {
          Size: new UDim2(1 / count, -40, 1, 0),
          LayoutOrder: i,
          BackgroundColor3: Colors.pink,
        },
        buttonsContainer,
        () => {
          return castVote(i);
        },
      );
      Ui.glyphHint(voteButton, VOTE_KEYS[i], VOTE_PADS[i]);
      currentVote!.options.push({
        id: option.id,
        label: option.label,
        button: voteButton,
      });
    });

    frame.Visible = true;
    Sfx.play('ui.toast', {
      volume: 0.5,
    });

    const fit = frame.FindFirstChild('Fit');
    if (fit && fit.IsA('UIScale')) {
      const targetScale = Ui.screenScale();
      fit.Scale = targetScale * 0.9;
      TweenService.Create(fit, new TweenInfo(0.2, Enum.EasingStyle.Back), {
        Scale: targetScale,
      }).Play();
    }

    const boundKeys: Enum.KeyCode[] = [];
    for (let i = 0; i < currentVote.options.size(); i++) {
      if (VOTE_KEYS[i] !== undefined) {
        boundKeys.push(VOTE_KEYS[i]);
      }
      if (VOTE_PADS[i] !== undefined) {
        boundKeys.push(VOTE_PADS[i]);
      }
    }

    ContextActionService.BindActionAtPriority(
      'VoteKeys',
      (_action, state, input) => {
        if (Ui.isModalOpen()) {
          return Enum.ContextActionResult.Pass;
        }
        const keyIndex = VOTE_KEYS.indexOf(input.KeyCode);
        const padIndex = VOTE_PADS.indexOf(input.KeyCode);
        const index = keyIndex >= 0 ? keyIndex : padIndex;
        if (index < 0 || !currentVote || index >= currentVote.options.size()) {
          return Enum.ContextActionResult.Pass;
        }
        if (state === Enum.UserInputState.Begin) {
          castVote(index);
        }
        return Enum.ContextActionResult.Sink;
      },
      false,
      2500,
      ...boundKeys,
    );

    const seconds = ballot.seconds > 0 ? ballot.seconds : 10;
    task.spawn(() => {
      for (let t = seconds; t >= 0; t--) {
        if (token !== currentToken) {
          return;
        }
        timerLabel.Text = SystemLines.vote.seconds(t);
        if (t <= 3 && t > 0) {
          Sfx.play('ui.tick', {
            volume: 0.4,
          });
        }
        task.wait(1);
      }
    });
  });
}
