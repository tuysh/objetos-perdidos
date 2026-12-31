// Una sola elección al pie de la cama. Hasta confirmar, el billete es local.
// Los modificadores se vuelven a validar al reservar el servidor.
import * as Ui from 'common/client/ui';
import {
  achievementById,
  MODIFIERS,
  type Modifier,
  modifiersFor,
  recordMultiplierOf,
} from 'common/shared/Catalog';
import { CollectionRemotes } from 'common/shared/CollectionRemotes';
import { DEFAULT_DESTINATION, DESTINATIONS, type Destination, isDestination } from 'common/shared/GameMode';
import { Colors, Fonts } from 'common/shared/Theme';
import { Remotes } from 'lobby/shared/Remotes';
import { Story } from 'lobby/shared/Story';
import { RoomAudio } from './RoomAudio';
import { ticketFace } from './TicketFace';

const TABS = DESTINATIONS.map((id) => ({ id, label: Story.modes[id].tab }));
// Límites del papel, botones y perforaciones (no está en el anexo).
const TICKET = new Vector2(520, 348);
const WITH_MODIFIERS = new Vector2(520, 564);
const MAX_FACE = 140;
const MIN_FACE = 68;
const FOOTER_HEIGHT = 64;
const GAP = 8;

class TicketWindow {
  private readonly panel: Frame;
  private readonly list: ScrollingFrame;
  private readonly play: TextButton;
  private readonly multiplier: TextLabel;
  private face?: Frame;
  private bodyHeight?: number;
  private readonly audio = new RoomAudio();
  private mode: Destination = DEFAULT_DESTINATION;
  private achievements: Record<string, true> = {};
  private readonly chosen = new Set<string>();

  constructor() {
    const { frame, body } = Ui.panel(Ui.screenGui('Ticket'), Story.stop, TICKET, { footer: 'Play' });
    this.panel = frame;
    this.list = body;
    const fit = frame.FindFirstChildOfClass('UIScale');
    body.Size = body.Size.sub(UDim2.fromOffset(0, FOOTER_HEIGHT));
    Ui.listLayout(body, GAP);
    body.GetPropertyChangedSignal('AbsoluteSize').Connect(() => {
      this.bodyHeight = body.AbsoluteSize.Y / (fit?.Scale ?? 1);
      if (this.face) this.face.Size = new UDim2(1, 0, 0, this.faceHeight());
    });
    this.play = Ui.button(
      Story.play,
      {
        Name: 'Play',
        AnchorPoint: new Vector2(0.5, 0.5),
        BackgroundColor3: Colors.mint,
        SelectionOrder: -1,
      },
      frame,
      () => {
        if (!this.panel.Visible || Ui.topModal() !== this.panel) return;
        this.panel.Visible = false;
        Remotes.Depart.fireServer(this.mode, [...this.chosen]);
      },
    );
    this.multiplier = Ui.label(
      {
        Name: 'Multiplier',
        AnchorPoint: new Vector2(1, 0.5),
        Position: new UDim2(1, -18, 1, -38),
        Size: new UDim2(0.32, -14, 0, 42),
        TextWrapped: true,
        FontFace: Fonts.bodyBold,
        TextColor3: Colors.plum,
        BackgroundColor3: Colors.butter,
        BackgroundTransparency: 0,
        BorderSizePixel: 0,
      },
      frame,
    );
    Ui.round(this.multiplier, 10);
    Ui.padding(this.multiplier, 5);
    Ui.make('UITextSizeConstraint', { MaxTextSize: 18 }, this.multiplier);
  }

  start() {
    this.panel.GetPropertyChangedSignal('Visible').Connect(() => this.audio.enter(this.panel.Visible));
    CollectionRemotes.Snapshot.onClient((snapshot) => {
      this.achievements = snapshot.achievements;
      if (this.panel.Visible && this.mode === 'normal') {
        this.refresh();
      }
    });
    Remotes.OpenTicket.onClient(() => {
      Ui.waitForFonts();
      if (this.panel.Visible) return;
      this.refresh();
      this.list.CanvasPosition = Vector2.zero;
      this.panel.Visible = true;
    });
  }

