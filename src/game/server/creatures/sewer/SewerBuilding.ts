// Las piezas de la alcantarilla: el laberinto (piso, techo, muros, agua roja y focos que
// parpadean), la escalera con la tapa de salida, el corazón que late al fondo y la tapa oxidada
// que aparece en el campo. Solo construye; lo que pasa al usar los prompts lo decide Sewer.ts.
import { TweenService, Workspace } from '@rbxts/services';
import * as MapIcons from 'game/shared/MapIcons';
import { SystemLines } from 'game/shared/story/SystemLines';
import {
  CELL_SIZE,
  CELLS,
  type CellOpenings,
  carveMaze,
  cellCenter,
  cellKey,
  farthestCell,
  ORIGIN,
} from './MazeLayout';

export const WALL_HEIGHT = 10;
const PROMPT_TEXT = SystemLines.sewer.prompts;
const WALL_COLOR = Color3.fromRGB(52, 46, 40);
const FLOOR_COLOR = Color3.fromRGB(38, 34, 30);
const CEILING_COLOR = Color3.fromRGB(30, 27, 24);
const WATER_COLOR = Color3.fromRGB(70, 0, 0);
const RUST_COLOR = Color3.fromRGB(70, 42, 28);
const LAMP_CHANCE = 1 / 6;
const FLICKER_CHANCE = 0.4;

export function makePart(
  parent: Instance,
  size: Vector3,
  cframe: CFrame,
  color: Color3,
  material: Enum.Material = Enum.Material.SmoothPlastic,
  name = 'Part',
): Part {
  const part = new Instance('Part');
  part.Name = name;
  part.Size = size;
  part.CFrame = cframe;
  part.Color = color;
  part.Material = material;
  part.Anchored = true;
  part.TopSurface = Enum.SurfaceType.Smooth;
  part.BottomSurface = Enum.SurfaceType.Smooth;
  part.Parent = parent;
  return part;
}

// Se ve, pero no choca ni se puede tocar.
function makeGhost(part: Part): Part {
  part.CanCollide = false;
  part.CanQuery = false;
  part.CanTouch = false;
  return part;
}

function addPrompt(
  parent: Instance,
  actionText: string,
  objectText: string,
  holdSeconds: number,
  onTriggered: (player: Player) => void,
) {
  const prompt = new Instance('ProximityPrompt');
  prompt.ActionText = actionText;
  prompt.ObjectText = objectText;
  prompt.KeyboardKeyCode = Enum.KeyCode.E;
  prompt.HoldDuration = holdSeconds;
  prompt.MaxActivationDistance = 8;
  prompt.RequiresLineOfSight = false;
  prompt.Parent = parent;
  prompt.Triggered.Connect(onTriggered);
}

function addLight(parent: Instance, color: Color3, brightness: number, range: number): PointLight {
  const light = new Instance('PointLight');
  light.Color = color;
  light.Brightness = brightness;
  light.Range = range;
  light.Parent = parent;
  return light;
}

// Lo que Sewer.ts necesita saber del laberinto construido.
export interface BuiltSewer {
  flickeringLights: PointLight[];
  startCFrame: CFrame; // donde aparece quien baja, mirando al pasillo
  exitPosition: Vector3; // el pie de la escalera
  goalPosition: Vector3; // el centro de la celda del corazón
}

export interface SewerPromptActions {
  onClimb: (player: Player) => void;
  onTakeHeart: (player: Player) => void;
}

export class SewerBuilder {
  private readonly folder: Folder;
  private readonly cells: CellOpenings[];
  private readonly goal: [number, number];
  private readonly totalWidth = CELLS * CELL_SIZE;
  private readonly flickeringLights: PointLight[] = [];

  constructor() {
    this.folder = new Instance('Folder');
    this.folder.Name = 'Sewer';
    this.cells = carveMaze();
    this.goal = farthestCell(this.cells);
  }

  build(actions: SewerPromptActions): BuiltSewer {
    this.buildShell();
    this.buildCells();
    const ladder = this.buildLadderAndExit(actions.onClimb);
    const goalPosition = this.buildHeart(actions.onTakeHeart);
    this.folder.Parent = Workspace;
    return {
      flickeringLights: this.flickeringLights,
      startCFrame: ladder.startCFrame,
      exitPosition: ladder.exitPosition,
      goalPosition,
    };
  }

