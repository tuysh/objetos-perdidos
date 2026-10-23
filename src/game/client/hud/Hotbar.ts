// Barra de herramientas propia (la mochila de Roblox está apagada, ver common/client/Shell): la
// pala, las velas y las vendas, cada una en 3D dentro de su ranura con cuántas quedan.
//   Elegir: 1 · 2 · 3 (otra vez = guardarla) · LB / RB con mando · tocar la ranura
//   Usar:   clic (la herramienta de siempre) · RT con mando · el botón redondo en táctil
// Al aparecer, la pala ya está en la mano: cavar es lo que más se hace.
import { ContextActionService, Players, RunService } from '@rbxts/services';
import {
  InputModeChanged,
  inputMode,
  isTenFoot,
  rumble,
} from 'common/client/Input';
import * as Ui from 'common/client/ui';
import * as Sfx from 'common/shared/Sfx';
import { Colors, Fonts } from 'common/shared/Theme';
import * as DigLook from 'game/shared/appearances/Dig';
import * as ItemsLook from 'game/shared/appearances/Items';
import * as Config from 'game/shared/Config';
import { SystemLines } from 'game/shared/story/SystemLines';
import { readPlayer } from 'game/shared/WorldState';

const SLOT_SIZE = 66;
const SLOT_KEYS: Enum.KeyCode[] = [
  Enum.KeyCode.One,
  Enum.KeyCode.Two,
  Enum.KeyCode.Three,
];
const USE_LABELS = SystemLines.hotbar.use;

interface HotbarSlot {
  kind: string;
  frame: Frame;
  count: TextLabel;
  model: Model;
  stroke: UIStroke;
  rtGlyph: Frame;
}

// Devuelve el Humanoid vivo del jugador local, si existe.
function getAliveHumanoid(player: Player): Humanoid | undefined {
  const character = player.Character;
  const humanoid = character?.FindFirstChildOfClass('Humanoid');
  return humanoid && humanoid.Health > 0 ? humanoid : undefined;
}

// Comprueba si una instancia es la herramienta que corresponde a `kind` ("Pala", "Vela", "Venda").
function isToolOfKind(instance: Instance, kind: string): instance is Tool {
  if (!instance.IsA('Tool')) {
    return false;
  }
  if (kind === 'Pala') {
    return instance.Name === 'Pala';
  }
  return instance.GetAttribute('Consumable') === kind;
}

// Busca la herramienta `kind` en el personaje o en la mochila del jugador.
function findToolForKind(player: Player, kind: string): Tool | undefined {
  const containers = [
    player.Character,
    player.FindFirstChildOfClass('Backpack'),
  ];
  for (const container of containers) {
    if (!container) {
      continue;
    }
    for (const child of container.GetChildren()) {
      if (isToolOfKind(child, kind)) {
        return child;
      }
    }
  }
  return undefined;
}

// Devuelve la herramienta que el jugador tiene equipada en la mano.
function getEquippedTool(player: Player): Tool | undefined {
  return player.Character?.FindFirstChildOfClass('Tool');
}

// Construye el modelo 3D que gira dentro del ViewportFrame de una ranura.
function buildSlotIconModel(kind: string): Model {
  const model = new Instance('Model');
  if (kind === 'Pala') {
    const shovel = DigLook.shovel('Icono');
    for (const descendant of shovel.GetDescendants()) {
      if (descendant.IsA('BasePart')) {
        descendant.Anchored = true;
        descendant.Parent = model;
      }
    }
    shovel.Destroy();
    const tilt = CFrame.Angles(0, 0, math.rad(35));
    model.WorldPivot = tilt;
    model.PivotTo(tilt);
  } else {
    const built = ItemsLook.build(kind, CFrame.identity, 2.2);
    for (const child of built.GetChildren()) {
      child.Parent = model;
    }
    built.Destroy();
    const [boundingCf] = model.GetBoundingBox();
    model.WorldPivot = new CFrame(boundingCf.Position);
  }
  return model;
}

