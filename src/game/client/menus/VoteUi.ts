// Votación de grupo (server/run/Vote): la pregunta, los botones y la cuenta atrás.
// Votar no roba el stick: con mando se vota con la cruceta (← la primera, → la segunda, ↑ ↓
// las demás); con teclado, 1 · 2 · 3 · 4; o con un clic.
import { ContextActionService, Players } from '@rbxts/services';
import { rumble } from 'common/client/Input';
import * as Ui from 'common/client/ui';
import * as Sfx from 'common/shared/Sfx';
import { Colors, Fonts } from 'common/shared/Theme';
import { Remotes, type VoteBallot } from 'game/shared/Remotes';
import { SystemLines } from 'game/shared/story/SystemLines';

// La opción N se vota con VOTE_KEYS[N] (teclado) o VOTE_PADS[N] (cruceta).
const VOTE_KEYS: Enum.KeyCode[] = [Enum.KeyCode.One, Enum.KeyCode.Two, Enum.KeyCode.Three, Enum.KeyCode.Four];
const VOTE_PADS: Enum.KeyCode[] = [
  Enum.KeyCode.DPadLeft,
  Enum.KeyCode.DPadRight,
  Enum.KeyCode.DPadUp,
  Enum.KeyCode.DPadDown,
];
const DEFAULT_SECONDS = 10;
const ACTION_PRIORITY = 2500;

interface OpenVote {
  id: string;
  optionIds: string[];
  buttons: TextButton[];
}

class VoteWindow {
  private readonly card: Frame;
  private readonly question: TextLabel;
  private readonly timer: TextLabel;
  private readonly buttonRow: Frame;
  private readonly status: TextLabel;

  private vote: OpenVote | undefined;
  // Cada votación nueva sube este número: así la cuenta atrás de la anterior se detiene.
  private voteToken = 0;

  constructor() {
    const gui = Ui.screenGui('VoteUi');
    gui.DisplayOrder = 130;

    this.card = Ui.card(
      {
        Size: new UDim2(0.9, 0, 0, 176),
        Position: UDim2.fromScale(0.5, 0.6),
        AnchorPoint: new Vector2(0.5, 0),
        Visible: false,
      },
      gui,
    );
    Ui.make('UISizeConstraint', { MaxSize: new Vector2(540, 176) }, this.card);
    Ui.fitToScreen(this.card);
    this.buildTopBand();

    this.question = Ui.label(
      {
        Size: new UDim2(1, -90, 0, 58),
        Position: UDim2.fromOffset(14, 20),
        TextScaled: false,
        TextSize: 20,
        TextWrapped: true,
        TextXAlignment: Enum.TextXAlignment.Left,
        FontFace: Fonts.bodyBold,
      },
      this.card,
    );
    this.timer = Ui.label(
      {
        Size: UDim2.fromOffset(60, 30),
        Position: new UDim2(1, -72, 0, 22),
        FontFace: Fonts.title,
        TextColor3: Colors.rose,
      },
      this.card,
    );
    this.buttonRow = this.buildButtonRow();
    this.status = Ui.label(
      { Size: new UDim2(1, -24, 0, 20), Position: UDim2.fromOffset(12, 144), TextColor3: Colors.inkSoft },
      this.card,
    );
  }

  // Una tira de color rosa a lavanda arriba de la tarjeta.
  private buildTopBand() {
    const band = Ui.make(
      'Frame',
      {
        Size: new UDim2(1, -14, 0, 8),
        Position: UDim2.fromOffset(7, 7),
        BackgroundColor3: new Color3(1, 1, 1),
      },
      this.card,
    );
    Ui.round(band, 0, 1);
    Ui.make('UIGradient', { Color: new ColorSequence(Colors.pink, Colors.lavender) }, band);
  }

  private buildButtonRow(): Frame {
    const row = Ui.make(
      'Frame',
      { Size: new UDim2(1, -60, 0, 50), Position: UDim2.fromOffset(44, 84), BackgroundTransparency: 1 },
      this.card,
    );
    Ui.make(
      'UIListLayout',
      {
        FillDirection: Enum.FillDirection.Horizontal,
        Padding: new UDim(0, 40),
        HorizontalAlignment: Enum.HorizontalAlignment.Center,
      },
      row,
    );
    return row;
  }

