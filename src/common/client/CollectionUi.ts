// Lo que se guarda entre partidas, a la vista (los dos places): el panel con pestañas Álbum (los
// fragmentos), Logros, Cosas, Cosméticos y Récords, y el aviso al conseguir algo
// (collection/AwardToast.ts). El álbum muestra los fragmentos que faltan en silueta, con su pista;
// nunca dice para qué sirven.
//   Abrir y cerrar: el botón · C · ↑ en la cruceta del mando. Pestañas: LB / RB.
// En el juego, la mesa de Sol abre el álbum (collectionUi.open("fragments")).
import { ContextActionService } from '@rbxts/services';
import {
  ACHIEVEMENTS,
  achievementById,
  COLLECTIBLES,
  modifiersFor,
  SKINS,
  SKIN_SLOTS,
} from 'common/shared/Catalog';
import { CollectionCopy } from 'common/shared/CollectionCopy';
import { CollectionRemotes, type CollectionSnapshot } from 'common/shared/CollectionRemotes';
import { FRAGMENT_GROUPS, FRAGMENTS } from 'common/shared/Fragments';
import { Colors, Fonts } from 'common/shared/Theme';
import { AwardToast } from './collection/AwardToast';
import { inputMode, isTenFoot } from './Input';
import * as Ui from './ui';

type OpenPosition = (area: Vector2) => {
  top: number;
  right: number;
  width: number;
  height: number;
  compact: boolean;
};

type TabId = 'fragments' | 'achievements' | 'collectibles' | 'skins' | 'records';

const COPY = CollectionCopy;
const TABS: { id: TabId; label: string }[] = [
  { id: 'fragments', label: COPY.tabs.fragments },
  { id: 'achievements', label: COPY.tabs.achievements },
  { id: 'collectibles', label: COPY.tabs.collectibles },
  { id: 'skins', label: COPY.tabs.skins },
  { id: 'records', label: COPY.tabs.records },
];
const FRAGMENT_ROW_HEIGHT = 84;

function countKeys(set: object): number {
  let count = 0;
  for (const _ of pairs(set)) {
    count++;
  }
  return count;
}

class CollectionUi {
  private data: CollectionSnapshot = {
    achievements: {},
    collectibles: {},
    fragments: {},
    skins: {},
    requests: {},
    counters: {},
    records: {},
    equipped: {},
  };
  private panel?: Ui.Panel;
  private currentTab: TabId = 'fragments';
  private nextLayoutOrder = 0;

  start(position?: OpenPosition) {
    // Zona segura (no overlay): el botón y el panel no deben quedar bajo el notch
    const gui = Ui.screenGui('CollectionUi');
    gui.DisplayOrder = 20;
    new AwardToast(gui).start();
    this.panel = Ui.panel(gui, COPY.panelTitle, new Vector2(580, 560));
    Ui.listLayout(this.panel.body);

    CollectionRemotes.Snapshot.onClient((snapshot) => {
      this.data = snapshot;
      if (this.panel?.frame.Visible) {
        this.refresh();
      }
    });
    this.refresh();

    this.buildOpenButton(gui, position);
    this.bindKeys();
  }

  // Arriba a la derecha, bajo la vida: lejos del joystick y del botón de saltar en móvil.
  private buildOpenButton(gui: ScreenGui, position?: OpenPosition) {
    const button = Ui.button(
      COPY.openButton,
      {
        Name: 'OpenCollection',
        AnchorPoint: new Vector2(1, 0),
        BackgroundColor3: Colors.lavender,
      },
      gui,
      () => this.toggle(),
    );
    const book = Ui.icon('book', 26, Colors.plum, button);
    book.Position = UDim2.fromScale(0.5, 0.5);
    const hint = Ui.make('Frame', { Size: UDim2.fromScale(1, 1), BackgroundTransparency: 1 }, button);
    Ui.glyph(
      Enum.KeyCode.C,
      Enum.KeyCode.DPadUp,
      { Size: UDim2.fromOffset(0, 24), Position: new UDim2(0, -8, 0.5, 0), AnchorPoint: new Vector2(1, 0.5) },
      hint,
    );
    Ui.watchArea(gui, (area) => {
      const layout = position?.(area);
      const compact = layout?.compact ?? false;
      const scale = Ui.screenScale();
      const top = layout?.top ?? (isTenFoot() ? 102 : 82);
      const edge = layout?.right ?? (isTenFoot() ? 24 : 10);
      const width = layout?.width ?? math.max(104, math.round(130 * scale));
      const height = layout?.height ?? math.max(inputMode() === 'touch' ? 46 : 32, math.round(38 * scale));
      button.Size = UDim2.fromOffset(width, height);
      button.Position = new UDim2(1, -edge, 0, top);
      button.Text = compact ? '' : COPY.openButton;
      book.Visible = compact;
      hint.Visible = !compact;
    });
  }

  // C abre y cierra; ↑ en la cruceta solo abre (dentro de otro panel, la cruceta navega).
  private bindKeys() {
    ContextActionService.BindAction(
      'ToggleCollection',
      (_action, state, input) => {
        if (state !== Enum.UserInputState.Begin) {
          return Enum.ContextActionResult.Pass;
        }
        if (input.KeyCode !== Enum.KeyCode.DPadUp) {
          this.toggle();
          return Enum.ContextActionResult.Sink;
        }
        if (Ui.isModalOpen()) {
          return Enum.ContextActionResult.Pass;
        }
        this.open();
        return Enum.ContextActionResult.Sink;
      },
      false,
      Enum.KeyCode.C,
      Enum.KeyCode.DPadUp,
    );
  }

  open(tab?: TabId) {
    if (!this.panel) {
      return;
    }
    if (tab) {
      this.currentTab = tab;
    }
    this.refresh();
    this.panel.body.CanvasPosition = Vector2.zero;
    this.panel.frame.Visible = true;
  }