  private selectMode(id: string) {
    if (!isDestination(id) || id === this.mode) {
      return;
    }
    this.mode = id;
    this.list.CanvasPosition = Vector2.zero;
    this.refresh();
  }

  private unlocked(modifier: Modifier) {
    return this.mode === 'hard' || this.achievements[modifier.unlockedBy] === true;
  }

  private faceHeight() {
    const tabs = this.list.FindFirstChild('Tabs');
    if (!tabs?.IsA('Frame') || !this.bodyHeight) return MAX_FACE;
    const room = this.bodyHeight - tabs.Size.Y.Offset - GAP - 12;
    return math.clamp(math.floor(room + 0.5), MIN_FACE, MAX_FACE);
  }

  private refresh() {
    // Si se cambia de modo solo se conservan las opciones válidas para el nuevo destino.
    for (const modifier of MODIFIERS) {
      if (this.mode === 'dream' || !modifier.modes.includes(this.mode) || !this.unlocked(modifier)) {
        this.chosen.delete(modifier.id);
      }
    }
    const constraint = this.panel.FindFirstChildOfClass('UISizeConstraint');
    if (constraint) {
      constraint.MaxSize = this.mode === 'dream' ? TICKET : WITH_MODIFIERS;
    }
    Ui.rebuildKeepingSelection(this.panel, () => {
      Ui.clearList(this.list);
      Ui.tabs(this.list, this.panel, TABS, this.mode, (id) => this.selectMode(id));
      this.face = ticketFace(this.list, this.mode, this.faceHeight());
      this.updateFooter();
      if (this.mode === 'dream') {
        return;
      }
      Ui.label(
        {
          Text: Story.modifiers,
          Size: new UDim2(1, 0, 0, 28),
          LayoutOrder: 3,
          FontFace: Fonts.title,
          TextColor3: Colors.plum,
        },
        this.list,
      );
      modifiersFor(this.mode).forEach((modifier, index) => {
        this.addModifierRow(modifier, 4 + index);
      });
    });
  }

  private updateFooter() {
    const chapter = this.mode === 'dream';
    this.play.Position = new UDim2(chapter ? 0.5 : 0.34, 0, 1, -38);
    this.play.Size = new UDim2(chapter ? 1 : 0.68, -38, 0, 50);
    this.multiplier.Visible = !chapter;
    this.multiplier.Text = Story.modsMult(recordMultiplierOf(this.chosen));
  }

  private addModifierRow(modifier: Modifier, order: number) {
    const isUnlocked = this.unlocked(modifier);
    const achievementName = achievementById.get(modifier.unlockedBy)?.name ?? modifier.unlockedBy;
    const row = Ui.row(this.list, {
      grow: true,
      title: string.format('%s  x%.2f', modifier.name, modifier.recordMultiplier),
      description: isUnlocked ? modifier.desc : Story.modsLocked(achievementName),
      dim: !isUnlocked,
      order,
      action: isUnlocked
        ? {
            text: Story.modsTake,
            name: `mod_${modifier.id}`,
            onClick: () => {
              if (!this.panel.Visible || !row.Parent || Ui.topModal() !== this.panel) return;
              if (this.chosen.has(modifier.id)) {
                this.chosen.delete(modifier.id);
              } else {
                this.chosen.add(modifier.id);
              }
              this.paintChoice(row, modifier.id);
              this.updateFooter();
            },
          }
        : undefined,
    });
    if (isUnlocked) this.paintChoice(row, modifier.id);
  }

  // Al tocar una opción se conserva la fila, la selección y la posición de lectura.
  private paintChoice(row: GuiObject, modifierId: string) {
    const action = row.FindFirstChildOfClass('TextButton');
    if (!action) return;
    const chosen = this.chosen.has(modifierId);
    action.Text = chosen ? Story.modsRemove : Story.modsTake;
    action.BackgroundColor3 = chosen ? Colors.pink : Colors.mint;
    row.BackgroundColor3 = chosen ? Colors.mint.Lerp(Colors.paper, 0.5) : Colors.paper;
  }
}

export function startTicketUi() {
  new TicketWindow().start();
}