  start() {
    // El servidor manda la boleta para abrir y undefined para cerrar
    Remotes.Vote.onClient((ballot) => {
      this.voteToken += 1;
      this.clearButtons();
      if (!ballot || ballot.options.size() === 0) {
        this.close();
      } else {
        this.open(ballot);
      }
    });
  }

  private clearButtons() {
    for (const child of this.buttonRow.GetChildren()) {
      if (child.IsA('TextButton')) {
        child.Destroy();
      }
    }
  }

  private close() {
    this.card.Visible = false;
    this.vote = undefined;
    ContextActionService.UnbindAction('VoteKeys');
  }

  private open(ballot: VoteBallot) {
    this.question.Text = ballot.question !== '' ? ballot.question : SystemLines.vote.title;
    this.status.Text = '';

    const optionCount = ballot.options.size();
    const buttons = ballot.options.map((option, index) => {
      const button = Ui.button(
        option.label,
        { Size: new UDim2(1 / optionCount, -40, 1, 0), LayoutOrder: index, BackgroundColor3: Colors.pink },
        this.buttonRow,
        () => this.cast(index),
      );
      Ui.glyphHint(button, VOTE_KEYS[index], VOTE_PADS[index]);
      return button;
    });
    this.vote = { id: ballot.id, optionIds: ballot.options.map((option) => option.id), buttons };

    this.card.Visible = true;
    Sfx.play('ui.toast', { volume: 0.5 });
    Ui.popIn(this.card);
    this.bindKeys(optionCount);
    this.countDown(ballot.seconds > 0 ? ballot.seconds : DEFAULT_SECONDS);
  }

  // Solo las teclas de las opciones que hay (con dos opciones, ↑ y ↓ siguen moviendo el menú).
  private bindKeys(optionCount: number) {
    const keys: Enum.KeyCode[] = [];
    for (let i = 0; i < optionCount; i++) {
      if (VOTE_KEYS[i] !== undefined) {
        keys.push(VOTE_KEYS[i]);
      }
      if (VOTE_PADS[i] !== undefined) {
        keys.push(VOTE_PADS[i]);
      }
    }

    ContextActionService.BindActionAtPriority(
      'VoteKeys',
      (_action, state, input) => {
        if (Ui.isModalOpen()) {
          return Enum.ContextActionResult.Pass;
        }
        const keyIndex = VOTE_KEYS.indexOf(input.KeyCode);
        const optionIndex = keyIndex >= 0 ? keyIndex : VOTE_PADS.indexOf(input.KeyCode);
        if (optionIndex < 0 || !this.vote || optionIndex >= this.vote.optionIds.size()) {
          return Enum.ContextActionResult.Pass;
        }
        if (state === Enum.UserInputState.Begin) {
          this.cast(optionIndex);
        }
        return Enum.ContextActionResult.Sink;
      },
      false,
      ACTION_PRIORITY,
      ...keys,
    );
  }

  // Se puede cambiar el voto hasta que termine el tiempo: el elegido queda rosa fuerte.
  private cast(optionIndex: number) {
    const optionId = this.vote?.optionIds[optionIndex];
    if (!this.vote || optionId === undefined) {
      return;
    }
    Remotes.VoteCast.fireServer(this.vote.id, optionId);
    Sfx.play('ui.vote', { volume: 0.6 });
    rumble(0.2, 0.06, false);
    this.status.Text = Players.GetPlayers().size() <= 1 ? SystemLines.vote.votedSolo : SystemLines.vote.voted;

    this.vote.buttons.forEach((button, index) => {
      const isChosen = index === optionIndex;
      button.BackgroundTransparency = isChosen ? 0 : 0.6;
      button.BackgroundColor3 = isChosen ? Colors.rose : Colors.lavender;
    });
  }

  // Los últimos tres segundos hacen tic.
  private countDown(seconds: number) {
    const myToken = this.voteToken;
    task.spawn(() => {
      for (let secondsLeft = seconds; secondsLeft >= 0; secondsLeft--) {
        if (this.voteToken !== myToken) {
          return;
        }
        this.timer.Text = SystemLines.vote.seconds(secondsLeft);
        if (secondsLeft > 0 && secondsLeft <= 3) {
          Sfx.play('ui.tick', { volume: 0.4 });
        }
        task.wait(1);
      }
    });
  }
}

export function startVoteUi() {
  new VoteWindow().start();
}
