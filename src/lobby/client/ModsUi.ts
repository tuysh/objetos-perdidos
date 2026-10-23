// Panel de modificadores (atril del pasillo, server/Boards.ts): marca los que quieres llevar.
// Solo se pueden elegir los desbloqueados (los logros vienen de la colección) y el récord se
// multiplica (Catalog.recordMultiplierOf). Los lleva el primero que entra al cuarto.
import * as Ui from 'common/client/ui';
import { achievementById, MODIFIERS, type Modifier, recordMultiplierOf } from 'common/shared/Catalog';
import { CollectionRemotes } from 'common/shared/CollectionRemotes';
import { Colors, Fonts } from 'common/shared/Theme';
import { Remotes } from 'lobby/shared/Remotes';
import { Story } from 'lobby/shared/Story';

class ModsPanel {
  private readonly panel: Frame;
  private readonly list: ScrollingFrame;
  private readonly chosen = new Set<string>();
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

  // El multiplicador total arriba, una pista y una fila por modificador.
  private refresh() {
    Ui.rebuildKeepingSelection(this.panel, () => {
      Ui.clearList(this.list);
      Ui.label(
        {
          Text: Story.modsMult(recordMultiplierOf(this.chosen)),
          Size: new UDim2(1, 0, 0, 28),
          LayoutOrder: 0,
          FontFace: Fonts.title,
          TextColor3: Colors.rose,
        },
        this.list,
      );
      Ui.label(
        { Text: Story.modsHint, Size: new UDim2(1, 0, 0, 18), LayoutOrder: 1, TextColor3: Colors.inkSoft },
        this.list,
      );
      MODIFIERS.forEach((modifier, index) => {
        this.addModifierRow(modifier, index + 2);
      });
    });
  }

  // Bloqueado: dice con qué logro se desbloquea. Desbloqueado: botón para llevarlo o dejarlo.
  private addModifierRow(modifier: Modifier, order: number) {
    const isUnlocked = this.achievements[modifier.unlockedBy] === true;
    const isChosen = this.chosen.has(modifier.id);
    const achievementName = achievementById.get(modifier.unlockedBy)?.name ?? modifier.unlockedBy;
    Ui.row(this.list, {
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
