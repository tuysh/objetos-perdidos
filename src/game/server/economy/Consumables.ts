// Consumibles baratos (docs/diseno-loop.md, sección 8): siempre hay algo que comprar.
//   Vela  CANDLE_TIME s de luz donde la dejes (sirve para la Vigilia; el visitante puede pedirte la última)
//   Venda cura BANDAGE_HEAL de vida
// Son herramientas de la mochila con su cantidad en el nombre ("Vela ×2"); al usarlas se gastan.
// La cantidad vive en PlayerData (consumables) y se replica como atributo Item_<id>.
// Lo usan Shop (al comprar, refresh) y el Visitante (take de la última vela).
import { Debris, Players, Workspace } from '@rbxts/services';
import * as LowPoly from 'common/shared/LowPoly';
import * as Sfx from 'common/shared/Sfx';
import { Signal } from 'common/shared/Signal';
import { PlayerData } from 'game/server/run/PlayerData';
import { Run } from 'game/server/run/Run';
import * as ItemsLook from 'game/shared/appearances/Items';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { HardStory } from 'game/shared/story/hard/HardStory';
import { SystemLines } from 'game/shared/story/SystemLines';
import { writePlayer } from 'game/shared/WorldState';

// Con mando, RT y la activación de la herramienta pueden llegar juntas: un uso cada tanto.
const USE_DEBOUNCE = 0.4;
const TOOL_ATTRIBUTE = 'Consumable'; // en el Tool: qué consumible es (lo lee también el Hotbar)

class ConsumableItems {
  // Alguien dejó una vela encendida.
  readonly candlePlaced = new Signal<[player: Player, position: Vector3]>();

  private candleFolder?: Folder;
  private readonly lastUse = new Map<Player, number>();
  private readonly handlers = new Map<string, (player: Player) => boolean | void>();

  registerUse(id: string, handler: (player: Player) => boolean | void) {
    this.handlers.set(id, handler);
  }

  // Gasta uno. true si tenía.
  take(player: Player, id: string): boolean {
    const profile = PlayerData.get(player);
    if (!profile || (profile.consumables[id] ?? 0) <= 0) {
      return false;
    }
    profile.consumables[id] -= 1;
    PlayerData.sync(player);
    this.refresh(player);
    return true;
  }

  // Da cantidad de un consumible al jugador.
  give(player: Player, id: string, amount = 1) {
    const profile = PlayerData.get(player);
    if (!profile) {
      return;
    }
    profile.consumables[id] = (profile.consumables[id] ?? 0) + amount;
    PlayerData.sync(player);
    this.refresh(player);
  }

  // Una vela encendida en `position` (la llama es una pirámide de neón). Sin `seconds`, no se apaga.
  placeCandle(position: Vector3, seconds?: number, radius = 16): Model {
    const model = ItemsLook.build('Vela', new CFrame(position), 1.6);
    const flame = LowPoly.part(
      {
        Color: Color3.fromRGB(255, 190, 120),
        Material: Enum.Material.Neon,
        Parent: model,
      },
      {
        Name: 'Llama',
        Size: new Vector3(0.25, 0.45, 0.25),
        CFrame: new CFrame(position.add(new Vector3(0, 1.4, 0))).mul(CFrame.Angles(0, math.rad(45), 0)),
      },
    );
    const light = new Instance('PointLight');
    light.Color = Color3.fromRGB(255, 200, 150);
    light.Range = radius;
    light.Brightness = 1.4;
    light.Parent = flame;
    model.Parent = this.candleFolder;
    if (seconds !== undefined) {
      Debris.AddItem(model, seconds);
    }
    return model;
  }

  // Asegura que la mochila tenga una herramienta por consumible (con su cantidad en el nombre).
  refresh(player: Player) {
    const backpack = player.FindFirstChildOfClass('Backpack');
    if (!backpack) {
      return;
    }
    const profile = PlayerData.get(player);
    for (const id of Config.consumableOrder(Run.mode())) {
      const count = profile?.consumables[id] ?? 0;
      let tool = this.findTool(id, backpack) ?? this.findTool(id, player.Character);
      if (count <= 0) {
        tool?.Destroy();
        continue;
      }
      if (!tool) {
        tool = this.makeTool(id);
        tool.Parent = backpack;
      }
      tool.Name = `${Config.consumableDef(id, Run.mode()).name} ×${count}`;
    }
  }

  start() {
    this.candleFolder = new Instance('Folder');
    this.candleFolder.Name = 'Velas';
    this.candleFolder.Parent = Workspace;

    const hook = (player: Player) => {
      player.CharacterAdded.Connect(() => task.defer(() => this.refresh(player)));
    };
    Players.PlayerAdded.Connect(hook);
    for (const player of Players.GetPlayers()) {
      hook(player);
    }
    Players.PlayerRemoving.Connect((player) => this.lastUse.delete(player));
  }

  private findTool(id: string, container?: Instance): Tool | undefined {
    return container
      ?.GetChildren()
      .find((child): child is Tool => child.IsA('Tool') && child.GetAttribute(TOOL_ATTRIBUTE) === id);
  }

