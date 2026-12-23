// Los tableros del pasillo del lobby (docs/diseno-loop.md, sección 11):
//   · Récords de hoy: la tabla diaria (common/server/Records). Con la semilla del día todos juegan
//     el mismo campo, así que se pueden comparar. Se actualiza cada minuto.
//   · Modificadores: un atril que abre el panel (client/ModsUi). Cada jugador elige entre los que
//     tiene desbloqueados; al viajar, el grupo lleva los del primero que entró al cuarto (Queue).
//     En el mismo atril se elige el capítulo o la supervivencia (normal o difícil): el difícil solo admite los
//     modificadores que dicen `modes: ['hard']`, y al cambiar de modo se quitan los que no valen.
import { Players, Workspace } from '@rbxts/services';
import { Collection } from 'common/server/Collection';
import { HARD_TABLE_KINDS, type HardRow, type HardTableKind, HardTables } from 'common/server/HardTables';
import { Records } from 'common/server/Records';
import { modifierById } from 'common/shared/Catalog';
import { DEFAULT_DESTINATION, type Destination, isDestination } from 'common/shared/GameMode';
import * as LowPoly from 'common/shared/LowPoly';
import { readTitle } from 'common/shared/PlayerTitle';
import { Colors, Fonts } from 'common/shared/Theme';
import * as Config from 'lobby/shared/Config';
import { type HardTableRow, Remotes } from 'lobby/shared/Remotes';
import { Story } from 'lobby/shared/Story';

const WOOD = Color3.fromRGB(232, 206, 180);
const CREAM = Color3.fromRGB(252, 246, 236);
const INK = Color3.fromRGB(60, 44, 56);
const HARD_BOARD_ROWS = 6; // filas del tablero de la pared
const HARD_PANEL_ROWS = 20; // filas de cada tabla del panel
const HARD_BOARD_BACKGROUND = Color3.fromRGB(70, 56, 84); // fondo oscuro del tablero duro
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

