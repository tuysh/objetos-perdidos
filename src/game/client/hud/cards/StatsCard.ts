// Tarjeta de arriba a la izquierda: dinero, mochila, las 8 cosas de Sol (las entregadas, llenas),
// lo que cargas (objetos perdidos, una parte del refugio, el bulto de alguien) y el bote.
import { HttpService, Players } from '@rbxts/services';
import { isTenFoot } from 'common/client/Input';
import * as Ui from 'common/client/ui';
import { Colors, Fonts, TextSizes } from 'common/shared/Theme';
import * as Config from 'game/shared/Config';
import { SystemLines } from 'game/shared/story/SystemLines';
import { readPlayer, readWorld } from 'game/shared/WorldState';

const HUD_LINES = SystemLines.hud;

// El atributo Carried es una lista JSON con los ids de los objetos perdidos que llevas.
function readCarriedLostItemIds(player: Player): string[] {
  const json = readPlayer(player, 'Carried') ?? '[]';
  const [ok, decoded] = pcall(() => HttpService.JSONDecode(json));
  if (!ok || !typeIs(decoded, 'table')) {
    return [];
  }
  const ids: string[] = [];
  for (const [, value] of pairs(decoded as Record<number, unknown>)) {
    if (typeIs(value, 'string')) {
      ids.push(value);
    }
  }
  return ids;
}

export class StatsCard {
  private readonly money: TextLabel;
  private readonly bag: TextLabel;
  private readonly solDots: Frame[] = [];
  private readonly carrying: TextLabel;

  constructor(gui: ScreenGui) {
    const card = Ui.card(
      {
        Size: UDim2.fromOffset(250, 0),
        AutomaticSize: Enum.AutomaticSize.Y,
        Position: isTenFoot() ? UDim2.fromOffset(24, 16) : UDim2.fromOffset(10, 10),
      },
      gui,
    );
    Ui.fitToScreen(card);
    Ui.padding(card, 10, 10, 8, 8);
    Ui.listLayout(card, 4);

    this.money = this.buildMoneyLine(card);
    this.bag = this.buildBagLine(card);
    this.buildSolRow(card);
    this.carrying = Ui.label(
      {
        Size: new UDim2(1, 0, 0, 0),
        AutomaticSize: Enum.AutomaticSize.Y,
        LayoutOrder: 4,
        TextScaled: false,
        TextSize: TextSizes.small,
        TextWrapped: true,
        TextXAlignment: Enum.TextXAlignment.Left,
        TextColor3: Colors.inkSoft,
        Visible: false,
      },
      card,
    );
  }

  // Una fila de la tarjeta: a la izquierda un icono de 26 px y a la derecha el texto (que se devuelve).
  private buildLine(card: Frame, order: number): { row: Frame; text: TextLabel } {
    const row = Ui.make(
      'Frame',
      { Size: new UDim2(1, 0, 0, 22), BackgroundTransparency: 1, LayoutOrder: order },
      card,
    );
    const text = Ui.label(
      {
        Size: new UDim2(1, -26, 1, 0),
        Position: UDim2.fromOffset(26, 0),
        TextXAlignment: Enum.TextXAlignment.Left,
        TextScaled: false,
        TextSize: TextSizes.body,
        FontFace: Fonts.bodyBold,
      },
      row,
    );
    return { row, text };
  }

  private buildMoneyLine(card: Frame): TextLabel {
    const { row, text } = this.buildLine(card, 1);
    Ui.label(
      { Text: '$', Size: UDim2.fromOffset(20, 22), TextColor3: Colors.warn, FontFace: Fonts.bodyBold },
      row,
    );
    return text;
  }

  private buildBagLine(card: Frame): TextLabel {
    const { row, text } = this.buildLine(card, 2);
    const icon = Ui.icon('bag', 17, Colors.inkSoft, row);
    icon.Position = UDim2.fromOffset(10, 11);
    return text;
  }

  // "SOL" y un puntito por cada objeto perdido; los entregados se pintan.
  private buildSolRow(card: Frame) {
    const row = Ui.make(
      'Frame',
      { Size: new UDim2(1, 0, 0, 22), BackgroundTransparency: 1, LayoutOrder: 3 },
      card,
    );
    Ui.label(
      {
        Text: HUD_LINES.solShort,
        Size: UDim2.fromOffset(36, 22),
        TextXAlignment: Enum.TextXAlignment.Left,
        FontFace: Fonts.title,
        TextColor3: Colors.warn,
      },
      row,
    );
    for (let i = 0; i < Config.LOST_ITEMS.size(); i++) {
      const dot = Ui.make(
        'Frame',
        {
          Size: UDim2.fromOffset(16, 16),
          Position: UDim2.fromOffset(40 + i * 22, 3),
          BackgroundColor3: Colors.paperDim,
        },
        row,
      );
      Ui.round(dot, 0, 0.5);
      Ui.outline(dot, Colors.ink, 1.5);
      this.solDots.push(dot);
    }
  }

  refresh() {
    const player = Players.LocalPlayer;

    this.money.Text = Ui.money(readPlayer(player, 'Money') ?? 0);

    const bagCount = readPlayer(player, 'BagCount') ?? 0;
    const bagCapacity = readPlayer(player, 'BagCap') ?? 0;
    const bagValue = readPlayer(player, 'BagValue') ?? 0;
    this.bag.Text = HUD_LINES.bagShort(bagCount, bagCapacity, Ui.money(bagValue));

    const deliveredCount = readWorld('Delivered') ?? 0;
    this.solDots.forEach((dot, index) => {
      dot.BackgroundColor3 = index < deliveredCount ? Colors.butter : Colors.paperDim;
    });

    const lines = this.carryingLines(player);
    this.carrying.Text = lines.join('\n');
    this.carrying.Visible = lines.size() > 0;
  }

  private carryingLines(player: Player): string[] {
    const lines: string[] = [];

    const lostItemIds = readCarriedLostItemIds(player);
    if (lostItemIds.size() > 0) {
      const names = lostItemIds.map((id) => Config.getLostItem(id)?.name ?? id);
      lines.push(HUD_LINES.carrying(names.join(', ')));
    }

    const refugePart = readPlayer(player, 'CarryPart');
    if (refugePart !== undefined && refugePart in Config.REFUGE_PARTS) {
      lines.push(HUD_LINES.carryPart(Config.REFUGE_PARTS[refugePart as Config.RefugePartId].name));
    }

    if (readPlayer(player, 'CarryBundle') !== undefined) {
      lines.push(HUD_LINES.carryBundle);
    }

    const pot = readWorld('Pot') ?? 0;
    if (pot > 0) {
      lines.push(HUD_LINES.pot(Ui.money(pot)));
    }
    return lines;
  }
}
