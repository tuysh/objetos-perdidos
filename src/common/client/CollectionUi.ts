// Lo que se guarda entre partidas, a la vista (los dos places): avisos al conseguir algo y el panel
// con pestañas Álbum (los fragmentos), Logros, Cosas, Cosméticos y Récords. El álbum muestra los
// fragmentos que faltan en silueta, con su pista; nunca dice para qué sirven.
//   Abrir y cerrar: el botón · C · ↑ en la cruceta del mando. Pestañas: LB / RB.
// En el juego, la mesa de Sol abre el álbum (collectionUi.open("fragments")).
import { ContextActionService, TweenService } from '@rbxts/services';
import {
  ACHIEVEMENTS,
  achievementById,
  COLLECTIBLES,
  collectibleById,
  MODIFIERS,
  SKINS,
  type SkinSlot,
  skinById,
} from 'common/shared/Catalog';
import {
  type AwardKind,
  CollectionRemotes,
  type CollectionSnapshot,
} from 'common/shared/CollectionRemotes';
import {
  FRAGMENT_GROUPS,
  FRAGMENTS,
  fragmentById,
} from 'common/shared/Fragments';
import * as Sfx from 'common/shared/Sfx';
import { Colors, Fonts } from 'common/shared/Theme';
import { isTenFoot, rumble } from './Input';
import * as Ui from './ui';

type TabId =
  | 'fragments'
  | 'achievements'
  | 'collectibles'
  | 'skins'
  | 'records';

