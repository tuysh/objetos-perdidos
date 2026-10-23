// Los dos tableros del pasillo del lobby (docs/diseno-loop.md, sección 11):
//   · Récords de hoy: la tabla diaria (common/server/Records). Con la semilla del día todos juegan
//     el mismo campo, así que se pueden comparar. Se actualiza cada minuto.
//   · Modificadores: un atril que abre el panel (client/ModsUi). Cada jugador elige entre los que
//     tiene desbloqueados; al viajar, el grupo lleva los del primero que entró al cuarto (Queue).
import { Players, Workspace } from '@rbxts/services';
import { Collection } from 'common/server/Collection';
import { Records } from 'common/server/Records';
import { modifierById } from 'common/shared/Catalog';
import * as LowPoly from 'common/shared/LowPoly';
import { Fonts } from 'common/shared/Theme';
import * as Config from 'lobby/shared/Config';
import { Remotes } from 'lobby/shared/Remotes';
import { Story } from 'lobby/shared/Story';

const WOOD = Color3.fromRGB(232, 206, 180);
const CREAM = Color3.fromRGB(252, 246, 236);
const INK = Color3.fromRGB(60, 44, 56);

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

// Tablero en la pared del pasillo: `cf` sobre la pared, mirando al pasillo.
function buildBoard(
  cf: CFrame,
  parent: Instance,
  color: Color3,
): [
  Part,
  SurfaceGui,
] {
  LowPoly.bevelBox(cf, new Vector3(6.4, 4.6, 0.3), 0.5, {
    Color: WOOD,
    Material: Enum.Material.Wood,
    Parent: parent,
  });
  const face = LowPoly.part(
    {
      Color: color,
      Parent: parent,
    },
    {
      Size: new Vector3(5.8, 4, 0.05),
      CFrame: cf.mul(new CFrame(0, 0, -0.18)),
    },
  );
  const gui = new Instance('SurfaceGui');
  gui.Face = Enum.NormalId.Front;
  gui.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud;
  gui.PixelsPerStud = 50;
  gui.LightInfluence = 0.3;
  gui.Parent = face;
  return [
    face,
    gui,
  ];
}

class LobbyBoards {
  private readonly chosen = new Map<Player, string[]>();

  start() {
    const folder = new Instance('Folder');
    folder.Name = 'Boards';
    folder.Parent = Workspace;
    this.buildRecords(folder);
    this.buildMods(folder);

    Remotes.SetMods.onServer((player, ids) => {
      if (!typeIs(ids, 'table')) {
        return;
      }
      const out: string[] = [];
      for (const [, id] of pairs(ids as Record<number, unknown>)) {
        if (!typeIs(id, 'string') || out.includes(id)) {
          continue;
        }
        const modifier = modifierById.get(id);
        if (
          modifier &&
          Collection.has(player, 'achievements', modifier.unlockedBy)
        ) {
          out.push(id);
        }
      }
      this.chosen.set(player, out);
      Remotes.Mods.fireClient(player, out);
    });

    Players.PlayerRemoving.Connect((player) => {
      this.chosen.delete(player);
    });
  }

  // Modificadores elegidos por este jugador (solo los que tiene desbloqueados).
  mods(player: Player): string[] {
    return this.chosen.get(player) ?? [];
  }

  private buildRecords(parent: Instance) {
    const hall = Config.HALL_WIDTH / 2 - 0.5;
    const cf = CFrame.lookAt(
      new Vector3(-hall + 0.2, 4.2, 22),
      new Vector3(0, 4.2, 22),
    );
    const [, gui] = buildBoard(cf, parent, CREAM);
    textLabel(
      gui,
      Story.recordsTitle,
      UDim2.fromScale(0.05, 0.03),
      UDim2.fromScale(0.9, 0.14),
      Color3.fromRGB(214, 96, 140),
      Fonts.title,
    );
    const rows = textLabel(
      gui,
      '',
      UDim2.fromScale(0.07, 0.2),
      UDim2.fromScale(0.86, 0.68),
      INK,
      Fonts.body,
      false,
    );
    rows.TextSize = 20;
    rows.TextYAlignment = Enum.TextYAlignment.Top;
    rows.TextXAlignment = Enum.TextXAlignment.Left;
    textLabel(
      gui,
      Story.recordsSeed,
      UDim2.fromScale(0.05, 0.88),
      UDim2.fromScale(0.9, 0.09),
      Color3.fromRGB(150, 120, 140),
      Fonts.hand,
    );

    task.spawn(() => {
      while (rows.Parent) {
        const top = Records.top(8);
        if (top.size() === 0) {
          rows.Text = Story.recordsEmpty;
        } else {
          rows.Text = top
            .map((row, i) => {
              return Story.recordsRow(i + 1, row.name, row.nights);
            })
            .join('\n');
        }
        task.wait(60);
      }
    });
  }

  private buildMods(parent: Instance) {
    const hall = Config.HALL_WIDTH / 2 - 0.5;
    const cf = CFrame.lookAt(
      new Vector3(hall - 0.2, 4.2, 22),
      new Vector3(0, 4.2, 22),
    );
    const [face, gui] = buildBoard(cf, parent, Color3.fromRGB(206, 196, 240));
    textLabel(
      gui,
      Story.modsTitle,
      UDim2.fromScale(0.05, 0.05),
      UDim2.fromScale(0.9, 0.2),
      Color3.fromRGB(110, 70, 150),
      Fonts.title,
    );
    textLabel(
      gui,
      Story.modsBody,
      UDim2.fromScale(0.08, 0.32),
      UDim2.fromScale(0.84, 0.5),
      INK,
      Fonts.hand,
    );

    const prompt = new Instance('ProximityPrompt');
    prompt.ActionText = Story.modsAction;
    prompt.ObjectText = Story.modsTitle;
    prompt.RequiresLineOfSight = false;
    prompt.MaxActivationDistance = 10;
    prompt.Parent = face;
    prompt.Triggered.Connect((player) => {
      Remotes.Mods.fireClient(player, this.mods(player));
      Remotes.OpenMods.fireClient(player);
    });
  }
}

export const Boards = new LobbyBoards();
