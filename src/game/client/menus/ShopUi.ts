// Tienda del refugio (server/Shop): tres pestañas (LB / RB con mando).
//   Mejoras  las tuyas, con su nivel; una agrietada (por morir) se repara aquí
//   Refugio  las partes compartidas (Puerta, Cerca, Luces, Paredes, Alarma, Refuerzo): comprar o
//            reparar. El bote de la mesa paga primero.
//   Cosas    consumibles baratos (Vela, Venda)
// La bolsa se vende en el contenedor del refugio, no aquí. Al comprar se rehace la lista sin
// perder el botón elegido con el mando (Ui.rebuildKeepingSelection).
import { Players, Workspace } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import { Colors, Fonts } from 'common/shared/Theme';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { SystemLines } from 'game/shared/story/SystemLines';
import { readPlayer, readWorld } from 'game/shared/WorldState';

type ShopTabId = 'upgrades' | 'refuge' | 'items';

const COPY = SystemLines.shopUi;
const TABS: Ui.TabDefinition[] = [
  {
    id: 'upgrades',
    label: COPY.tabs.upgrades,
  },
  {
    id: 'refuge',
    label: COPY.tabs.refuge,
  },
  {
    id: 'items',
    label: COPY.tabs.items,
  },
];

// Multiplicador de venta de hoy (como lo calcula el servidor, sin la espiral personal).
function currentSellMultiplier(): number {
  const dayNumber = readWorld('DayNumber') ?? 1;
  let multiplier = Config.sellMult(dayNumber);
  const dayEvent = readWorld('DayEvent');
  if (dayEvent === 'Pago') {
    multiplier *= 1 + Config.EVENT.Pago.sellBonus;
  } else if (dayEvent === 'DiaSinFin') {
    multiplier *= Config.EVENT.DiaSinFin.sellMult;
  }
  return multiplier;
}

function isShopPlayerAttribute(name: string): boolean {
  return (
    name === 'Money' ||
    name.sub(1, 3) === 'Up_' ||
    name.sub(1, 8) === 'Cracked_' ||
    name.sub(1, 5) === 'Item_'
  );
}

function isShopWorldAttribute(name: string): boolean {
  return (
    name === 'Pot' ||
    name === 'DayNumber' ||
    name === 'DayEvent' ||
    name.sub(1, 5) === 'Part_'
  );
}

