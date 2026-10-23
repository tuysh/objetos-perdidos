// Panel de modificadores (atril del pasillo, server/Boards.ts): marca los que quieres llevar.
// Solo se pueden elegir los desbloqueados (los logros vienen de la colección) y el récord se
// multiplica (Catalog.recordMultiplierOf). Los lleva el primero que entra al cuarto.
import * as Ui from 'common/client/ui';
import {
  achievementById,
  MODIFIERS,
  recordMultiplierOf,
} from 'common/shared/Catalog';
import { CollectionRemotes } from 'common/shared/CollectionRemotes';
import { Colors, Fonts } from 'common/shared/Theme';
import { Remotes } from 'lobby/shared/Remotes';
import { Story } from 'lobby/shared/Story';

export function startModsUi() {
  const gui = Ui.screenGui('ModsUi');
  const { frame: panel, body: list } = Ui.panel(
    gui,
    Story.modsPanel,
    new Vector2(500, 470),
  );
  Ui.listLayout(list, 6);

  const chosen = new Set<string>();
  let achievements: Record<string, true> = {};

  const refresh = () => {
    Ui.rebuildKeepingSelection(panel, () => {
      Ui.clearList(list);
      Ui.label(
        {
          Text: Story.modsMult(recordMultiplierOf(chosen)),
          Size: new UDim2(1, 0, 0, 28),
          LayoutOrder: 0,
          FontFace: Fonts.title,
          TextColor3: Colors.rose,
        },
        list,
      );
      Ui.label(
        {
          Text: Story.modsHint,
          Size: new UDim2(1, 0, 0, 18),
          LayoutOrder: 1,
          TextColor3: Colors.inkSoft,
        },
        list,
      );
      MODIFIERS.forEach((modifier, i) => {
        const unlocked = achievements[modifier.unlockedBy] === true;
        const on = chosen.has(modifier.id);
        const achievement = achievementById.get(modifier.unlockedBy);
        Ui.row(list, {
          title: string.format(
            '%s  ×%.2f',
            modifier.name,
            modifier.recordMultiplier,
          ),
          description: unlocked
            ? modifier.desc
            : Story.modsLocked(achievement?.name ?? modifier.unlockedBy),
          dim: !unlocked,
          order: i + 2,
          action: unlocked
            ? {
                text: on ? Story.modsRemove : Story.modsTake,
                color: on ? Colors.pink : Colors.mint,
                name: `mod_${modifier.id}`,
                onClick: () => {
                  if (on) {
                    chosen.delete(modifier.id);
                  } else {
                    chosen.add(modifier.id);
                  }
                  const ids: string[] = [];
                  for (const id of chosen) {
                    ids.push(id);
                  }
                  Remotes.SetMods.fireServer(ids);
                  refresh();
                },
              }
            : undefined,
        });
      });
    });
  };

  Remotes.Mods.onClient((ids) => {
    chosen.clear();
    for (const id of ids) {
      chosen.add(id);
    }
    if (panel.Visible) {
      refresh();
    }
  });

  CollectionRemotes.Snapshot.onClient((snapshot) => {
    achievements = snapshot.achievements;
    if (panel.Visible) {
      refresh();
    }
  });

  Remotes.OpenMods.onClient(() => {
    refresh();
    list.CanvasPosition = Vector2.zero;
    panel.Visible = true;
  });
}
