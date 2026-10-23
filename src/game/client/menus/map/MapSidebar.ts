// La columna a la derecha del mapa grande: el equipo (casilla y distancia de cada quien) y la
// leyenda de qué es cada icono.
import { Players } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import { Colors, Fonts } from 'common/shared/Theme';
import { SystemLines } from 'game/shared/story/SystemLines';
import { aliveRootOf, cellName, drawDot, drawMapIcon, inField, playerColor } from './MapHelpers';

const COPY = SystemLines.mapUi;

interface LegendEntry {
  icon: Ui.IconKind;
  color: Color3;
  text: string;
  size: number;
}

const LEGEND: LegendEntry[] = [
  { icon: 'house', color: Colors.rose, text: COPY.keys.refuge, size: 16 },
  { icon: 'dot', color: Colors.rose, text: COPY.keys.marks, size: 16 },
  { icon: 'sparkle', color: Colors.butter, text: COPY.keys.flashes, size: 16 },
  { icon: 'dot', color: Colors.inkSoft, text: COPY.keys.dug, size: 9 },
  { icon: 'sparkle', color: Colors.lavender, text: COPY.keys.things, size: 16 },
];

// "Caído", "Lejos", "Aquí: C4" o "C4 · 30 m".
function memberStatus(member: Player, selfRoot: BasePart | undefined): string {
  const root = aliveRootOf(member);
  if (!root) {
    return COPY.down;
  }
  if (!inField(root.Position)) {
    return COPY.away;
  }
  if (member === Players.LocalPlayer || !selfRoot) {
    return COPY.here(cellName(root.Position));
  }
  const flatOffset = root.Position.sub(selfRoot.Position).mul(new Vector3(1, 0, 1));
  return COPY.where(cellName(root.Position), math.floor(flatOffset.Magnitude));
}

export class MapSidebar {
  private readonly teamList: Frame;

  constructor(parent: Instance, width: number) {
    const column = Ui.make(
      'Frame',
      {
        Size: new UDim2(0, width, 1, 0),
        Position: UDim2.fromScale(1, 0),
        AnchorPoint: new Vector2(1, 0),
        BackgroundTransparency: 1,
      },
      parent,
    );
    Ui.listLayout(column, 6);

    this.addHeader(column, COPY.team, 1);
    this.teamList = Ui.make(
      'Frame',
      {
        Size: new UDim2(1, 0, 0, 0),
        AutomaticSize: Enum.AutomaticSize.Y,
        LayoutOrder: 2,
        BackgroundTransparency: 1,
      },
      column,
    );
    Ui.listLayout(this.teamList, 2);

    this.addHeader(column, COPY.legend, 3);
    LEGEND.forEach((entry, index) => {
      this.addLegendRow(column, entry, 4 + index);
    });
  }

  private addHeader(column: Frame, text: string, order: number) {
    Ui.label(
      {
        Text: text,
        Size: new UDim2(1, 0, 0, 26),
        LayoutOrder: order,
        TextXAlignment: Enum.TextXAlignment.Left,
        FontFace: Fonts.title,
        TextColor3: Colors.rose,
      },
      column,
    );
  }

  private addLegendRow(column: Frame, entry: LegendEntry, order: number) {
    const row = Ui.make(
      'Frame',
      { Size: new UDim2(1, 0, 0, 20), LayoutOrder: order, BackgroundTransparency: 1 },
      column,
    );
    const icon = drawMapIcon(entry.icon, entry.color, entry.size, row);
    icon.Position = new UDim2(0, 10, 0.5, 0);
    Ui.label(
      {
        Text: entry.text,
        Size: new UDim2(1, -26, 1, 0),
        Position: UDim2.fromOffset(24, 0),
        TextXAlignment: Enum.TextXAlignment.Left,
        TextColor3: Colors.inkSoft,
      },
      row,
    );
  }

  // Tú primero; luego los demás en el orden de Roblox.
  drawTeam() {
    Ui.clearList(this.teamList);
    const localPlayer = Players.LocalPlayer;
    const selfRoot = aliveRootOf(localPlayer);
    const members = Players.GetPlayers();

    members.forEach((member, index) => {
      const isSelf = member === localPlayer;
      const isAlive = aliveRootOf(member) !== undefined;

      const row = Ui.make(
        'Frame',
        { Size: new UDim2(1, 0, 0, 40), LayoutOrder: isSelf ? 0 : index + 1, BackgroundTransparency: 1 },
        this.teamList,
      );
      const dot = drawDot(playerColor(member), 16, row);
      dot.Position = new UDim2(0, 10, 0.5, 0);
      Ui.label(
        {
          Text: isSelf ? COPY.you : member.DisplayName,
          Size: new UDim2(1, -26, 0, 20),
          Position: UDim2.fromOffset(24, 2),
          TextXAlignment: Enum.TextXAlignment.Left,
          FontFace: Fonts.bodyBold,
        },
        row,
      );
      Ui.label(
        {
          Text: memberStatus(member, selfRoot),
          Size: new UDim2(1, -26, 0, 16),
          Position: UDim2.fromOffset(24, 22),
          TextXAlignment: Enum.TextXAlignment.Left,
          TextColor3: isAlive ? Colors.inkSoft : Colors.rose,
        },
        row,
      );
    });

    if (members.size() === 1) {
      Ui.label(
        {
          Text: COPY.alone,
          Size: new UDim2(1, 0, 0, 34),
          LayoutOrder: 99,
          TextWrapped: true,
          TextColor3: Colors.inkSoft,
          FontFace: Fonts.hand,
        },
        this.teamList,
      );
    }
  }
}
