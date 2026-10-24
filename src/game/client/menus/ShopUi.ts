// Tienda del refugio (server/economy/Shop): tres pestañas (LB / RB con mando).
//   Mejoras  las tuyas, con su nivel; una agrietada (por morir) se repara aquí
//   Refugio  las partes compartidas (Puerta, Cerca, Luces, Paredes, Alarma, Refuerzo): comprar o
//            reparar. El bote de la mesa paga primero.
//   Cosas    consumibles baratos (Vela, Venda)
// La bolsa se vende en el contenedor del refugio, no aquí. Al comprar se rehace la lista sin
// perder el botón elegido con el mando (Ui.rebuildKeepingSelection).
import { Players, Workspace } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import { Colors, Fonts } from 'common/shared/Theme';
import { currentMode, hasMod, rules } from 'game/client/Mode';
import * as Config from 'game/shared/Config';
import { type BuyKind, Remotes } from 'game/shared/Remotes';
import { SystemLines } from 'game/shared/story/SystemLines';
import { readPlayer, readWorld } from 'game/shared/WorldState';

type ShopTab = 'upgrades' | 'refuge' | 'items';

const COPY = SystemLines.shopUi;
const TABS: Ui.TabDefinition[] = [
  { id: 'upgrades', label: COPY.tabs.upgrades },
  { id: 'refuge', label: COPY.tabs.refuge },
  { id: 'items', label: COPY.tabs.items },
];
const WARNING_RED = '#dc465a';

// Multiplicador de venta de hoy (como lo calcula el servidor, sin la espiral personal). Solo se
// muestra: el precio de verdad lo pone server/economy/Shop.ts.
function todaysSellMultiplier(): number {
  let multiplier = rules().sellMult(readWorld('DayNumber') ?? 1);
  const dayEvent = readWorld('DayEvent');
  if (dayEvent === 'Pago') {
    multiplier *= 1 + Config.EVENT.Pago.sellBonus;
  } else if (dayEvent === 'DiaSinFin') {
    multiplier *= Config.EVENT.DiaSinFin.sellMult;
  }
  return multiplier;
}

// Los atributos que cambian lo que muestra la tienda (si cambian con la tienda abierta, se rehace).
function affectsShop(attributeName: string): boolean {
  return (
    attributeName === 'Money' ||
    attributeName === 'Pot' ||
    attributeName === 'DayNumber' ||
    attributeName === 'DayEvent' ||
    attributeName === 'HardPhase' ||
    attributeName === 'HardMods' ||
    attributeName === 'CandlesBoughtToday' ||
    attributeName === 'SpiralDay' ||
    attributeName.sub(1, 3) === 'Up_' ||
    attributeName.sub(1, 8) === 'Cracked_' ||
    attributeName.sub(1, 5) === 'Item_' ||
    attributeName.sub(1, 5) === 'Part_'
  );
}

function withWarning(title: string, warning: string): string {
  return `${title}  <font color="${WARNING_RED}">${warning}</font>`;
}

// Un botón de la fila: lo que dice, su color y, si se puede usar, qué compra.
interface RowButton {
  text: string;
  color: Color3;
  purchase?: { kind: BuyKind; id: string };
}

class ShopWindow {
  private readonly panel: Frame;
  private readonly list: ScrollingFrame;
  private currentTab: ShopTab = 'upgrades';
  private nextLayoutOrder = 0;

  constructor() {
    const { frame, body } = Ui.panel(Ui.screenGui('ShopUi'), COPY.title, new Vector2(540, 560));
    this.panel = frame;
    this.list = body;
    Ui.listLayout(this.list, 6);
  }

  start() {
    Remotes.OpenShop.onClient(() => {
      this.refresh();
      this.list.CanvasPosition = Vector2.zero;
      this.panel.Visible = true;
    });

    const refreshIfOpen = (attributeName: string) => {
      if (this.panel.Visible && affectsShop(attributeName)) {
        this.refresh();
      }
    };
    Players.LocalPlayer.AttributeChanged.Connect(refreshIfOpen);
    Workspace.AttributeChanged.Connect(refreshIfOpen);
  }

  private refresh() {
    Ui.rebuildKeepingSelection(this.panel, () => {
      Ui.clearList(this.list);
      this.nextLayoutOrder = 0;

      Ui.tabs(
        this.list,
        this.panel,
        TABS,
        this.currentTab,
        (tab) => {
          this.currentTab = tab as ShopTab;
          this.list.CanvasPosition = Vector2.zero;
          this.refresh();
        },
        this.takeLayoutOrder(),
      );

      const money = readPlayer(Players.LocalPlayer, 'Money') ?? 0;
      this.addHeader(`${COPY.sellMult(todaysSellMultiplier())}    ·    ${Ui.money(money)}`);

      if (this.currentTab === 'upgrades') {
        this.showUpgrades();
      } else if (this.currentTab === 'refuge') {
        this.showRefugeParts();
      } else {
        this.showConsumables();
      }
    });
  }

  // ---------- Filas ----------

  private takeLayoutOrder(): number {
    this.nextLayoutOrder += 1;
    return this.nextLayoutOrder;
  }

  private addHeader(text: string) {
    Ui.label(
      {
        Text: text,
        Size: new UDim2(1, 0, 0, 22),
        LayoutOrder: this.takeLayoutOrder(),
        TextXAlignment: Enum.TextXAlignment.Left,
        FontFace: Fonts.bodyBold,
        TextColor3: Colors.inkSoft,
      },
      this.list,
    );
  }