// Al reaparecer el personaje, equipa la pala automáticamente si no lleva nada en la mano.
function autoEquipShovel(player: Player, character: Model) {
  const backpack = player.WaitForChild('Backpack', 10);
  const shovel = backpack?.WaitForChild('Pala', 10);
  const humanoid = character.WaitForChild('Humanoid', 10);
  if (
    shovel &&
    shovel.IsA('Tool') &&
    humanoid &&
    humanoid.IsA('Humanoid') &&
    character.Parent &&
    !character.FindFirstChildOfClass('Tool')
  ) {
    humanoid.EquipTool(shovel);
  }
}

export function startHotbar() {
  const player = Players.LocalPlayer;
  const slots: HotbarSlot[] = [];
  let rtHeld = false;

  const equipKind = (kind: string, toggle: boolean) => {
    const humanoid = getAliveHumanoid(player);
    const tool = findToolForKind(player, kind);
    if (!humanoid || !tool) {
      Sfx.play('ui.error', {
        volume: 0.35,
      });
      return;
    }
    if (tool.Parent === humanoid.Parent) {
      if (toggle) {
        humanoid.UnequipTools();
        Sfx.play('ui.back', {
          volume: 0.3,
        });
      }
      return;
    }
    humanoid.EquipTool(tool);
    Sfx.play('ui.tab', {
      volume: 0.4,
    });
  };

  const useCurrentTool = () => {
    const tool = getEquippedTool(player);
    if (!tool) {
      equipKind('Pala', false);
      task.defer(() => {
        getEquippedTool(player)?.Activate();
      });
      return;
    }
    tool.Activate();
  };

  const makeSlot = (
    parent: Instance,
    index: number,
    kind: string,
  ): HotbarSlot => {
    const order = index + 1;
    const frame = Ui.card(
      {
        Name: `Slot${order}`,
        Size: UDim2.fromOffset(SLOT_SIZE, SLOT_SIZE),
        LayoutOrder: order,
      },
      parent,
    );
    const stroke = frame.FindFirstChildOfClass('UIStroke')!;
    const view = Ui.make(
      'ViewportFrame',
      {
        Size: new UDim2(1, -8, 1, -8),
        Position: UDim2.fromOffset(4, 4),
        BackgroundTransparency: 1,
        Ambient: Color3.fromRGB(200, 190, 200),
        LightColor: Color3.fromRGB(255, 245, 235),
        LightDirection: new Vector3(-1, -1, -1),
      },
      frame,
    );
    const model = buildSlotIconModel(kind);
    model.Parent = view;

    const [cf, size] = model.GetBoundingBox();
    const camera = Ui.make(
      'Camera',
      {
        FieldOfView: 30,
      },
      view,
    );
    const distance = (size.Magnitude / (2 * math.tan(math.rad(15)))) * 0.9;
    camera.CFrame = CFrame.lookAt(
      cf.Position.add(new Vector3(0.55, 0.45, -1).Unit.mul(distance)),
      cf.Position,
    );
    view.CurrentCamera = camera;

    const count = Ui.label(
      {
        Size: UDim2.fromOffset(32, 18),
        Position: new UDim2(1, -4, 1, -3),
        AnchorPoint: new Vector2(1, 1),
        TextXAlignment: Enum.TextXAlignment.Right,
        FontFace: Fonts.bodyBold,
        ZIndex: 3,
      },
      frame,
    );
    Ui.glyph(
      SLOT_KEYS[index],
      undefined,
      {
        Size: UDim2.fromOffset(0, 20),
        Position: UDim2.fromOffset(-6, -6),
        ZIndex: 4,
      },
      frame,
    );
    const rtGlyph = Ui.glyph(
      undefined,
      Enum.KeyCode.ButtonR2,
      {
        Size: UDim2.fromOffset(0, 20),
        Position: new UDim2(1, 6, 0, -6),
        AnchorPoint: new Vector2(1, 0),
        ZIndex: 4,
      },
      frame,
    );
    Ui.clickArea(frame, () => {
      equipKind(kind, inputMode() !== 'touch');
    });
    return {
      kind,
      frame,
      count,
      model,
      stroke,
      rtGlyph,
    };
  };

  const gui = Ui.screenGui('Hotbar');
  gui.DisplayOrder = 5;
  const bar = Ui.make(
    'Frame',
    {
      Size: UDim2.fromOffset(3 * SLOT_SIZE + 2 * 10, SLOT_SIZE),
      Position: new UDim2(0.5, 0, 1, isTenFoot() ? -20 : -14),
      AnchorPoint: new Vector2(0.5, 1),
      BackgroundTransparency: 1,
    },
    gui,
  );
  Ui.fitToScreen(bar);
  Ui.listLayout(bar, 10, Enum.FillDirection.Horizontal);

  const kinds: string[] = [
    'Pala',
    ...Config.CONSUMABLE_ORDER,
  ];
  kinds.forEach((kind, index) => {
    slots.push(makeSlot(bar, index, kind));
  });

  Ui.glyph(
    undefined,
    Enum.KeyCode.ButtonL1,
    {
      Size: UDim2.fromOffset(0, 26),
      Position: new UDim2(0, -10, 0.5, 0),
      AnchorPoint: new Vector2(1, 0.5),
    },
    bar,
  );
  Ui.glyph(
    undefined,
    Enum.KeyCode.ButtonR1,
    {
      Size: UDim2.fromOffset(0, 26),
      Position: new UDim2(1, 10, 0.5, 0),
      AnchorPoint: new Vector2(0, 0.5),
    },
    bar,
  );

  // Táctil: un botón redondo grande para usar lo que tienes en la mano
  const useButton = Ui.button(
    USE_LABELS.dig,
    {
      Name: 'Use',
      Size: UDim2.fromOffset(96, 96),
      Position: new UDim2(1, -24, 1, -150),
      AnchorPoint: new Vector2(1, 1),
      BackgroundColor3: Colors.butter,
      Visible: false,
    },
    gui,
    useCurrentTool,
  );
  const useCorner = useButton.FindFirstChildOfClass('UICorner');
  if (useCorner) {
    useCorner.CornerRadius = new UDim(0.5, 0);
  }
  Ui.fitToScreen(useButton);

  const refresh = () => {
    const current = getEquippedTool(player);
    const isGamepad = inputMode() === 'gamepad';
    for (const slot of slots) {
      const have = findToolForKind(player, slot.kind) !== undefined;
      const isEquipped =
        current !== undefined && isToolOfKind(current, slot.kind);
      const itemCount =
        slot.kind === 'Pala'
          ? undefined
          : (readPlayer(player, `Item_${slot.kind}`) ?? 0);
      slot.count.Text = itemCount !== undefined ? `×${itemCount}` : '';
      let bgColor = Colors.paperDim;
      if (isEquipped) {
        bgColor = Colors.butter;
      } else if (have) {
        bgColor = Colors.paper;
      }
      slot.frame.BackgroundColor3 = bgColor;
      slot.stroke.Color = isEquipped ? Colors.rose : Colors.ink;
      slot.stroke.Thickness = isEquipped ? 3 : 2;
      slot.frame.BackgroundTransparency = have ? 0 : 0.35;
      slot.rtGlyph.Visible = isGamepad && isEquipped;
    }
    if (current && current.Name === 'Pala') {
      useButton.Text = USE_LABELS.dig;
    } else if (current && current.GetAttribute('Consumable') === 'Vela') {
      useButton.Text = USE_LABELS.candle;
    } else if (current) {
      useButton.Text = USE_LABELS.bandage;
    } else {
      useButton.Text = USE_LABELS.dig;
    }
    useButton.Visible =
      inputMode() === 'touch' && getAliveHumanoid(player) !== undefined;
  };

  const cycleOwnedTools = (direction: number) => {
    const ownedKinds: string[] = [];
    for (const slot of slots) {
      if (findToolForKind(player, slot.kind)) {
        ownedKinds.push(slot.kind);
      }
    }
    if (ownedKinds.size() === 0) {
      return;
    }

    const current = getEquippedTool(player);
    let currentIndex = -1;
    ownedKinds.forEach((kind, index) => {
      if (current && isToolOfKind(current, kind)) {
        currentIndex = index;
      }
    });
    const nextIndex =
      (currentIndex + direction + ownedKinds.size()) % ownedKinds.size();
    equipKind(ownedKinds[nextIndex], false);
  };

  ContextActionService.BindAction(
    'HotbarKeys',
    (_, state, input) => {
      if (state === Enum.UserInputState.Begin) {
        const index = SLOT_KEYS.indexOf(input.KeyCode);
        if (index >= 0 && slots[index]) {
          equipKind(slots[index].kind, true);
        }
      }
      return Enum.ContextActionResult.Pass;
    },
    false,
    ...SLOT_KEYS,
  );

  ContextActionService.BindAction(
    'HotbarCycle',
    (_, state, input) => {
      if (
        state !== Enum.UserInputState.Begin ||
        Ui.isModalOpen() ||
        !getAliveHumanoid(player)
      ) {
        return Enum.ContextActionResult.Pass;
      }
      rumble(0.12, 0.035, false);
      cycleOwnedTools(input.KeyCode === Enum.KeyCode.ButtonL1 ? -1 : 1);
      return Enum.ContextActionResult.Sink;
    },
    false,
    Enum.KeyCode.ButtonL1,
    Enum.KeyCode.ButtonR1,
  );

  ContextActionService.BindAction(
    'HotbarUse',
    (_, state) => {
      if (
        state === Enum.UserInputState.End ||
        state === Enum.UserInputState.Cancel
      ) {
        rtHeld = false;
        return Enum.ContextActionResult.Pass;
      }
      if (
        state !== Enum.UserInputState.Begin ||
        Ui.isModalOpen() ||
        !getAliveHumanoid(player)
      ) {
        return Enum.ContextActionResult.Pass;
      }
      rtHeld = true;
      useCurrentTool();
      task.spawn(() => {
        while (rtHeld) {
          task.wait(0.42);
          if (!rtHeld || Ui.isModalOpen() || !getAliveHumanoid(player)) {
            break;
          }
          const current = getEquippedTool(player);
          if (current && current.Name === 'Pala') {
            current.Activate();
          } else {
            break;
          }
        }
      });
      return Enum.ContextActionResult.Sink;
    },
    false,
    Enum.KeyCode.ButtonR2,
  );

  const watchContainer = (container?: Instance) => {
    if (!container) {
      return;
    }
    container.ChildAdded.Connect(refresh);
    container.ChildRemoved.Connect(refresh);
  };

  player.CharacterAdded.Connect((character) => {
    watchContainer(character);
    task.spawn(autoEquipShovel, player, character);
    task.defer(refresh);
  });
  player.ChildAdded.Connect((child) => {
    if (child.IsA('Backpack')) {
      watchContainer(child);
      task.defer(refresh);
    }
  });
  watchContainer(player.FindFirstChildOfClass('Backpack'));
  if (player.Character) {
    watchContainer(player.Character);
    task.spawn(autoEquipShovel, player, player.Character);
  }
  player.AttributeChanged.Connect((attributeName) => {
    if (attributeName.sub(1, 5) === 'Item_') {
      refresh();
    }
  });
  InputModeChanged.connect(refresh);
  refresh();

  // La cosa que tienes en la mano gira despacio en su ranura
  RunService.RenderStepped.Connect(() => {
    const current = getEquippedTool(player);
    for (const slot of slots) {
      if (current && isToolOfKind(current, slot.kind)) {
        slot.model.PivotTo(
          slot.model.GetPivot().mul(CFrame.Angles(0, 0.02, 0)),
        );
      }
    }
  });
}