  // Piso, techo y los muros del oeste y del norte (los del este y el sur los pone cada celda).
  private buildShell() {
    const width = this.totalWidth;
    const middle = ORIGIN.add(new Vector3(width / 2, 0, width / 2));
    const slabSize = new Vector3(width + 2, 2, width + 2);
    makePart(
      this.folder,
      slabSize,
      new CFrame(middle.add(new Vector3(0, -1, 0))),
      FLOOR_COLOR,
      Enum.Material.Slate,
      'Floor',
    );
    makePart(
      this.folder,
      slabSize,
      new CFrame(middle.add(new Vector3(0, WALL_HEIGHT + 1, 0))),
      CEILING_COLOR,
      Enum.Material.Slate,
      'Ceiling',
    );
    this.wall(new Vector3(1, WALL_HEIGHT, width + 1), ORIGIN.add(new Vector3(0, WALL_HEIGHT / 2, width / 2)));
    this.wall(new Vector3(width + 1, WALL_HEIGHT, 1), ORIGIN.add(new Vector3(width / 2, WALL_HEIGHT / 2, 0)));
  }

  private wall(size: Vector3, center: Vector3) {
    makePart(this.folder, size, new CFrame(center), WALL_COLOR, Enum.Material.Slate, 'Wall');
  }

  // Un charco de agua roja un poquito sobre el piso.
  private water(size: Vector3, center: Vector3) {
    const slab = makeGhost(
      makePart(
        this.folder,
        size,
        new CFrame(center.add(new Vector3(0, 0.15, 0))),
        WATER_COLOR,
        Enum.Material.Glass,
        'Water',
      ),
    );
    slab.Transparency = 0.15;
    slab.Reflectance = 0.2;
  }

  // Cada celda: muro al este o al sur si está cerrado; si está abierto, un canal de agua que la une
  // con la vecina. Un charco en el centro y, a veces, un foco rojo en el techo.
  private buildCells() {
    for (let j = 1; j <= CELLS; j++) {
      for (let i = 1; i <= CELLS; i++) {
        const cell = this.cells[cellKey(i, j)];
        const center = cellCenter(i, j);
        if (cell.east) {
          this.water(new Vector3(CELL_SIZE, 0.3, 3), center.add(new Vector3(CELL_SIZE / 2, 0, 0)));
        } else {
          this.wall(
            new Vector3(1, WALL_HEIGHT, CELL_SIZE + 1),
            ORIGIN.add(new Vector3(i * CELL_SIZE, WALL_HEIGHT / 2, (j - 0.5) * CELL_SIZE)),
          );
        }
        if (cell.south) {
          this.water(new Vector3(3, 0.3, CELL_SIZE), center.add(new Vector3(0, 0, CELL_SIZE / 2)));
        } else {
          this.wall(
            new Vector3(CELL_SIZE + 1, WALL_HEIGHT, 1),
            ORIGIN.add(new Vector3((i - 0.5) * CELL_SIZE, WALL_HEIGHT / 2, j * CELL_SIZE)),
          );
        }
        this.water(new Vector3(4, 0.3, 4), center);

        const isStartOrGoal = (i === 1 && j === 1) || (i === this.goal[0] && j === this.goal[1]);
        if (!isStartOrGoal && math.random() < LAMP_CHANCE) {
          this.addCeilingLamp(center);
        }
      }
    }
  }

  // Un foco rojo o naranja; algunos parpadean (Sewer.ts los prende y apaga al azar).
  private addCeilingLamp(cellCenterPosition: Vector3) {
    const offset = new Vector3(math.random(-3, 3), WALL_HEIGHT - 0.2, math.random(-3, 3));
    const lamp = makeGhost(
      makePart(
        this.folder,
        new Vector3(0.6, 0.3, 0.6),
        new CFrame(cellCenterPosition.add(offset)),
        Color3.fromRGB(120, 40, 20),
        Enum.Material.Neon,
        'Lamp',
      ),
    );
    const color = math.random() < 0.5 ? Color3.fromRGB(200, 40, 25) : Color3.fromRGB(210, 100, 40);
    const light = addLight(lamp, color, 0.4, 8);
    if (math.random() < FLICKER_CHANCE) {
      this.flickeringLights.push(light);
    }
  }