  private toggle() {
    if (this.panel?.frame.Visible) {
      this.panel.frame.Visible = false;
    } else {
      this.open();
    }
  }

  // ---------- El panel ----------

  private refresh() {
    const panel = this.panel;
    if (!panel) {
      return;
    }
    Ui.rebuildKeepingSelection(panel.frame, () => {
      Ui.clearList(panel.body);
      this.nextLayoutOrder = 0;
      Ui.tabs(
        panel.body,
        panel.frame,
        TABS,
        this.currentTab,
        (tab) => {
          this.currentTab = tab as TabId;
          panel.body.CanvasPosition = Vector2.zero;
          this.refresh();
        },
        this.takeLayoutOrder(),
      );
      if (this.currentTab === 'fragments') {
        this.showFragments();
      } else if (this.currentTab === 'achievements') {
        this.showAchievements();
      } else if (this.currentTab === 'collectibles') {
        this.showCollectibles();
      } else if (this.currentTab === 'skins') {
        this.showSkins();
      } else {
        this.showRecords();
      }
    });
  }

  private takeLayoutOrder(): number {
    this.nextLayoutOrder += 1;
    return this.nextLayoutOrder;
  }

  private addHeader(text: string) {
    Ui.listHeader(this.panel!.body, text, this.takeLayoutOrder(), Colors.rose, Fonts.title);
  }

  // Lo que no tienes sale apagado.
  private addRow(
    title: string,
    description: string,
    owned: boolean,
    height?: number,
    action?: Ui.RowOptions['action'],
  ) {
    Ui.row(this.panel!.body, {
      title,
      description,
      dim: !owned,
      height,
      order: this.takeLayoutOrder(),
      action: action ? { ...action, color: Colors.pink } : undefined,
    });
  }

  // ---------- Pestañas ----------

  // Por grupos; los que faltan, en silueta: solo su pista.
  private showFragments() {
    this.addHeader(COPY.fragmentsCount(countKeys(this.data.fragments), FRAGMENTS.size()));
    for (const group of FRAGMENT_GROUPS) {
      this.addHeader(group);
      for (const fragment of FRAGMENTS.filter((candidate) => candidate.group === group)) {
        if (this.data.fragments[fragment.id]) {
          this.addRow(fragment.title, fragment.text, true, FRAGMENT_ROW_HEIGHT);
        } else {
          this.addRow(COPY.unknownName, fragment.hint, false);
        }
      }
    }
  }

  private showAchievements() {
    // Los logros del modo difícil no existen para quien no los ha ganado: el álbum normal no cambia.
    const visible = ACHIEVEMENTS.filter(
      (achievement) => !achievement.hardOnly || this.data.achievements[achievement.id] === true,
    );
    this.addHeader(COPY.achievementsCount(countKeys(this.data.achievements), visible.size()));
    for (const achievement of visible) {
      const owned = this.data.achievements[achievement.id] === true;
      this.addRow(
        owned ? achievement.name : COPY.unknownName,
        owned ? achievement.desc : COPY.unknownDescription,
        owned,
      );
    }

    // Cada modificador se desbloquea con un logro (solo los del modo normal: los duros no se desbloquean)
    this.addHeader(COPY.modifiersHeader);
    for (const modifier of modifiersFor('normal')) {
      const unlocked = this.data.achievements[modifier.unlockedBy] === true;
      const achievementName = achievementById.get(modifier.unlockedBy)?.name ?? modifier.unlockedBy;
      this.addRow(
        COPY.modifierName(modifier.name, modifier.recordMultiplier),
        unlocked ? modifier.desc : COPY.modifierLocked(achievementName),
        unlocked,
      );
    }
  }

  private showCollectibles() {
    this.addHeader(COPY.collectiblesCount(countKeys(this.data.collectibles), COLLECTIBLES.size()));
    for (const collectible of COLLECTIBLES) {
      const owned = this.data.collectibles[collectible.id] === true;
      this.addRow(
        owned ? collectible.name : COPY.unknownName,
        owned ? collectible.desc : COPY.unknownDescription,
        owned,
      );
    }
  }

  // Por ranura; los que tienes se ponen o se quitan con su botón.
  private showSkins() {
    for (const slot of SKIN_SLOTS) {
      this.addHeader(COPY.slots[slot]);
      for (const skin of SKINS.filter((candidate) => candidate.slot === slot)) {
        const owned = this.data.skins[skin.id] === true;
        if (!owned) {
          this.addRow(skin.name, skin.howToUnlock, false);
          continue;
        }
        const wearing = this.data.equipped[slot] === skin.id;
        this.addRow(skin.name, wearing ? COPY.skinWearing : COPY.skinUnlocked, true, undefined, {
          text: wearing ? COPY.skinTakeOff : COPY.skinPutOn,
          name: `skin_${skin.id}`,
          onClick: () => CollectionRemotes.Equip.fireServer(slot, wearing ? '' : skin.id),
        });
      }
    }
  }

  private showRecords() {
    const records = this.data.records;
    const counters = this.data.counters;
    this.addHeader(COPY.recordsHeader);
    this.addRow(COPY.bestNight(records.best ?? 0), COPY.bestNightHint, true);
    this.addRow(COPY.weekBest(records.weekBest ?? 0), COPY.weekBestHint, true);
    this.addRow(COPY.bestScore(records.bestScore ?? 0), COPY.bestScoreHint, true);
    this.addHeader(COPY.countersHeader);
    this.addRow(COPY.runsFinished(counters.runsFinished ?? 0), '', true);
    this.addRow(COPY.sewerVisits(counters.sewerVisits ?? 0), '', true);
  }
}

export const collectionUi = new CollectionUi();
