// Vendedor nocturno (docs/modo-dificil.md, sección 9): a mitad de la noche abre 60 s
// una tienda lejos del refugio. Vende velas y vendas a mitad de precio. Comprar hace ruido.
import { Workspace } from '@rbxts/services';
import * as LowPoly from 'common/shared/LowPoly';
import * as Sfx from 'common/shared/Sfx';
import { Colors } from 'common/shared/Theme';
import { DayNight } from 'game/server/cycle/DayNight';
import { cardPrompt } from 'game/server/cycle/events/CardKit';
import type { DeckEvent, EventContext } from 'game/server/cycle/events/DeckEvent';
import { Consumables } from 'game/server/economy/Consumables';
import { randomFieldPoint } from 'game/server/economy/digging/Field';
import { Noise } from 'game/server/hard/Noise';
import { PlayerData } from 'game/server/run/PlayerData';
import { TerrainGen } from 'game/server/world/TerrainGen';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { HardEventCopy } from 'game/shared/story/hard/HardEventCopy';

const MARKER_KEY = 'vendedor_nocturno';

class VendedorNocturnoEvent implements DeckEvent {
  private activeThread?: thread;
  private stallModel?: Model;
  private promptConns: RBXScriptConnection[] = [];

  start(context: EventContext) {
    this.cleanup();

    this.activeThread = task.spawn(() => {
      while (DayNight.getPhase() === 'Night' && DayNight.progress() < 0.5) {
        task.wait(1);
      }
      if (DayNight.getPhase() !== 'Night') {
        return;
      }

      this.spawnStall(context.rng);
      task.wait(Config.EVENT.VendedorNocturno.duration);
      this.closeStall();
    });
  }

  stop() {
    this.cleanup();
  }

  private spawnStall(rng: Random) {
    const pt = randomFieldPoint(rng);
    const groundY = TerrainGen.groundAt(pt.X, pt.Z);
    const pos = new Vector3(pt.X, groundY, pt.Z);

    const model = new Instance('Model');
    model.Name = 'VendedorNocturno';

    const counter = LowPoly.part({
      Size: new Vector3(4, 2, 2.5),
      CFrame: new CFrame(pos.add(new Vector3(0, 1, 0))),
      Color: Colors.plum,
      Material: Enum.Material.Wood,
      Anchored: true,
      CanCollide: true,
      Parent: model,
    });
    model.PrimaryPart = counter;

    // Linterna / luz sobre el puesto
    const lantern = LowPoly.part({
      Size: new Vector3(0.6, 0.8, 0.6),
      CFrame: new CFrame(pos.add(new Vector3(0, 2.4, 0))),
      Color: Colors.butter,
      Material: Enum.Material.Neon,
      Anchored: true,
      CanCollide: false,
      Parent: model,
    });
    const light = new Instance('PointLight');
    light.Color = Colors.butter;
    light.Range = 25;
    light.Brightness = 2;
    light.Parent = lantern;

    // Soportes para los dos prompts
    const leftPart = LowPoly.part({
      Size: new Vector3(1, 1, 1),
      CFrame: new CFrame(pos.add(new Vector3(-1.2, 2.2, 0))),
      Transparency: 1,
      CanCollide: false,
      Parent: model,
    });
    const rightPart = LowPoly.part({
      Size: new Vector3(1, 1, 1),
      CFrame: new CFrame(pos.add(new Vector3(1.2, 2.2, 0))),
      Transparency: 1,
      CanCollide: false,
      Parent: model,
    });

    const candlePrompt = cardPrompt(leftPart, {
      action: HardEventCopy.prompts.vendedorVela,
      distance: 9,
    });
    const bandagePrompt = cardPrompt(rightPart, {
      action: HardEventCopy.prompts.vendedorVenda,
      distance: 9,
    });

    this.promptConns.push(
      candlePrompt.Triggered.Connect((player) => {
        this.buyItem(player, 'Vela', Config.EVENT.VendedorNocturno.candlePrice, pos);
      }),
    );
    this.promptConns.push(
      bandagePrompt.Triggered.Connect((player) => {
        this.buyItem(player, 'Venda', Config.EVENT.VendedorNocturno.bandagePrice, pos);
      }),
    );

    model.Parent = Workspace;
    this.stallModel = model;

    Remotes.Marker.fireAll({
      key: MARKER_KEY,
      position: pos,
      label: 'Vendedor',
    });
    Remotes.Notify.fireAll(HardEventCopy.lines.vendedorAbierto);
  }

  private buyItem(player: Player, id: string, price: number, stallPos: Vector3) {
    const profile = PlayerData.get(player);
    if (!profile || profile.money < price) {
      Remotes.Notify.fireClient(player, HardEventCopy.lines.vendedorFaltaDinero);
      return;
    }

    PlayerData.addMoney(player, -price);
    Consumables.give(player, id, 1);
    Noise.emit(stallPos, Config.HardMode.NOISE_TRADE, 'trade', player);
    Sfx.at(stallPos, 'coin');
    Remotes.Notify.fireClient(player, HardEventCopy.lines.vendedorComprar(id));
  }

  private closeStall() {
    this.cleanupStall();
    Remotes.Notify.fireAll(HardEventCopy.lines.vendedorCerrado);
  }

  private cleanupStall() {
    for (const conn of this.promptConns) {
      conn.Disconnect();
    }
    this.promptConns = [];

    Remotes.Marker.fireAll({ key: MARKER_KEY });
    if (this.stallModel) {
      this.stallModel.Destroy();
      this.stallModel = undefined;
    }
  }

  private cleanup() {
    if (this.activeThread) {
      task.cancel(this.activeThread);
      this.activeThread = undefined;
    }
    this.cleanupStall();
  }
}

export const VendedorNocturno = new VendedorNocturnoEvent();
