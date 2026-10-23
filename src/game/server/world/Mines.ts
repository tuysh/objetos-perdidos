// Minas (docs/diseno-loop.md, sección 5): desde el día MINES_FROM_DAY, cada amanecer se entierran
// unas cuantas más (hasta MINES_MAX), medio escondidas en el pasto con un led que parpadea.
// Explotan al pisarlas: quitan MINE_DAMAGE_FRACTION de la vida (la causa de muerte es "Mina").
// La explosión se ve con appearances/Dig.blast.
import { Players, Workspace } from '@rbxts/services';
import { Collection } from 'common/server/Collection';
import * as LowPoly from 'common/shared/LowPoly';
import * as Sfx from 'common/shared/Sfx';
import { DayNight } from 'game/server/cycle/DayNight';
import { TerrainGen } from 'game/server/world/TerrainGen';
import * as DigLook from 'game/shared/appearances/Dig';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { SystemLines } from 'game/shared/story/SystemLines';
import { writeCharacter } from 'game/shared/WorldState';

const STEP_CHECK_SECONDS = 0.15;
const BLINK_SECONDS = 1.05;
const STEP_HEIGHT = 4; // más arriba o abajo que esto no la pisas
const REFUGE_CLEARANCE = 15; // ninguna a menos de esto del borde del refugio

interface Mine {
  position: Vector3;
  model: Model;
  led: Part;
}

// Placa hexagonal medio escondida en el pasto, con un botón y un led en rombo.
function buildMine(position: Vector3, parent: Instance): Mine {
  const model = new Instance('Model');
  model.Name = 'Mine';
  const plate: LowPoly.PartProps = {
    Color: Color3.fromRGB(96, 84, 106),
    Material: Enum.Material.Metal,
    Transparency: 0.55,
    Parent: model,
  };
  LowPoly.frustum(new CFrame(position), 6, 1.25, 1.1, 0.3, plate, true);
  LowPoly.frustum(
    new CFrame(position.add(new Vector3(0, 0.2, 0))),
    6,
    0.5,
    0.4,
    0.15,
    plate,
    true,
  );
  const led = LowPoly.part(
    {
      Color: Color3.fromRGB(255, 40, 80),
      Material: Enum.Material.Neon,
      Parent: model,
    },
    {
      Size: Vector3.one.mul(0.25),
      CFrame: new CFrame(position.add(new Vector3(0, 0.35, 0))).mul(
        CFrame.Angles(math.rad(45), 0, math.rad(45)),
      ),
    },
  );
  model.Parent = parent;
  return {
    position,
    model,
    led,
  };
}

function randomMinePosition(): Vector3 {
  const half = Config.MAP_SIZE / 2 - Config.MAP_MARGIN;
  while (true) {
    const x = math.random(-half, half);
    const z = math.random(-half, half);
    if (
      new Vector3(x, 0, z).sub(Config.REFUGE_CENTER).Magnitude >=
      Config.REFUGE_RADIUS + REFUGE_CLEARANCE
    ) {
      return new Vector3(x, TerrainGen.groundAt(x, z) + 0.1, z);
    }
  }
}

function isStandingOn(root: BasePart, mine: Mine): boolean {
  const offset = root.Position.sub(mine.position);
  return (
    new Vector2(offset.X, offset.Z).Magnitude <= Config.MINE_RADIUS &&
    math.abs(offset.Y) < STEP_HEIGHT
  );
}

class MineField {
  private readonly folder = new Instance('Folder');
  private mines: Mine[] = [];

  start() {
    this.folder.Name = 'Mines';
    this.folder.Parent = Workspace;
    DayNight.dayStarted.connect(() => {
      return this.buryForToday();
    });
    task.spawn(() => {
      while (true) {
        task.wait(BLINK_SECONDS);
        for (const mine of this.mines) {
          mine.led.Transparency = mine.led.Transparency === 0 ? 1 : 0;
        }
      }
    });
    task.spawn(() => {
      while (true) {
        task.wait(STEP_CHECK_SECONDS);
        for (const player of Players.GetPlayers()) {
          this.checkSteps(player);
        }
      }
    });
  }

  // Las de ayer se van (también al volver al día 1 en una partida nueva) y se entierran las de hoy.
  private buryForToday() {
    for (const mine of this.mines) {
      mine.model.Destroy();
    }
    this.mines = [];
    const day = DayNight.getDay();
    if (day < Config.MINES_FROM_DAY) {
      return;
    }
    const count = math.min(
      Config.MINES_MAX,
      Config.MINES_BASE + Config.MINES_PER_DAY * (day - Config.MINES_FROM_DAY),
    );
    for (let i = 0; i < count; i++) {
      this.mines.push(buildMine(randomMinePosition(), this.folder));
    }
    Remotes.Notify.fireAll(SystemLines.mines.buried);
  }

  private checkSteps(player: Player) {
    const character = player.Character;
    const root = character?.FindFirstChild('HumanoidRootPart') as
      | BasePart
      | undefined;
    const humanoid = character?.FindFirstChildOfClass('Humanoid');
    if (!character || !root || !humanoid || humanoid.Health <= 0) {
      return;
    }
    const mine = this.mines.find((candidate) => {
      return isStandingOn(root, candidate);
    });
    if (!mine) {
      return;
    }
    DigLook.blast(mine.position, this.folder);
    Sfx.at(mine.position, 'mine.blast', {
      volume: 1.5,
      maxDistance: 220,
    });
    writeCharacter(character, 'LastHit', 'Mina');
    Collection.award(player, 'mina');
    humanoid.TakeDamage(humanoid.MaxHealth * Config.MINE_DAMAGE_FRACTION);
    Remotes.Notify.fireClient(player, SystemLines.mines.stepped);
    mine.model.Destroy();
    this.mines.remove(this.mines.indexOf(mine));
  }
}

export const Mines = new MineField();
