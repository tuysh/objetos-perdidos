import { Players, UserInputService } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import { Colors } from 'common/shared/Theme';
import { DREAM, LOST_ITEMS } from 'game/shared/Config';
import {
  type AlbumData,
  type Company,
  developed,
  hasNegative,
  hasPending,
  hasPhoto,
  type SideRoom,
} from 'game/shared/dream/Album';
import type { Pair, SceneId } from 'game/shared/dream/Map';
import { Remotes } from 'game/shared/Remotes';
import {
  chartText,
  album as copy,
  countLabel,
  familyDoor,
  hint,
  lines,
  localCamera,
  noteFor,
  places,
  signed,
} from 'game/shared/story/Dream';
import { wings } from 'game/shared/story/Vigil';
import { audio } from './AudioPage';
import type { Film } from './Film';
import type { Mix } from './Mix';
import { negativesPage, signals, type VisitorLabel } from './Negatives';
import { chart, photo } from './Pages';
import type { SoundHints } from './SoundHints';

const tabs = [
  { id: 'photo', label: copy.photo },
  { id: 'chart', label: copy.chart },
  { id: 'items', label: copy.items },
  { id: 'audio', label: copy.audio },
];
const fullTabs = [...tabs, { id: 'memory', label: copy.memoryTab }];

function caption(data: AlbumData, room: SceneId) {
  if (!data.flags.HallCorner && !data.flags.PoolCorner) {
    return copy.empty;
  }
  if (!hasPhoto(data.flags)) {
    return copy.half;
  }
  if (room === 'Bedroom') {
    return copy.home;
  }
  return data.found.Foto ? copy.copy : copy.whole;
}

// Las notas se leen en el orden en que Sol recibió las cosas, incluso si llegaron varias de golpe.
function objects(body: ScrollingFrame, data: AlbumData, counter: string) {
  const warning = data.count >= DREAM.total - 1;
  const pending = hasPending(data) ? copy.pending : undefined;
  Ui.row(body, {
    grow: true,
    title: counter,
    description: warning ? lines.Count : pending,
    height: warning ? 105 : 77,
    order: 1,
  });
  LOST_ITEMS.forEach((item, i) => {
    const held = data.found[item.id];
    const index = data.delivered[item.id];
    const available = held ? copy.held : copy.missing;
    Ui.row(body, {
      grow: true,
      title: held ? signed(item.name, data.credits[item.id]) : copy.unknown,
      description: index !== undefined ? `${copy.returned} · ${index}\n${noteFor(index) ?? ''}` : available,
      dim: !held,
      order: 2 + (index ?? DREAM.total + i + 1),
      height: index !== undefined ? 90 : 62,
    });
  });
}

export class Album {
  private room: SceneId = 'Field';
  private data?: AlbumData;
  private tab = 'photo';
  private pinned?: SideRoom;
  private company: Company = {};
  private readonly visits = new Map<TextLabel, (company: Company) => string>();
  private family?: TextButton;
  private inspected = false;
  private seam?: Pair;
  private readonly hud: Frame;
  private readonly button: TextButton;
  private readonly panel: Frame;
  private readonly body: ScrollingFrame;

  constructor(
    gui: ScreenGui,
    private readonly mix: Mix,
    private readonly hints: SoundHints,
    private readonly film: Film,
    private readonly onOpen: () => void,
  ) {
    this.hud = Ui.make(
      'Frame',
      {
        Size: UDim2.fromOffset(114, 40),
        Position: new UDim2(1, -16, 0, 13),
        AnchorPoint: new Vector2(1, 0),
        BackgroundTransparency: 1,
      },
      gui,
    );
    Ui.fitToScreen(this.hud);
    this.button = Ui.button(
      copy.name,
      {
        Size: UDim2.fromScale(1, 1),
        BackgroundColor3: Colors.paper,
        Selectable: false,
      },
      this.hud,
      () => this.toggle(),
    );
    Ui.glyphHint(this.button, Enum.KeyCode.C, Enum.KeyCode.DPadUp);
    const { frame, body } = Ui.panel(gui, copy.title, new Vector2(512, 558));
    this.panel = frame;
    this.body = body;
    Ui.listLayout(body, 9);
    frame.GetPropertyChangedSignal('Visible').Connect(() => {
      if (!frame.Visible) {
        this.family = undefined;
        this.visits.clear();
        Ui.clearList(body);
      }
    });
    UserInputService.InputBegan.Connect((key, processed) => {
      if (processed || UserInputService.GetFocusedTextBox()) {
        return;
      }
      if (key.KeyCode === Enum.KeyCode.C || (key.KeyCode === Enum.KeyCode.DPadUp && !this.panel.Visible)) {
        this.toggle();
      }
    });
  }

  chosen() {
    return this.pinned;
  }

  waiting() {
    return this.pinned ? (this.company[this.pinned]?.size() ?? 0) : 0;
  }

  inBedroom() {
    return this.company.Bedroom?.size() ?? 0;
  }

  rememberNinth() {
    this.inspected = true;
  }

  sawNinth() {
    return this.inspected;
  }

  // Cambiar la invitación sin destruir el botón que alguien puede estar pulsando.
  private invite() {
    if (this.family) {
      const others = this.inBedroom();
      this.family.Text = familyDoor(others);
      this.family.Size = new UDim2(1, 0, 0, others > 0 ? 64 : 44);
    }
  }