  // Escalera oxidada contra el muro oeste de la celda (1, 1) y la tapa en el techo, que deja
  // pasar un poco de luz. El prompt para subir está al pie de la escalera.
  private buildLadderAndExit(onClimb: (player: Player) => void) {
    const start = cellCenter(1, 1);
    const ladderX = ORIGIN.X + 0.8;
    for (const railZ of [-0.9, 0.9]) {
      makePart(
        this.folder,
        new Vector3(0.25, WALL_HEIGHT, 0.25),
        new CFrame(ladderX, ORIGIN.Y + WALL_HEIGHT / 2, start.Z + railZ),
        RUST_COLOR,
        Enum.Material.CorrodedMetal,
        'Ladder',
      );
    }
    for (let rungY = 1; rungY <= WALL_HEIGHT - 1; rungY += 1.2) {
      makePart(
        this.folder,
        new Vector3(0.2, 0.15, 1.8),
        new CFrame(ladderX, ORIGIN.Y + rungY, start.Z),
        RUST_COLOR,
        Enum.Material.CorrodedMetal,
        'Rung',
      );
    }

    const hatch = makeGhost(
      makePart(
        this.folder,
        new Vector3(0.3, 3, 3),
        new CFrame(ladderX + 1, ORIGIN.Y + WALL_HEIGHT - 0.1, start.Z).mul(CFrame.Angles(0, 0, math.rad(90))),
        RUST_COLOR,
        Enum.Material.CorrodedMetal,
        'Hatch',
      ),
    );
    hatch.Shape = Enum.PartType.Cylinder;
    addLight(hatch, Color3.fromRGB(200, 170, 130), 0.3, 10);

    const exitPosition = new Vector3(ladderX + 0.5, ORIGIN.Y + 3.5, start.Z);
    const exitPart = makeGhost(
      makePart(this.folder, Vector3.one, new CFrame(exitPosition), RUST_COLOR, undefined, 'Exit'),
    );
    exitPart.Transparency = 1;
    addPrompt(exitPart, PROMPT_TEXT.climb, PROMPT_TEXT.ladderObject, 0, onClimb);

    const startCFrame = new CFrame(start.add(new Vector3(1, 3, 0))).mul(CFrame.Angles(0, math.rad(-90), 0));
    return { startCFrame, exitPosition };
  }

  // El premio: una bola de carne pálida que late, con su luz.
  private buildHeart(onTake: (player: Player) => void): Vector3 {
    const goalPosition = cellCenter(this.goal[0], this.goal[1]);
    const heart = makeGhost(
      makePart(
        this.folder,
        new Vector3(1.6, 1.6, 1.6),
        new CFrame(goalPosition.add(new Vector3(0, 1.4, 0))),
        Color3.fromRGB(225, 180, 165),
        Enum.Material.Neon,
        PROMPT_TEXT.heartObject,
      ),
    );
    heart.Shape = Enum.PartType.Ball;
    heart.Transparency = 0.2;
    const heartLight = addLight(heart, Color3.fromRGB(230, 150, 140), 0.5, 9);

    const beat = new TweenInfo(0.45, Enum.EasingStyle.Sine, Enum.EasingDirection.InOut, -1, true, 0.3);
    TweenService.Create(heart, beat, { Size: new Vector3(1.95, 1.8, 1.9), Transparency: 0.45 }).Play();
    TweenService.Create(heartLight, beat, { Brightness: 0.15 }).Play();
    addPrompt(heart, PROMPT_TEXT.take, PROMPT_TEXT.heartObject, 0.6, onTake);
    return goalPosition;
  }
}

// La tapa oxidada en el campo: un disco con tres ranuras, vapor rojo y una luz roja tenue.
// Se marca en el mapa. El prompt baja a la alcantarilla.
export function buildEntrance(position: Vector3, onEnter: (player: Player) => void): Model {
  const model = new Instance('Model');
  model.Name = 'Alcantarilla';

  const lid = makePart(
    model,
    new Vector3(0.35, 4.5, 4.5),
    new CFrame(position.add(new Vector3(0, 0.1, 0))).mul(CFrame.Angles(0, 0, math.rad(90))),
    Color3.fromRGB(62, 38, 26),
    Enum.Material.CorrodedMetal,
    'Tapa',
  );
  lid.Shape = Enum.PartType.Cylinder;
  for (const slotZ of [-1, 0, 1]) {
    makePart(
      model,
      new Vector3(2.6, 0.05, 0.25),
      new CFrame(position.add(new Vector3(0, 0.29, slotZ * 0.8))),
      Color3.fromRGB(15, 8, 6),
      Enum.Material.SmoothPlastic,
      'Ranura',
    );
  }

  const vent = makeGhost(
    makePart(
      model,
      new Vector3(2, 0.2, 2),
      new CFrame(position.add(new Vector3(0, 0.4, 0))),
      new Color3(0, 0, 0),
      undefined,
      'Vent',
    ),
  );
  vent.Transparency = 1;
  MapIcons.add(vent, 'sewer');
  addLight(vent, Color3.fromRGB(120, 10, 10), 0.6, 7);

  const steam = new Instance('ParticleEmitter');
  steam.Color = new ColorSequence(Color3.fromRGB(110, 15, 15));
  steam.Rate = 4;
  steam.Lifetime = new NumberRange(3, 5);
  steam.Speed = new NumberRange(0.5, 1.2);
  steam.SpreadAngle = new Vector2(15, 15);
  steam.Size = new NumberSequence(1, 3.5);
  steam.Transparency = new NumberSequence(0.6, 1);
  steam.RotSpeed = new NumberRange(-20, 20);
  steam.EmissionDirection = Enum.NormalId.Top;
  steam.Parent = vent;

  addPrompt(vent, PROMPT_TEXT.enter, PROMPT_TEXT.sewerObject, 1, onEnter);
  return model;
}
