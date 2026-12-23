// Panel de modificadores (atril del pasillo, server/Boards.ts): marca los que quieres llevar.
// Solo se pueden elegir los desbloqueados (los logros vienen de la colección) y el récord se
// multiplica (Catalog.recordMultiplierOf). Los lleva el primero que entra al cuarto.
// Las primeras filas eligen el recorrido. La lista muestra solo los modificadores
// que valen en ese modo (Catalog.modifiersFor).
import * as Ui from 'common/client/ui';
import { achievementById, type Modifier, modifiersFor, recordMultiplierOf } from 'common/shared/Catalog';
import { CollectionRemotes } from 'common/shared/CollectionRemotes';
import { DEFAULT_DESTINATION, DESTINATIONS, type Destination } from 'common/shared/GameMode';
import { Colors, Fonts } from 'common/shared/Theme';
import { Remotes } from 'lobby/shared/Remotes';
import { Story } from 'lobby/shared/Story';

class ModsPanel {
  private readonly panel: Frame;
  private readonly list: ScrollingFrame;
  private readonly chosen = new Set<string>();
  private mode: Destination = DEFAULT_DESTINATION;
  // Los logros del jugador (de la colección): desbloquean modificadores
  private achievements: Record<string, true> = {};

  constructor() {
    const { frame, body } = Ui.panel(Ui.screenGui('ModsUi'), Story.modsPanel, new Vector2(500, 470));
    this.panel = frame;
    this.list = body;
    Ui.listLayout(this.list, 6);
  }

  start() {
    // El servidor confirma la selección (o la cambia si otro del cuarto eligió antes)
    Remotes.Mode.onClient((mode) => {
      this.mode = mode;
      this.refreshIfOpen();
    });
    Remotes.Mods.onClient((ids) => {
      this.chosen.clear();
      for (const id of ids) {
        this.chosen.add(id);
      }
      this.refreshIfOpen();
    });
    CollectionRemotes.Snapshot.onClient((snapshot) => {
      this.achievements = snapshot.achievements;
      this.refreshIfOpen();
    });
    Remotes.OpenMods.onClient(() => {
      this.refresh();
      this.list.CanvasPosition = Vector2.zero;
      this.panel.Visible = true;
    });
  }

  private refreshIfOpen() {
    if (this.panel.Visible) {
      this.refresh();
    }
  }

  private refresh() {
    Ui.rebuildKeepingSelection(this.panel, () => {
      Ui.clearList(this.list);
      Ui.label(
        { Text: Story.modsHint, Size: new UDim2(1, 0, 0, 24), LayoutOrder: 0, TextColor3: Colors.inkSoft },
        this.list,
      );
      DESTINATIONS.forEach((mode, i) => {
        this.addModeRow(mode, i + 1);
      });
      const section = DESTINATIONS.size() + 1;
      if (this.mode === 'dream') {
        Ui.label(
          {
            Text: Story.dreamNote,
            Size: new UDim2(1, 0, 0, 57),
            LayoutOrder: section,
            TextWrapped: true,
            FontFace: Fonts.hand,
            TextColor3: Colors.plum,
          },
          this.list,
        );
        return;
      }
      Ui.label(
        {
          Text: `${Story.modifiers}  ·  ${Story.modsMult(recordMultiplierOf(this.chosen))}`,
          Size: new UDim2(1, 0, 0, 28),
          LayoutOrder: section,
          FontFace: Fonts.title,
          TextColor3: Colors.rose,
        },
        this.list,
      );
      modifiersFor(this.mode).forEach((modifier, index) => {
        this.addModifierRow(modifier, section + 1 + index);
      });
    });
  }

  private addModeRow(mode: Destination, order: number) {
    const selected = mode === this.mode;
    const info = Story.modes[mode];
    Ui.row(this.list, {
      grow: true,
      title: info.title,
      description: info.desc,
      order,
      height: 70,
      action: {
        text: selected ? Story.selected : Story.change,
        color: selected ? Colors.mint : Colors.pink,
        name: `mode_${mode}`,
        onClick: () => {
          if (!selected) {
            Remotes.SetMode.fireServer(mode);
          }
        },
      },
    });
  }

  // Bloqueado: dice con qué logro se desbloquea. Desbloqueado: botón para llevarlo o dejarlo.
  private addModifierRow(modifier: Modifier, order: number) {
    // En duro los modificadores se eligen libres, sin logro de desbloqueo.
    const isUnlocked = this.mode === 'hard' || this.achievements[modifier.unlockedBy] === true;
    const isChosen = this.chosen.has(modifier.id);
    const achievementName = achievementById.get(modifier.unlockedBy)?.name ?? modifier.unlockedBy;
    Ui.row(this.list, {
      grow: true,
      title: string.format('%s  ×%.2f', modifier.name, modifier.recordMultiplier),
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
    const ids: string[] = [];
    for (const id of this.chosen) {
      ids.push(id);
    }
    Remotes.SetMods.fireServer(ids);
    this.refresh();
  }
}

export function startModsUi() {
  new ModsPanel().start();
}