  setCompany(company: Company) {
    this.company = {};
    for (const [room, names] of pairs(company)) {
      if (names) {
        this.company[room] = names.filter((name) => name !== Players.LocalPlayer.Name);
      }
    }
    this.invite();
    for (const [label, describe] of this.visits) {
      const text = describe(this.company);
      if (label.Text !== text) {
        label.Text = text;
      }
    }
  }

  isOpen() {
    return this.panel.Visible;
  }

  setRoom(room: SceneId, from?: SceneId) {
    this.room = room;
    this.panel.Visible = false;
    if (from && from !== 'Bedroom' && room !== 'Bedroom' && !this.seam) {
      this.seam = [from, room];
      return true;
    }
    return false;
  }

  setData(data: AlbumData) {
    this.data = data;
    if (this.pinned && !data.flags[`Print${this.pinned}`]) {
      this.pinned = undefined;
    }
    this.button.BackgroundColor3 = hasPhoto(data.flags) && !data.found.Foto ? Colors.butter : Colors.paper;
    if (this.panel.Visible) {
      this.draw(data);
    }
  }

  hide(busy: boolean) {
    this.hud.Visible = !busy;
    if (busy) {
      this.panel.Visible = false;
    }
  }

  private toggle() {
    if (!this.data || !this.hud.Visible) {
      return;
    }
    if (this.panel.Visible) {
      this.panel.Visible = false;
    } else if (!Ui.isModalOpen()) {
      this.tab = 'photo';
      this.body.CanvasPosition = Vector2.zero;
      this.draw(this.data);
      this.onOpen();
      this.panel.Visible = true;
    }
  }

  // En Caminos, un cambio de compañía solo afecta a las firmas de visita.
  // Dejar montados el plano, los ocho visores y el botón bajo el dedo.
  private paths(data: AlbumData) {
    const body = this.body;
    chart(body, data, this.room, this.seam);
    const visitors: VisitorLabel = (describe) => ({
      description: describe(this.company),
      onDescription: (label) => {
        this.visits.set(label, describe);
      },
    });
    const thread =
      this.seam && !data.flags.Memory
        ? string.format(copy.seam, places[this.seam[0]], places[this.seam[1]])
        : undefined;
    negativesPage(body, data, visitors, this.pinned, (chosen) => {
      if (this.data && (!chosen || this.data.flags[`Print${chosen}`])) {
        this.pinned = chosen;
        this.draw(this.data);
      }
    });
    Ui.row(body, {
      grow: true,
      title: copy.chart,
      ...visitors((company) => {
        const route = chartText(data, company);
        return thread ? `${thread}\n${route}` : route;
      }),
      height: 91,
      order: 2,
    });
  }

  private draw(data: AlbumData) {
    const body = this.body;
    this.family = undefined;
    this.visits.clear();
    const counter = countLabel(data);
    Ui.rebuildKeepingSelection(this.panel, () => {
      Ui.clearList(body);
      Ui.tabs(body, this.panel, data.flags.Memory ? fullTabs : tabs, this.tab, (id) => {
        this.tab = id;
        body.CanvasPosition = Vector2.zero;
        if (this.data) {
          this.draw(this.data);
        }
      });
      if (this.tab === 'audio') {
        audio(body, this.mix, this.hints, this.film);
        return;
      }
      if (this.tab === 'photo') {
        if (hasPhoto(data.flags) && this.room !== 'Bedroom') {
          this.family = Ui.button(
            copy.door,
            {
              Name: 'Enter',
              Size: new UDim2(1, 0, 0, 44),
              LayoutOrder: 2,
              BackgroundColor3: Colors.mint,
              SelectionOrder: -1,
            },
            body,
            () => {
              this.panel.Visible = false;
              Remotes.DreamIntent.fireServer('Photo');
            },
          );
          this.invite();
        }
        const extra = hasPhoto(data.flags) && developed(data.flags) && !this.inspected;
        photo(body, data, extra ? 'extra' : 'family');
        signals(body, data, this.inspected);
        const { HallCorner: a, PoolCorner: b } = data.credits;
        const names = a && b ? string.format(a === b ? copy.corner : copy.corners, a, b) : undefined;
        Ui.row(body, {
          grow: true,
          title: signed(copy.photo, names ? undefined : (a ?? b)),
          description: names ? `${caption(data, this.room)}\n${names}` : caption(data, this.room),
          height: 85,
          order: 4,
        });
      } else if (this.tab === 'memory') {
        photo(body, data, 'memory');
        Ui.row(body, { grow: true, title: copy.memory, description: lines.Memory, height: 87, order: 3 });
      } else if (this.tab === 'chart') {
        this.paths(data);
      } else {
        objects(body, data, counter);
      }
      if (this.tab === 'photo' || data.count < DREAM.total) {
        const tips = [hint(this.room, data)];
        const cameraTip = localCamera(this.room, data);
        if (cameraTip) {
          tips.push(cameraTip);
        }
        if (this.tab === 'photo') {
          if (this.room === 'Field' && hasNegative(data.flags)) {
            tips.push(this.pinned ? string.format(wings.hanging, places[this.pinned]) : wings.firstShot);
          }
          tips.push(counter);
        }
        Ui.row(body, {
          grow: true,
          title: places[this.room],
          description: tips.join('\n'),
          height: 88,
          order: this.tab === 'photo' ? 1 : 20,
        });
      }
    });
  }
}
