// Tarjeta de arriba a la izquierda: dinero, mochila, las 8 cosas de Sol (las entregadas, llenas),
// lo que cargas (objetos perdidos, una parte del refugio, el bulto de alguien) y el bote.
import { HttpService, Players } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import { Colors, Fonts, TextSizes } from 'common/shared/Theme';
import * as Config from 'game/shared/Config';
import { HardStory } from 'game/shared/story/hard/HardStory';
import { SystemLines } from 'game/shared/story/SystemLines';
import { onPlayerChanged, onWorldChanged, readPlayer, readWorld } from 'game/shared/WorldState';
import { placeStatus } from '../SurvivalLayout';

const HUD_LINES = SystemLines.hud;

// El atributo Carried es una lista JSON con los ids de los objetos perdidos que llevas.
function readCarriedLostItemIds(json: string): string[] {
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
  private carriedJson?: string;
  private carriedNames?: string;
  private readonly money: TextLabel;
  private readonly bag: TextLabel;
  private readonly solDots: Frame[] = [];
  private readonly solLabel: TextLabel;
  private readonly record: TextLabel; // modo difícil, Fase 2: reemplaza los puntos de Sol
  private readonly carrying: TextLabel;

  constructor(gui: ScreenGui) {
    const card = Ui.card(
      {
        Size: UDim2.fromOffset(250, 0),
        AutomaticSize: Enum.AutomaticSize.Y,
      },
      gui,
    );
    placeStatus(gui, card, 'Stats');
    Ui.padding(card, 10, 10, 8, 8);
    Ui.listLayout(card, 4);

    this.money = this.buildMoneyLine(card);
    this.bag = this.buildBagLine(card);
    const solRow = this.buildSolRow(card);
    this.solLabel = solRow.label;
    this.record = this.buildRecordLabel(solRow.row);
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
    // PlayerData actualiza varios atributos a la vez. Agruparlos en un único refresco.
    let pending = false;
    const queue = () => {
      if (pending) return;
      pending = true;
      task.defer(() => {
        pending = false;
        if (card.Parent) this.refresh();
      });
    };
    const player = Players.LocalPlayer;
    for (const key of [
      'Money',
      'BagCount',
      'BagCap',
      'BagValue',
      'Carried',
      'CarryPart',
      'CarryBundle',
    ] as const) {
      onPlayerChanged(player, key, queue);
    }
    for (const key of ['Pot', 'DayNumber', 'HardPhase', 'Delivered'] as const) onWorldChanged(key, queue);
    this.refresh();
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
        TextScaled: true,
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
  private buildSolRow(card: Frame): { row: Frame; label: TextLabel } {
    const row = Ui.make(
      'Frame',
      { Size: new UDim2(1, 0, 0, 22), BackgroundTransparency: 1, LayoutOrder: 3 },
      card,
    );
    const label = Ui.label(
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
    return { row, label };
  }

  // «Récord: N noches» ocupa la fila de Sol cuando Sol murió (Fase 2 del modo difícil).
  private buildRecordLabel(row: Frame): TextLabel {
    return Ui.label(
      {
        Size: UDim2.fromScale(1, 1),
        TextXAlignment: Enum.TextXAlignment.Left,
        TextScaled: true,
        TextSize: TextSizes.body,
        FontFace: Fonts.bodyBold,
        TextColor3: Colors.warn,
        Visible: false,
      },
      row,
    );
  }

  private refresh() {
    const player = Players.LocalPlayer;

    this.money.Text = tostring(math.floor(readPlayer(player, 'Money') ?? 0));

    const bagCount = readPlayer(player, 'BagCount') ?? 0;
    const bagCapacity = readPlayer(player, 'BagCap') ?? 0;
    const bagValue = readPlayer(player, 'BagValue') ?? 0;
    this.bag.Text = HUD_LINES.bagShort(bagCount, bagCapacity, Ui.money(bagValue));

    this.refreshSolRow();

    const lines = this.carryingLines(player);
    this.carrying.Text = lines.join('\n');
    this.carrying.Visible = lines.size() > 0;
  }

  // Las 8 cosas de Sol; en la Fase 2 del modo difícil, en su lugar, las noches que llevas.
  private refreshSolRow() {
    const inSurvival = readWorld('HardPhase') === 2;
    this.solLabel.Visible = !inSurvival;
    this.record.Visible = inSurvival;
    for (const dot of this.solDots) {
      dot.Visible = !inSurvival;
    }
    if (inSurvival) {
      // DayNumber es el día en curso (Día k y Noche k); la noche k solo cuenta cuando amanece
      const day = readWorld('DayNumber') ?? 1;
      const nights = math.max(0, day - 1);
      this.record.Text = HardStory.hudRecord(nights);
      return;
    }
    const deliveredCount = readWorld('Delivered') ?? 0;
    this.solDots.forEach((dot, index) => {
      dot.BackgroundColor3 = index < deliveredCount ? Colors.butter : Colors.paperDim;
    });
  }

  private carryingLines(player: Player): string[] {
    const lines: string[] = [];

    const json = readPlayer(player, 'Carried') ?? '[]';
    if (this.carriedJson !== json) {
      this.carriedJson = json;
      const names = readCarriedLostItemIds(json).map((id) => Config.getLostItem(id)?.name ?? id);
      this.carriedNames = names.size() > 0 ? HUD_LINES.carrying(names.join(', ')) : undefined;
    }
    if (this.carriedNames) lines.push(this.carriedNames);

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
