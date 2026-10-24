// Caja de bengalas (docs/modo-dificil.md, sección 9): una caja cae en la zona
// de mayor calor del mapa. Da 3 bengalas al cavar en 1 solo golpe.
import { Workspace } from '@rbxts/services';
import * as LowPoly from 'common/shared/LowPoly';
import { Colors } from 'common/shared/Theme';
import type { DeckEvent, EventContext } from 'game/server/cycle/events/DeckEvent';
import { Consumables } from 'game/server/economy/Consumables';
import { Digging } from 'game/server/economy/Digging';
import { randomFieldPoint } from 'game/server/economy/digging/Field';
import { HeatMap } from 'game/server/hard/heat/HeatMap';
import { TerrainGen } from 'game/server/world/TerrainGen';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { HardEventCopy } from 'game/shared/story/hard/HardEventCopy';

const SPECIAL_KEY = 'caja_bengalas';

class CajaBengalasEvent implements DeckEvent {
  private boxModel?: Model;

  start(context: EventContext) {
    this.cleanup();

    const topCells = HeatMap.top5('route');
    const flatPos =
      topCells.size() > 0
        ? HeatMap.cellToWorld(topCells[0].cx, topCells[0].cz)
        : randomFieldPoint(context.rng);

    const groundY = TerrainGen.groundAt(flatPos.X, flatPos.Z);
    const pos = new Vector3(flatPos.X, groundY, flatPos.Z);

    const model = new Instance('Model');
    model.Name = 'CajaBengalas';
    const crate = LowPoly.part({
      Size: new Vector3(2.5, 1.8, 2.5),
      CFrame: new CFrame(pos.add(new Vector3(0, 0.9, 0))),
      Color: Colors.caramel,
      Material: Enum.Material.WoodPlanks,
      Anchored: true,
      CanCollide: true,
      Parent: model,
    });
    model.PrimaryPart = crate;
    model.Parent = Workspace;
    this.boxModel = model;

    Remotes.Marker.fireAll({
      key: SPECIAL_KEY,
      position: pos,
      label: 'Caja',
    });

    Digging.addSpecial(SPECIAL_KEY, pos, 5, Config.EVENT.CajaBengalas.hits, (player) => {
      Consumables.give(player, 'Bengala', Config.EVENT.CajaBengalas.count);
      Remotes.Notify.fireClient(player, HardEventCopy.lines.cajaDug);
      this.cleanup();
    });

    Remotes.Notify.fireAll(HardEventCopy.lines.cajaBengalas);
  }

  stop() {
    this.cleanup();
  }

  private cleanup() {
    Digging.removeSpecial(SPECIAL_KEY);
    Remotes.Marker.fireAll({ key: SPECIAL_KEY });
    if (this.boxModel) {
      this.boxModel.Destroy();
      this.boxModel = undefined;
    }
  }
}

export const CajaBengalas = new CajaBengalasEvent();