// Tablero en la pared del pasillo: `cf` sobre la pared, mirando al pasillo.
function buildBoard(cf: CFrame, parent: Instance, color: Color3): [Part, SurfaceGui] {
  LowPoly.bevelBox(cf, new Vector3(6.4, 4.6, 0.3), 0.5, {
    Color: WOOD,
    Material: Enum.Material.Wood,
    Parent: parent,
  });
  const face = LowPoly.part(
    { Color: color, Parent: parent },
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
  return [face, gui];
}

// El texto de una fila con el título de quien aparece (si lo tiene).
function titled(text: string, title: string | undefined): string {
  return title !== undefined ? Story.hardRowTitle(text, title) : text;
}

class LobbyBoards {
  private readonly chosen = new Map<Player, string[]>();
  private readonly chosenMode = new Map<Player, Destination>();
  private readonly hardBusy = new Set<Player>(); // jugadores con una tabla dura en camino
  private readonly hardPending = new Map<Player, HardTableKind>(); // el último pedido que llegó mientras tanto

  start() {
    const folder = new Instance('Folder');
    folder.Name = 'Boards';
    folder.Parent = Workspace;
    this.buildRecords(folder);
    this.buildMods(folder);
    this.buildHardBoard(folder);
    this.buildDreamNote(folder);

    Remotes.AskHardTable.onServer((player, kind) => this.onAskHardTable(player, kind));
    Remotes.SetMods.onServer((player, ids) => {
      const mode = this.mode(player);
      if (mode === 'dream' || !typeIs(ids, 'table')) {
        return;
      }
      const out: string[] = [];
      for (const [, id] of pairs(ids as Record<number, unknown>)) {
        if (!typeIs(id, 'string') || out.includes(id)) {
          continue;
        }
        if (this.canUse(player, mode, id)) {
          out.push(id);
        }
      }
      this.chosen.set(player, out);
      Remotes.Mods.fireClient(player, out);
    });

    Remotes.SetMode.onServer((player, mode) => {
      if (!isDestination(mode)) {
        return;
      }
      this.setMode(player, mode);
    });

    Players.PlayerRemoving.Connect((player) => {
      this.chosen.delete(player);
      this.chosenMode.delete(player);
      this.hardBusy.delete(player);
      this.hardPending.delete(player);
    });
  }

  // Modo elegido por este jugador (capítulo si no eligió).
  mode(player: Player): Destination {
    return this.chosenMode.get(player) ?? DEFAULT_DESTINATION;
  }

  // Un modificador libre en difícil puede seguir bloqueado al volver a normal.
  private canUse(player: Player, mode: Destination, id: string) {
    const modifier = modifierById.get(id);
    if (mode === 'dream' || !modifier?.modes.includes(mode)) {
      return false;
    }
    return mode === 'hard' || Collection.has(player, 'achievements', modifier.unlockedBy);
  }

  // Cambia el modo y quita los modificadores que no valen en el modo nuevo.
  private setMode(player: Player, mode: Destination) {
    this.chosenMode.set(player, mode);
    const kept = this.mods(player).filter((id) => this.canUse(player, mode, id));
    this.chosen.set(player, kept);
    Remotes.Mode.fireClient(player, mode);
    Remotes.Mods.fireClient(player, kept);
  }

  // Modificadores elegidos por este jugador (solo los que tiene desbloqueados).
  mods(player: Player): string[] {
    return this.chosen.get(player) ?? [];
  }

  private buildRecords(parent: Instance) {
    const hall = Config.HALL_WIDTH / 2 - 0.5;
    const cf = CFrame.lookAt(new Vector3(-hall + 0.2, 4.2, 22), new Vector3(0, 4.2, 22));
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
          rows.Text = top.map((row, i) => Story.recordsRow(i + 1, row.name, row.nights)).join('\n');
        }
        task.wait(BOARD_REFRESH_SECONDS);
      }
    });
  }

  // El tablero de las tablas del modo difícil: en la pared de enfrente de los modificadores, junto
  // al fondo. Muestra el histórico y su aviso abre el panel con las cinco tablas (client/HardBoardUi).
  private buildHardBoard(parent: Instance) {
    const hall = Config.HALL_WIDTH / 2 - 0.5;
    const cf = CFrame.lookAt(new Vector3(-hall + 0.2, 4.2, -22), new Vector3(0, 4.2, -22));
    const [face, gui] = buildBoard(cf, parent, HARD_BOARD_BACKGROUND);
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
      CREAM,
      Fonts.body,
      false,
    );
    rows.TextSize = 20;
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
    prompt.MaxActivationDistance = 10;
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

  // En la pared libre, frente a los récords de difícil.
  private buildDreamNote(parent: Instance) {
    const hall = Config.HALL_WIDTH / 2 - 0.7;
    const cf = CFrame.lookAt(new Vector3(hall, 4.2, -22), new Vector3(0, 4.2, -22));
    const [, gui] = buildBoard(cf, parent, Colors.sky);
    textLabel(
      gui,
      Story.dreamTitle,
      UDim2.fromScale(0.05, 0.09),
      UDim2.fromScale(0.9, 0.17),
      Colors.plum,
      Fonts.typewriter,
    );
    textLabel(
      gui,
      Story.dreamBody,
      UDim2.fromScale(0.08, 0.34),
      UDim2.fromScale(0.84, 0.54),
      Colors.ink,
      Fonts.hand,
    );
  }

  private buildMods(parent: Instance) {
    const hall = Config.HALL_WIDTH / 2 - 0.5;
    const cf = CFrame.lookAt(new Vector3(hall - 0.2, 4.2, 22), new Vector3(0, 4.2, 22));
    const [face, gui] = buildBoard(cf, parent, Color3.fromRGB(206, 196, 240));
    textLabel(
      gui,
      Story.modsTitle,
      UDim2.fromScale(0.05, 0.05),
      UDim2.fromScale(0.9, 0.2),
      Color3.fromRGB(110, 70, 150),
      Fonts.title,
    );
    textLabel(gui, Story.modsBody, UDim2.fromScale(0.08, 0.32), UDim2.fromScale(0.84, 0.5), INK, Fonts.hand);

    const prompt = new Instance('ProximityPrompt');
    prompt.ActionText = Story.modsAction;
    prompt.ObjectText = Story.modsTitle;
    prompt.RequiresLineOfSight = false;
    prompt.MaxActivationDistance = 10;
    prompt.Parent = face;
    prompt.Triggered.Connect((player) => {
      Remotes.Mode.fireClient(player, this.mode(player));
      Remotes.Mods.fireClient(player, this.mods(player));
      Remotes.OpenMods.fireClient(player);
    });
  }
}

export const Boards = new LobbyBoards();
