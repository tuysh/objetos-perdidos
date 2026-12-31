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

const TABS = DESTINATIONS.map((id) => ({ id, label: Story.modes[id].tab }));
const TICKET = new Vector2(500, 312);
const WITH_MODIFIERS = new Vector2(500, 540);

class TicketWindow {
  private readonly panel: Frame;
  private readonly list: ScrollingFrame;
  private readonly audio = new RoomAudio();
  private mode: Destination = DEFAULT_DESTINATION;
  private achievements: Record<string, true> = {};
  private readonly chosen = new Set<string>();

  constructor() {
    const { frame, body } = Ui.panel(Ui.screenGui('Ticket'), Story.stop, TICKET);
    this.panel = frame;
    this.list = body;
    Ui.listLayout(body, 8);
  }

  start() {
    this.panel.GetPropertyChangedSignal('Visible').Connect(() => this.audio.enter(this.panel.Visible));
    CollectionRemotes.Snapshot.onClient((snapshot) => {
      this.achievements = snapshot.achievements;
      if (this.panel.Visible) {
        this.refresh();
      }
    });
    Remotes.OpenTicket.onClient(() => {
      Ui.waitForFonts();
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
      this.buildDestination();
      Ui.button(
        Story.play,
        {
          Name: 'Play',
          Size: new UDim2(1, -4, 0, 48),
          LayoutOrder: 2,
          BackgroundColor3: Colors.mint,
        },
        this.list,
        () => {
          this.panel.Visible = false;
          Remotes.Depart.fireServer(this.mode, [...this.chosen]);
        },
      );
      if (this.mode === 'dream') {
        return;
      }
      Ui.label(
        {
          Text: `${Story.modifiers}  ·  ${Story.modsMult(recordMultiplierOf(this.chosen))}`,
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

  private buildDestination() {
    const info = Story.modes[this.mode];
    const ticket = Ui.card(
      { Name: 'Destination', Size: new UDim2(1, 0, 0, 114), LayoutOrder: 1, BackgroundColor3: Colors.night },
      this.list,
    );
    // El talón lleva el mismo número que la marquesina, separado por una hilera de perforaciones.
    for (let i = 0; i <= 10; i++) {
      const edge = i === 0 || i === 10;
      const hole = Ui.icon('dot', edge ? 17 : 5, edge ? Colors.paper : Colors.lavender, ticket);
      hole.Position = UDim2.fromScale(0.82, i / 10);
    }
    Ui.label(
      {
        Name: 'Route',
        Text: Story.route,
        Size: UDim2.fromScale(0.14, 0.43),
        Position: UDim2.fromScale(0.84, 0.285),
        FontFace: Fonts.title,
        TextColor3: Colors.butter,
      },
      ticket,
    );
    Ui.label(
      {
        Name: 'Heading',
        Text: info.title,
        Position: UDim2.fromOffset(12, 12),
        Size: new UDim2(0.82, -24, 0, 30),
        FontFace: Fonts.title,
        TextColor3: Colors.butter,
      },
      ticket,
    );
    Ui.label(
      {
        Text: info.desc,
        Position: UDim2.fromOffset(12, 48),
        Size: new UDim2(0.82, -24, 0, 52),
        TextColor3: Colors.paper,
        TextWrapped: true,
      },
      ticket,
    );
  }

  private addModifierRow(modifier: Modifier, order: number) {
    const isUnlocked = this.unlocked(modifier);
    const isChosen = this.chosen.has(modifier.id);
    const achievementName = achievementById.get(modifier.unlockedBy)?.name ?? modifier.unlockedBy;
    Ui.row(this.list, {
      grow: true,
      title: string.format('%s  x%.2f', modifier.name, modifier.recordMultiplier),
      description: isUnlocked ? modifier.desc : Story.modsLocked(achievementName),
      dim: !isUnlocked,
      order,
      action: isUnlocked
        ? {
            text: isChosen ? Story.modsRemove : Story.modsTake,
            color: isChosen ? Colors.pink : Colors.mint,
            name: `mod_${modifier.id}`,
            onClick: () => this.toggle(modifier.id),
          }
        : undefined,
    });
  }

  private toggle(modifierId: string) {
    if (this.chosen.has(modifierId)) {
      this.chosen.delete(modifierId);
    } else {
      this.chosen.add(modifierId);
    }
    this.refresh();
  }
}

export function startTicketUi() {
  new TicketWindow().start();
}