export function startShopUi() {
  const player = Players.LocalPlayer;
  const gui = Ui.screenGui('ShopUi');
  const { frame: panelFrame, body: list } = Ui.panel(
    gui,
    COPY.title,
    new Vector2(540, 560),
  );
  Ui.listLayout(list, 6);

  let currentTab: ShopTabId = 'upgrades';
  let order = 0;

  const nextOrder = (): number => {
    order += 1;
    return order;
  };

  const addHeader = (text: string) => {
    Ui.label(
      {
        Text: text,
        Size: new UDim2(1, 0, 0, 22),
        LayoutOrder: nextOrder(),
        TextXAlignment: Enum.TextXAlignment.Left,
        FontFace: Fonts.bodyBold,
        TextColor3: Colors.inkSoft,
      },
      list,
    );
  };

  const addRow = (
    id: string,
    title: string,
    description: string,
    buttonText?: string,
    color?: Color3,
    onClick?: () => void,
  ) => {
    Ui.row(list, {
      title,
      description,
      richText: true,
      order: nextOrder(),
      dim: buttonText === undefined || onClick === undefined,
      action:
        buttonText !== undefined
          ? {
              text: buttonText,
              color,
              name: `buy_${id}`,
              onClick: onClick ?? (() => {}),
            }
          : undefined,
    });
  };

  const showUpgrades = () => {
    for (const id of Config.UPGRADE_ORDER) {
      const definition = Config.UPGRADES[id];
      const level = readPlayer(player, `Up_${id}`) ?? 0;
      const cracked = readPlayer(player, `Cracked_${id}`) === true;
      let title = COPY.level(definition.name, level, definition.costs.size());

      if (cracked) {
        title += `  <font color="#dc465a">${COPY.cracked}</font>`;
        const baseCost = definition.costs[level - 1] ?? definition.costs[0];
        const repairCost = math.ceil(baseCost * Config.CRACK_REPAIR_COST);
        addRow(
          id,
          title,
          definition.desc,
          COPY.repair(Ui.money(repairCost)),
          Colors.peach,
          () => {
            Remotes.Buy.fireServer('crack', id);
          },
        );
      } else {
        const nextCost = definition.costs[level];
        if (nextCost !== undefined) {
          addRow(
            id,
            title,
            definition.desc,
            COPY.buy(Ui.money(nextCost)),
            Colors.mint,
            () => {
              Remotes.Buy.fireServer('upgrade', id);
            },
          );
        } else {
          addRow(
            id,
            title,
            definition.desc,
            COPY.max,
            Colors.paperDim,
            undefined,
          );
        }
      }
    }
  };

  const showRefugeParts = () => {
    const pot = readWorld('Pot') ?? 0;
    if (pot > 0) {
      addHeader(COPY.pot(Ui.money(pot)));
    }
    const night = readWorld('DayNumber') ?? 1;
    for (const id of Config.REFUGE_PART_ORDER) {
      const definition = Config.REFUGE_PARTS[id];
      const state = readWorld(`Part_${id}`);
      if (state === 'owned') {
        addRow(
          id,
          definition.name,
          definition.desc,
          COPY.owned,
          Colors.paperDim,
          undefined,
        );
      } else if (state === 'broken' || state === 'stolen') {
        const repairCost = math.ceil(definition.cost * Config.REPAIR_COST);
        const statusLabel = state === 'broken' ? COPY.broken : COPY.stolen;
        const title = `${definition.name}  <font color="#dc465a">${statusLabel}</font>`;
        addRow(
          id,
          title,
          definition.desc,
          COPY.repair(Ui.money(repairCost)),
          Colors.peach,
          () => {
            Remotes.Buy.fireServer('repair', id);
          },
        );
      } else if (
        definition.fromNight !== undefined &&
        night < definition.fromNight
      ) {
        addRow(
          id,
          definition.name,
          definition.desc,
          COPY.fromNight(definition.fromNight),
          Colors.paperDim,
          undefined,
        );
      } else {
        addRow(
          id,
          definition.name,
          definition.desc,
          COPY.buy(Ui.money(definition.cost)),
          Colors.mint,
          () => {
            Remotes.Buy.fireServer('part', id);
          },
        );
      }
    }
  };

  const showConsumables = () => {
    for (const id of Config.CONSUMABLE_ORDER) {
      const definition = Config.CONSUMABLES[id];
      const ownedCount = readPlayer(player, `Item_${id}`) ?? 0;
      const title = `${definition.name}  ·  ${COPY.count(ownedCount)}`;
      addRow(
        id,
        title,
        definition.desc,
        COPY.buy(Ui.money(definition.cost)),
        Colors.mint,
        () => {
          Remotes.Buy.fireServer('item', id);
        },
      );
    }
  };

  const refresh = () => {
    Ui.rebuildKeepingSelection(panelFrame, () => {
      Ui.clearList(list);
      order = 0;
      Ui.tabs(
        list,
        panelFrame,
        TABS,
        currentTab,
        (id) => {
          currentTab = id as ShopTabId;
          list.CanvasPosition = Vector2.zero;
          refresh();
        },
        nextOrder(),
      );
      const money = readPlayer(player, 'Money') ?? 0;
      addHeader(
        `${COPY.sellMult(currentSellMultiplier())}    ·    ${Ui.money(money)}`,
      );
      if (currentTab === 'upgrades') {
        showUpgrades();
      } else if (currentTab === 'refuge') {
        showRefugeParts();
      } else {
        showConsumables();
      }
    });
  };

  Remotes.OpenShop.onClient(() => {
    refresh();
    list.CanvasPosition = Vector2.zero;
    panelFrame.Visible = true;
  });

  player.AttributeChanged.Connect((name) => {
    if (panelFrame.Visible && isShopPlayerAttribute(name)) {
      refresh();
    }
  });

  Workspace.AttributeChanged.Connect((name) => {
    if (panelFrame.Visible && isShopWorldAttribute(name)) {
      refresh();
    }
  });
}