const TABS: Array<{
  id: TabId;
  label: string;
}> = [
  {
    id: 'fragments',
    label: 'Álbum',
  },
  {
    id: 'achievements',
    label: 'Logros',
  },
  {
    id: 'collectibles',
    label: 'Cosas',
  },
  {
    id: 'skins',
    label: 'Cosméticos',
  },
  {
    id: 'records',
    label: 'Récords',
  },
];
const SLOTS: Array<{
  slot: SkinSlot;
  name: string;
}> = [
  {
    slot: 'eco',
    name: 'Eco',
  },
  {
    slot: 'lamp',
    name: 'Lámpara',
  },
  {
    slot: 'wallpaper',
    name: 'Papel tapiz',
  },
  {
    slot: 'hat',
    name: 'Gorro',
  },
];
const TOAST_Y = isTenFoot() ? 112 : 90; // bajo la tarjeta de la fase
const TOAST_HIDDEN = new UDim2(0.5, 0, 0, -120);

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
  private tab: TabId = 'fragments';
  private order = 0;
  private toastToken = 0;

  start() {
    // Zona segura (no overlay): el botón y el panel no deben quedar bajo el notch
    const gui = Ui.screenGui('CollectionUi');
    gui.DisplayOrder = 20;
    this.buildToast(gui);
    this.panel = Ui.panel(gui, 'Colección', new Vector2(580, 560));
    Ui.listLayout(this.panel.body);

    CollectionRemotes.Snapshot.onClient((snapshot) => {
      this.data = snapshot;
      if (this.panel?.frame.Visible) {
        this.refresh();
      }
    });
    this.refresh();

    // Botón arriba a la derecha, bajo la vida: lejos del joystick y del botón de saltar en móvil
    const toggle = Ui.button(
      'Colección',
      {
        Name: 'OpenCollection',
        Size: UDim2.fromOffset(130, 38),
        Position: isTenFoot()
          ? new UDim2(1, -24, 0, 102)
          : new UDim2(1, -10, 0, 82),
        AnchorPoint: new Vector2(1, 0),
        BackgroundColor3: Colors.lavender,
      },
      gui,
      () => {
        return this.toggle();
      },
    );
    Ui.fitToScreen(toggle);
    Ui.glyph(
      Enum.KeyCode.C,
      Enum.KeyCode.DPadUp,
      {
        Size: UDim2.fromOffset(0, 24),
        Position: new UDim2(0, -8, 0.5, 0),
        AnchorPoint: new Vector2(1, 0.5),
      },
      toggle,
    );
    ContextActionService.BindAction(
      'ToggleCollection',
      (_, state, input) => {
        if (state !== Enum.UserInputState.Begin) {
          return Enum.ContextActionResult.Pass;
        }
        if (input.KeyCode === Enum.KeyCode.DPadUp) {
          if (Ui.isModalOpen()) {
            return Enum.ContextActionResult.Pass; // dentro de un panel la cruceta navega
          }
          this.open();
          return Enum.ContextActionResult.Sink;
        }
        this.toggle();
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
      this.tab = tab;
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

  // El panel ---------------------------------------------------------------------------------

  private refresh() {
    const panel = this.panel;
    if (!panel) {
      return;
    }
    Ui.rebuildKeepingSelection(panel.frame, () => {
      Ui.clearList(panel.body);
      this.order = 0;
      Ui.tabs(
        panel.body,
        panel.frame,
        TABS,
        this.tab,
        (id) => {
          this.tab = id as TabId;
          panel.body.CanvasPosition = Vector2.zero;
          this.refresh();
        },
        this.nextOrder(),
      );
      if (this.tab === 'fragments') {
        this.showFragments();
      } else if (this.tab === 'achievements') {
        this.showAchievements();
      } else if (this.tab === 'collectibles') {
        this.showCollectibles();
      } else if (this.tab === 'skins') {
        this.showSkins();
      } else {
        this.showRecords();
      }
    });
  }

  private nextOrder(): number {
    this.order += 1;
    return this.order;
  }

  private header(text: string) {
    Ui.listHeader(
      this.panel!.body,
      text,
      this.nextOrder(),
      Colors.rose,
      Fonts.title,
    );
  }

  private row(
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
      order: this.nextOrder(),
      action: action
        ? {
            ...action,
            color: Colors.pink,
          }
        : undefined,
    });
  }

  private showFragments() {
    this.header(
      `Fragmentos: ${countKeys(this.data.fragments)} de ${FRAGMENTS.size()}`,
    );
    for (const group of FRAGMENT_GROUPS) {
      this.header(group);
      for (const fragment of FRAGMENTS) {
        if (fragment.group !== group) {
          continue;
        }
        if (this.data.fragments[fragment.id]) {
          this.row(fragment.title, fragment.text, true, 84);
        } else {
          this.row('???', fragment.hint, false); // la silueta: solo la pista
        }
      }
    }
  }

  private showAchievements() {
    this.header(
      `Logros: ${countKeys(this.data.achievements)} de ${ACHIEVEMENTS.size()}`,
    );
    for (const achievement of ACHIEVEMENTS) {
      const owned = this.data.achievements[achievement.id] === true;
      this.row(
        owned ? achievement.name : '???',
        owned ? achievement.desc : '-',
        owned,
      );
    }
    this.header('Modificadores de partida');
    for (const modifier of MODIFIERS) {
      const unlocked = this.data.achievements[modifier.unlockedBy] === true;
      const unlockName =
        achievementById.get(modifier.unlockedBy)?.name ?? modifier.unlockedBy;
      this.row(
        string.format('%s  ×%.2f', modifier.name, modifier.recordMultiplier),
        unlocked ? modifier.desc : `Se desbloquea con: ${unlockName}`,
        unlocked,
      );
    }
  }

  private showCollectibles() {
    this.header(
      `Cosas: ${countKeys(this.data.collectibles)} de ${COLLECTIBLES.size()}`,
    );
    for (const collectible of COLLECTIBLES) {
      const owned = this.data.collectibles[collectible.id] === true;
      this.row(
        owned ? collectible.name : '???',
        owned ? collectible.desc : '-',
        owned,
      );
    }
  }

  private showSkins() {
    for (const { slot, name } of SLOTS) {
      this.header(name);
      for (const skin of SKINS) {
        if (skin.slot !== slot) {
          continue;
        }
        const owned = this.data.skins[skin.id] === true;
        const wearing = this.data.equipped[slot] === skin.id;
        let description = skin.howToUnlock;
        if (owned) {
          description = wearing ? 'Puesto.' : 'Desbloqueado.';
        }
        const action = owned
          ? {
              text: wearing ? 'Quitar' : 'Poner',
              name: `skin_${skin.id}`,
              onClick: () => {
                return CollectionRemotes.Equip.fireServer(
                  slot,
                  wearing ? '' : skin.id,
                );
              },
            }
          : undefined;
        this.row(skin.name, description, owned, undefined, action);
      }
    }
  }

  private showRecords() {
    const records = this.data.records;
    const counters = this.data.counters;
    this.header('Récords');
    this.row(
      `Mejor: Noche ${records.best ?? 0}`,
      'Noches sobrevividas en una partida.',
      true,
    );
    this.row(
      `Esta semana: Noche ${records.weekBest ?? 0}`,
      'Se reinicia cada semana.',
      true,
    );
    this.row(
      string.format('Con modificadores: %.2f', records.bestScore ?? 0),
      'Noches × el multiplicador de los modificadores.',
      true,
    );
    this.header('Contadores');
    this.row(`Partidas terminadas: ${counters.runsFinished ?? 0}`, '', true);
    this.row(
      `Bajadas a la alcantarilla: ${counters.sewerVisits ?? 0}`,
      '',
      true,
    );
  }

  // Avisos -----------------------------------------------------------------------------------

  private buildToast(gui: ScreenGui) {
    const toast = Ui.card(
      {
        Size: new UDim2(0.5, 0, 0, 76),
        AnchorPoint: new Vector2(0.5, 0),
        Position: TOAST_HIDDEN,
        Visible: false,
      },
      gui,
    );
    Ui.make(
      'UISizeConstraint',
      {
        MaxSize: new Vector2(460, 76),
        MinSize: new Vector2(240, 76),
      },
      toast,
    );
    Ui.fitToScreen(toast);
    const star = Ui.icon('sparkle', 34, Colors.butter, toast);
    star.Position = new UDim2(0, 32, 0.5, 0);
    const title = Ui.label(
      {
        Size: new UDim2(1, -72, 0, 26),
        Position: UDim2.fromOffset(60, 8),
        FontFace: Fonts.title,
        TextXAlignment: Enum.TextXAlignment.Left,
        TextColor3: Colors.rose,
      },
      toast,
    );
    const subtitle = Ui.label(
      {
        Size: new UDim2(1, -72, 0, 30),
        Position: UDim2.fromOffset(60, 36),
        TextXAlignment: Enum.TextXAlignment.Left,
        TextColor3: Colors.inkSoft,
      },
      toast,
    );

    const show = (text: string, detail: string, isFragment: boolean) => {
      this.toastToken += 1;
      const token = this.toastToken;
      title.Text = text;
      subtitle.Text = detail;
      toast.BackgroundColor3 = isFragment ? Colors.lavender : Colors.paper;
      Ui.tintIcon(star, isFragment ? Colors.plum : Colors.warn);
      toast.Visible = true;
      toast.Position = TOAST_HIDDEN;
      Sfx.play(isFragment ? 'ui.fragment' : 'ui.achievement', {
        volume: isFragment ? 0.8 : 0.6,
      });
      rumble(isFragment ? 0.45 : 0.3, 0.16, isFragment);
      TweenService.Create(toast, new TweenInfo(0.6, Enum.EasingStyle.Back), {
        Position: new UDim2(0.5, 0, 0, TOAST_Y),
      }).Play();
      task.spawn(() => {
        for (let i = 0; i < 6; i++) {
          task.wait(0.07);
          if (this.toastToken !== token) {
            return;
          }
          star.Rotation = math.random(-25, 25);
        }
        star.Rotation = 0;
      });
      task.delay(isFragment ? 6 : 4, () => {
        if (this.toastToken !== token) {
          return;
        }
        TweenService.Create(toast, new TweenInfo(0.5), {
          Position: TOAST_HIDDEN,
        }).Play();
        task.delay(0.5, () => {
          if (this.toastToken === token) {
            toast.Visible = false;
          }
        });
      });
    };

    CollectionRemotes.Award.onClient((kind: AwardKind, id: string) => {
      if (kind === 'achievement') {
        const achievement = achievementById.get(id);
        if (achievement) {
          show(`LOGRO: ${achievement.name}`, achievement.desc, false);
        }
      } else if (kind === 'collectible') {
        const collectible = collectibleById.get(id);
        if (collectible) {
          show(`ENCONTRASTE: ${collectible.name}`, collectible.desc, false);
        }
      } else if (kind === 'fragment') {
        const fragment = fragmentById.get(id);
        if (fragment) {
          show(`FRAGMENTO: ${fragment.title}`, fragment.hint, true);
        }
      } else {
        const skin = skinById.get(id);
        if (skin) {
          show(`COSMÉTICO: ${skin.name}`, 'Póntelo en la colección.', false);
        }
      }
    });
  }
}

export const collectionUi = new CollectionUi();
