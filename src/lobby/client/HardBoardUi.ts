// Panel de las tablas del modo difícil (tablero de la parada, server/Boards.ts): Hoy, Semana,
// Histórico, Amigos y Puntaje. Pide cada tabla al servidor al abrirla y al cambiar de pestaña.
import * as Ui from 'common/client/ui';
import { Colors, Fonts } from 'common/shared/Theme';
import { type HardTableRow, Remotes } from 'lobby/shared/Remotes';
import { Story } from 'lobby/shared/Story';

const TABS = [
  { id: 'today', label: Story.hardTabs.today },
  { id: 'week', label: Story.hardTabs.week },
  { id: 'all', label: Story.hardTabs.all },
  { id: 'friends', label: Story.hardTabs.friends },
  { id: 'score', label: Story.hardTabs.score },
];
const ROW_HEIGHT = 40;

class HardBoardPanel {
  private readonly panel: Frame;
  private readonly list: ScrollingFrame;
  private currentTab = 'all';
  private readonly tables = new Map<string, HardTableRow[]>(); // lo último que llegó de cada tabla

  constructor() {
    const { frame, body } = Ui.panel(Ui.screenGui('HardBoardUi'), Story.hardPanel, new Vector2(520, 470));
    this.panel = frame;
    this.list = body;
    Ui.listLayout(this.list, 6);
  }

  start() {
    Remotes.OpenHardBoard.onClient(() => {
      this.tables.clear();
      this.list.CanvasPosition = Vector2.zero;
      this.refresh();
      this.panel.Visible = true;
      Remotes.AskHardTable.fireServer(this.currentTab);
    });
    Remotes.HardTable.onClient((kind, rows) => {
      this.tables.set(kind, rows);
      if (this.panel.Visible) {
        this.refresh();
        // Si el servidor ignoró el pedido de la pestaña actual (estaba ocupado), se vuelve a pedir
        if (!this.tables.has(this.currentTab)) {
          Remotes.AskHardTable.fireServer(this.currentTab);
        }
      }
    });
  }

  private refresh() {
    Ui.rebuildKeepingSelection(this.panel, () => {
      Ui.clearList(this.list);
      Ui.tabs(
        this.list,
        this.panel,
        TABS,
        this.currentTab,
        (tab) => {
          this.currentTab = tab;
          this.list.CanvasPosition = Vector2.zero;
          this.refresh();
          if (!this.tables.has(tab)) {
            Remotes.AskHardTable.fireServer(tab);
          }
        },
        0,
      );
      this.showRows();
    });
  }

  // La tabla de la pestaña actual (o el aviso de que todavía no llegó / está vacía).
  private showRows() {
    const rows = this.tables.get(this.currentTab);
    if (rows === undefined) {
      this.addNote(Story.hardLoading);
      return;
    }
    if (rows.size() === 0) {
      this.addNote(Story.hardEmpty);
      return;
    }
    rows.forEach((row, index) => {
      const base =
        this.currentTab === 'score'
          ? Story.hardRowScore(index + 1, row.name, row.value)
          : Story.hardRowNights(index + 1, row.name, row.value);
      Ui.row(this.list, {
        title: row.title !== undefined ? Story.hardRowTitle(base, row.title) : base,
        height: ROW_HEIGHT,
        order: index + 1,
      });
    });
  }

  private addNote(text: string) {
    Ui.label(
      {
        Text: text,
        Size: new UDim2(1, 0, 0, 28),
        LayoutOrder: 1,
        FontFace: Fonts.hand,
        TextColor3: Colors.inkSoft,
      },
      this.list,
    );
  }
}

export function startHardBoardUi() {
  new HardBoardPanel().start();
}