  // Sin compra, la fila sale apagada y su botón solo informa ("Al máximo", "Tuya"...).
  private addRow(id: string, title: string, description: string, button: RowButton) {
    const purchase = button.purchase;
    Ui.row(this.list, {
      title,
      description,
      richText: true,
      order: this.takeLayoutOrder(),
      dim: purchase === undefined,
      action: {
        text: button.text,
        color: button.color,
        name: `buy_${id}`,
        onClick: () => {
          if (purchase) {
            Remotes.Buy.fireServer(purchase.kind, purchase.id);
          }
        },
      },
    });
  }

  // ---------- Pestañas ----------

  private showUpgrades() {
    const player = Players.LocalPlayer;
    const inSurvival = readWorld('HardPhase') === 2;
    for (const id of Config.UPGRADE_ORDER) {
      if (hasMod('SinLampara') && id === 'Lamp') {
        continue;
      }
      // Modo difícil, Fase 2: la tienda ya no vende Pala, Detector ni Mochila (reparar sí se puede)
      const isCracked = readPlayer(player, `Cracked_${id}`) === true;
      if (inSurvival && !isCracked && Config.HardMode.SURVIVAL_LOCKED_UPGRADES.includes(id)) {
        continue;
      }
      const upgrade = Config.UPGRADES[id];
      const level = readPlayer(player, `Up_${id}`) ?? 0;
      const title = COPY.level(upgrade.name, level, upgrade.costs.size());

      if (readPlayer(player, `Cracked_${id}`) === true) {
        const levelCost = upgrade.costs[level - 1] ?? upgrade.costs[0];
        const repairCost = math.ceil(levelCost * rules().crackRepairCost);
        this.addRow(id, withWarning(title, COPY.cracked), upgrade.desc, {
          text: COPY.repair(Ui.money(repairCost)),
          color: Colors.peach,
          purchase: { kind: 'crack', id },
        });
        continue;
      }

      const nextLevelCost = upgrade.costs[level];
      if (nextLevelCost === undefined) {
        this.addRow(id, title, upgrade.desc, { text: COPY.max, color: Colors.paperDim });
      } else {
        this.addRow(id, title, upgrade.desc, {
          text: COPY.buy(Ui.money(nextLevelCost)),
          color: Colors.mint,
          purchase: { kind: 'upgrade', id },
        });
      }
    }
  }

  private showRefugeParts() {
    const pot = readWorld('Pot') ?? 0;
    if (pot > 0) {
      this.addHeader(COPY.pot(Ui.money(pot)));
    }

    const night = readWorld('DayNumber') ?? 1;
    for (const id of rules().partOrder) {
      const part = Config.REFUGE_PARTS[id];
      const state = readWorld(`Part_${id}`);

      if (state === 'owned') {
        this.addRow(id, part.name, part.desc, { text: COPY.owned, color: Colors.paperDim });
      } else if (state === 'broken' || state === 'stolen' || state === 'cracked') {
        const mult =
          state === 'cracked' || currentMode() === 'hard' ? rules().crackRepairCost : Config.REPAIR_COST;
        const repairCost = math.ceil(part.cost * mult);
        const warning = state === 'cracked' ? ' (agrietada)' : state === 'broken' ? COPY.broken : COPY.stolen;
        this.addRow(id, withWarning(part.name, warning), part.desc, {
          text: COPY.repair(Ui.money(repairCost)),
          color: Colors.peach,
          purchase: { kind: 'repair', id },
        });
      } else if (part.fromNight !== undefined && night < part.fromNight) {
        this.addRow(id, part.name, part.desc, {
          text: COPY.fromNight(part.fromNight),
          color: Colors.paperDim,
        });
      } else {
        this.addRow(id, part.name, part.desc, {
          text: COPY.buy(Ui.money(part.cost)),
          color: Colors.mint,
          purchase: { kind: 'part', id },
        });
      }
    }
  }

  private showConsumables() {
    const player = Players.LocalPlayer;
    const mode = currentMode();
    const isHard = mode === 'hard';
    const day = readWorld('DayNumber') ?? 1;
    const spiralDay = readPlayer(player, 'SpiralDay');
    const isSpiralDay = isHard && spiralDay !== undefined && spiralDay === day;
    const candlesBought = readPlayer(player, 'CandlesBoughtToday') ?? 0;

    for (const id of Config.consumableOrder(mode)) {
      const consumable = Config.consumableDef(id, mode);
      const ownedCount = readPlayer(player, `Item_${id}`) ?? 0;
      let cost = consumable.cost;
      if (isSpiralDay) {
        cost = math.ceil(cost * 0.5);
      }
      const isCandleSoldOut = id === 'Vela' && isHard && day >= 18 && candlesBought >= 3;
      let title = `${consumable.name}  ·  ${COPY.count(ownedCount)}`;
      if (isSpiralDay) {
        title += '  (-50%)';
      }

      if (isCandleSoldOut) {
        this.addRow(id, title, consumable.desc, {
          text: 'Agotadas',
          color: Colors.paperDim,
        });
      } else {
        this.addRow(id, title, consumable.desc, {
          text: COPY.buy(Ui.money(cost)),
          color: Colors.mint,
          purchase: { kind: 'item', id },
        });
      }
    }
  }
}

export function startShopUi() {
  new ShopWindow().start();
}
