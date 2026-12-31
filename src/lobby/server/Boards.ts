// Récords en las dos vitrinas de la parada. El panel de difícil conserva sus cinco tablas.
import { Players, Workspace } from '@rbxts/services';
import { HARD_TABLE_KINDS, type HardRow, type HardTableKind, HardTables } from 'common/server/HardTables';
import { Records } from 'common/server/Records';
import { readTitle } from 'common/shared/PlayerTitle';
import { Colors, Fonts } from 'common/shared/Theme';
import { timetable } from 'lobby/shared/appearances/Timetable';
import { type HardTableRow, Remotes } from 'lobby/shared/Remotes';
import { Story } from 'lobby/shared/Story';

const HARD_BOARD_ROWS = 6; // filas del tablero de la pared
const HARD_PANEL_ROWS = 20; // filas de cada tabla del panel
const BOARD_REFRESH_SECONDS = 60; // cada cuánto se repintan los tableros de la pared

function textLabel(
  parent: Instance,
  value: string,
  pos: UDim2,
  size: UDim2,
  color: Color3,
  font: Font,
  scaled = true,
): TextLabel {
  const label = new Instance('TextLabel');
  label.BackgroundTransparency = 1;
  label.Position = pos;
  label.Size = size;
  label.Text = value;
  label.TextColor3 = color;
  label.FontFace = font;
  label.TextScaled = scaled;
  label.TextWrapped = true;
  label.Parent = parent;
  return label;
}

// El texto de una fila con el título de quien aparece (si lo tiene).
function titled(text: string, title: string | undefined): string {
  return title !== undefined ? Story.hardRowTitle(text, title) : text;
}

class LobbyBoards {
  private readonly hardBusy = new Set<Player>(); // jugadores con una tabla dura en camino
  private readonly hardPending = new Map<Player, HardTableKind>(); // el último pedido que llegó mientras tanto

  start() {
    const folder = new Instance('Folder');
    folder.Name = 'Boards';
    folder.Parent = Workspace;
    this.buildRecords(folder);
    this.buildHardBoard(folder);

    Remotes.AskHardTable.onServer((player, kind) => this.onAskHardTable(player, kind));
    Players.PlayerRemoving.Connect((player) => {
      this.hardBusy.delete(player);
      this.hardPending.delete(player);
    });
  }

  private buildRecords(parent: Instance) {
    const [, gui] = timetable(parent, false, Colors.paper);
    textLabel(
      gui,
      Story.recordsTitle,
      UDim2.fromScale(0.05, 0.03),
      UDim2.fromScale(0.9, 0.14),
      Colors.plum,
      Fonts.title,
    );
    const rows = textLabel(
      gui,
      '',
      UDim2.fromScale(0.07, 0.2),
      UDim2.fromScale(0.86, 0.68),
      Colors.ink,
      Fonts.body,
      false,
    );
    rows.TextSize = 22;
    rows.TextYAlignment = Enum.TextYAlignment.Top;
    rows.TextXAlignment = Enum.TextXAlignment.Left;
    textLabel(
      gui,
      Story.recordsSeed,
      UDim2.fromScale(0.05, 0.88),
      UDim2.fromScale(0.9, 0.09),
      Colors.inkSoft,
      Fonts.hand,
    );

    task.spawn(() => {
      while (rows.Parent) {
        const top = Records.top(8);
        if (top.size() === 0) {
          rows.Text = Story.recordsEmpty;
        } else {
          rows.Text = top.map((row, i) => Story.recordsRow(i + 1, row.name, row.nights)).join('\n');
        }
        task.wait(BOARD_REFRESH_SECONDS);
      }
    });
  }

  private buildHardBoard(parent: Instance) {
    const [face, gui] = timetable(parent, true, Colors.night);
    textLabel(
      gui,
      Story.hardBoardTitle,
      UDim2.fromScale(0.05, 0.03),
      UDim2.fromScale(0.9, 0.14),
      Colors.pink,
      Fonts.title,
    );
    textLabel(
      gui,
      Story.hardBoardSubtitle,
      UDim2.fromScale(0.05, 0.16),
      UDim2.fromScale(0.9, 0.08),
      Colors.lavender,
      Fonts.hand,
    );
    const rows = textLabel(
      gui,
      '',
      UDim2.fromScale(0.07, 0.26),
      UDim2.fromScale(0.86, 0.68),
      Colors.paper,
      Fonts.body,
      false,
    );
    rows.TextSize = 22;
    rows.TextYAlignment = Enum.TextYAlignment.Top;
    rows.TextXAlignment = Enum.TextXAlignment.Left;

    task.spawn(() => {
      while (rows.Parent) {
        const top = this.toWireRows(HardTables.top('all', HARD_BOARD_ROWS));
        if (top.size() === 0) {
          rows.Text = Story.hardBoardEmpty;
        } else {
          rows.Text = top
            .map((row, i) => titled(Story.hardRowNights(i + 1, row.name, row.value), row.title))
            .join('\n');
        }
        task.wait(BOARD_REFRESH_SECONDS);
      }
    });

    const prompt = new Instance('ProximityPrompt');
    prompt.ActionText = Story.hardBoardAction;
    prompt.ObjectText = Story.hardBoardTitle;
    prompt.RequiresLineOfSight = false;
    prompt.MaxActivationDistance = 8;
    prompt.Parent = face;
    prompt.Triggered.Connect((player) => Remotes.OpenHardBoard.fireClient(player));
  }

  // Una tabla del panel (client/HardBoardUi). El tipo viene del cliente: se valida con la lista.
  // Las tablas están en caché (HardTables), así que pedirlas seguido no gasta DataStore. Mientras
  // llega una respuesta, el último pedido del mismo jugador queda pendiente y se atiende al terminar.
  private onAskHardTable(player: Player, kind: unknown) {
    if (!typeIs(kind, 'string') || !(HARD_TABLE_KINDS as string[]).includes(kind)) {
      return;
    }
    const tableKind = kind as HardTableKind;
    if (this.hardBusy.has(player)) {
      this.hardPending.set(player, tableKind);
      return;
    }
    this.hardBusy.add(player);
    task.spawn(() => {
      const rows = this.readHardTable(player, tableKind);
      this.hardBusy.delete(player);
      if (!player.Parent) {
        return;
      }
      Remotes.HardTable.fireClient(player, tableKind, this.toWireRows(rows));
      const pending = this.hardPending.get(player);
      if (pending !== undefined) {
        this.hardPending.delete(player);
        this.onAskHardTable(player, pending);
      }
    });
  }

  private readHardTable(player: Player, kind: HardTableKind): HardRow[] {
    if (kind === 'friends') {
      return HardTables.friendsTop(player, HARD_PANEL_ROWS);
    }
    return HardTables.top(kind, HARD_PANEL_ROWS);
  }

  // Las filas como van al cliente: con el título de quien está conectado (el título no se guarda en la tabla).
  private toWireRows(rows: HardRow[]): HardTableRow[] {
    return rows.map((row) => {
      const connected = Players.GetPlayerByUserId(row.userId);
      return {
        name: row.name,
        value: row.value,
        title: connected !== undefined ? readTitle(connected) : undefined,
      };
    });
  }
}

export const Boards = new LobbyBoards();
