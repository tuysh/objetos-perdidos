// La luz de la primera Luna roja de la partida (docs/diseno-loop.md, sección 10): una columna de
// luz cálida dentro del mapa, en dirección a la casa lejana. Quien entra en su círculo ve la
// visión (~20 s a pantalla completa) y la criatura lo ignora mientras tanto. La crea y la quita
// Nights; dura hasta que termina esa noche.
import { Players, Workspace } from '@rbxts/services';
import { Collection } from 'common/server/Collection';
import * as LowPoly from 'common/shared/LowPoly';
import { TerrainGen } from 'game/server/world/TerrainGen';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { writePlayer } from 'game/shared/WorldState';
import { DayNight } from './DayNight';

const LIGHT_COLOR = Color3.fromRGB(255, 190, 120);
const ENTER_RADIUS = 6;
const VISION_SECONDS = 24; // la visión dura ~20 s; InVision cubre también la entrada y la salida

export class RedMoonPillar {
  private readonly model = new Instance('Model');
  private readonly base: Vector3;
  private readonly seen = new Set<Player>(); // la visión sale una vez por jugador

  constructor(private readonly night: number) {
    const hill = TerrainGen.HOUSE_HILL;
    const flatDirection = new Vector3(hill.X, 0, hill.Z);
    const direction =
      flatDirection.Magnitude > 0.1
        ? flatDirection.Unit
        : new Vector3(0, 0, -1);
    const flat = direction.mul(Config.MAP_SIZE / 2 - 30);
    this.base = new Vector3(
      flat.X,
      TerrainGen.groundAt(flat.X, flat.Z),
      flat.Z,
    );
    this.build();
    task.spawn(() => {
      return this.watch();
    });
  }

  destroy() {
    this.model.Destroy();
  }

  private build() {
    const model = this.model;
    model.Name = 'LuzLunaRoja';
    const cylinder = (size: Vector3, height: number, transparency: number) => {
      return LowPoly.part({
        Material: Enum.Material.Neon,
        Color: LIGHT_COLOR,
        Transparency: transparency,
        Shape: Enum.PartType.Cylinder,
        Size: size,
        CFrame: new CFrame(this.base.add(new Vector3(0, height, 0))).mul(
          CFrame.Angles(0, 0, math.rad(90)),
        ),
        Parent: model,
      });
    };
    const core = cylinder(new Vector3(400, 3, 3), 200, 0.2);
    cylinder(new Vector3(400, 10, 10), 200, 0.8);
    cylinder(new Vector3(0.4, 12, 12), 0.2, 0.3); // círculo en el suelo
    const light = new Instance('PointLight');
    light.Color = Color3.fromRGB(255, 170, 110);
    light.Range = 40;
    light.Brightness = 3;
    light.Parent = cylinder(new Vector3(1, 1, 1), 3, 1);
    model.PrimaryPart = core;
    model.Parent = Workspace;
  }

  private watch() {
    while (
      this.model.Parent &&
      DayNight.getDay() === this.night &&
      DayNight.getPhase() === 'Night'
    ) {
      for (const player of Players.GetPlayers()) {
        if (!this.seen.has(player) && this.isInside(player)) {
          this.showVision(player);
        }
      }
      task.wait(0.25);
    }
  }

  private isInside(player: Player): boolean {
    const root = player.Character?.FindFirstChild('HumanoidRootPart') as
      | BasePart
      | undefined;
    if (!root) {
      return false;
    }
    const offset = new Vector3(
      root.Position.X - this.base.X,
      0,
      root.Position.Z - this.base.Z,
    );
    return offset.Magnitude <= ENTER_RADIUS;
  }

  private showVision(player: Player) {
    this.seen.add(player);
    writePlayer(player, 'InVision', true);
    task.delay(VISION_SECONDS, () => {
      return writePlayer(player, 'InVision', undefined);
    });
    Remotes.Vision.fireClient(player);
    Collection.award(player, 'vision');
  }
}