  private makeTool(id: Config.ConsumableId): Tool {
    const tool = new Instance('Tool');
    tool.CanBeDropped = false;
    tool.ToolTip = Config.consumableDef(id, Run.mode()).desc;
    tool.SetAttribute(TOOL_ATTRIBUTE, id);
    if (id === 'Vela') {
      const handle = new Instance('Part');
      handle.Name = 'Handle';
      handle.Size = new Vector3(0.3, 0.9, 0.3);
      handle.Transparency = 1;
      handle.CanCollide = false;
      handle.Parent = tool;
      const look = ItemsLook.build('Vela', handle.CFrame.mul(new CFrame(0, -0.45, 0)), 0.9, tool);
      LowPoly.attach(look, handle);

      if (Run.isHard()) {
        let handLight: PointLight | undefined;
        tool.Equipped.Connect(() => {
          if (!handLight) {
            handLight = new Instance('PointLight');
            handLight.Name = 'HandLight';
            handLight.Color = Color3.fromRGB(255, 200, 150);
            handLight.Range = Config.HardMode.CANDLE_RADIUS;
            handLight.Brightness = 1.4;
            handLight.Parent = handle;
          }
        });
        tool.Unequipped.Connect(() => {
          handLight?.Destroy();
          handLight = undefined;
        });
      }
    } else if (id === 'Radio' || id === 'LataTiro' || id === 'Piedra' || id === 'Bengala' || id === 'Cepo') {
      const handle = new Instance('Part');
      handle.Name = 'Handle';
      handle.Size = new Vector3(0.5, 0.5, 0.5);
      handle.Transparency = 1;
      handle.CanCollide = false;
      handle.Parent = tool;
      const look = ItemsLook.build(id, handle.CFrame, 0.9, tool);
      LowPoly.attach(look, handle);
    } else {
      tool.RequiresHandle = false;
    }
    tool.Activated.Connect(() => {
      const player = Players.GetPlayerFromCharacter(tool.Parent);
      if (player) {
        this.use(player, id);
      }
    });
    return tool;
  }

  private use(player: Player, id: Config.ConsumableId) {
    const now = os.clock();
    const last = this.lastUse.get(player);
    if (last !== undefined && now - last < USE_DEBOUNCE) {
      return;
    }
    this.lastUse.set(player, now);

    const character = player.Character;
    const humanoid = character?.FindFirstChildOfClass('Humanoid');
    const root = character?.FindFirstChild('HumanoidRootPart') as BasePart | undefined;
    if (!character || !humanoid || !root || humanoid.Health <= 0) {
      return;
    }

    if (id === 'Venda') {
      if (humanoid.Health >= humanoid.MaxHealth) {
        Remotes.Notify.fireClient(player, SystemLines.items.fullHealth);
        return;
      }
      const profile = PlayerData.get(player);
      if (!profile || (profile.consumables[id] ?? 0) <= 0) {
        return;
      }
      if (Run.isHard()) {
        writePlayer(player, 'Frozen', true);
        PlayerData.refresh(player);
        Remotes.Notify.fireClient(player, HardStory.bandageHealing);
        task.wait(Config.HardMode.BANDAGE_TIME);
        if (!player.IsDescendantOf(Players)) {
          return;
        }
        writePlayer(player, 'Frozen', false);
        PlayerData.refresh(player);
        const currentHum = player.Character?.FindFirstChildOfClass('Humanoid');
        const currentRoot = player.Character?.FindFirstChild('HumanoidRootPart') as BasePart | undefined;
        if (currentHum && currentHum.Health > 0) {
          if (this.take(player, id)) {
            currentHum.Health = math.min(
              currentHum.MaxHealth,
              currentHum.Health + Config.HardMode.BANDAGE_HEAL,
            );
            if (currentRoot) {
              Sfx.at(currentRoot, 'bandage', { volume: 0.8, maxDistance: 30 });
            }
          }
        }
      } else {
        if (!this.take(player, id)) {
          return;
        }
        humanoid.Health = math.min(humanoid.MaxHealth, humanoid.Health + Config.BANDAGE_HEAL);
        Sfx.at(root, 'bandage', { volume: 0.8, maxDistance: 30 });
      }
    } else if (id === 'Vela') {
      if (!this.take(player, id)) {
        return;
      }
      const isHard = Run.isHard();
      const seconds = isHard ? Config.HardMode.CANDLE_BURN_TIME : Config.CANDLE_TIME;
      const radius = isHard ? Config.HardMode.CANDLE_RADIUS : 16;
      // La vela va en el suelo bajo el jugador
      const params = new RaycastParams();
      params.FilterType = Enum.RaycastFilterType.Exclude;
      params.FilterDescendantsInstances = [character];
      const hit = Workspace.Raycast(root.Position, new Vector3(0, -10, 0), params);
      const position = hit ? hit.Position : root.Position.sub(new Vector3(0, 3, 0));
      this.placeCandle(position, seconds, radius);
      if (!isHard) {
        Sfx.at(position, 'candle', { volume: 0.8, maxDistance: 40 });
      }
      this.candlePlaced.fire(player, position);
    } else {
      const handler = this.handlers.get(id);
      if (handler) {
        handler(player);
      }
    }
  }
}

export const Consumables = new ConsumableItems();
