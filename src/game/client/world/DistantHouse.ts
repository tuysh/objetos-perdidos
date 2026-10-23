// Casa solitaria, siempre lejos: se aleja cuando te acercas (solo cliente). De noche se encienden
// sus luces; una vez por día, un rato, se asoma una figura a la ventana.
// El modelo está en game/shared/appearances/DistantHouse.ts.
import { Players, RunService, Workspace } from '@rbxts/services';
import * as HouseLook from 'game/shared/appearances/DistantHouse';
import * as Config from 'game/shared/Config';
import * as Ground from 'game/shared/Ground';
import { onWorldChanged, readWorld } from 'game/shared/WorldState';

// Siempre más lejos que el borde del campo + 150 desde cualquier punto alcanzable
const KEEP_DISTANCE = Config.MAP_SIZE / 2 + 150 + 120;
const HOUSE_SCALE = 3;
const FALLBACK_HILL = new Vector3(40, 40, -(Config.MAP_SIZE / 2 + 380));
const SECONDS_TO_WAIT_FOR_HILL = 15;
const FIGURE_SECONDS = 3;

// Puntos de su planta (centro y esquinas, cerca incluida; ver appearances/DistantHouse)
const FOOTPRINT = [
  Vector3.zero,
  new Vector3(-18, 0, -22),
  new Vector3(18, 0, -22),
  new Vector3(-18, 0, 11),
  new Vector3(18, 0, 11),
];

// La altura más baja del suelo bajo la casa mirando como `pose`: en una ladera se hunde un poco
// del lado de arriba en vez de quedar flotando del de abajo. Si el horizonte aún no está, usa la fórmula.
function groundUnder(pose: CFrame): number {
  let lowest = math.huge;
  for (const offset of FOOTPRINT) {
    const point = pose.PointToWorldSpace(offset.mul(HOUSE_SCALE));
    const hit = Workspace.Raycast(
      new Vector3(point.X, 600, point.Z),
      new Vector3(0, -1200, 0),
      Ground.raycastParams(),
    );
    const height = hit ? hit.Position.Y : Ground.outerHeightAt(point.X, point.Z);
    lowest = math.min(lowest, height);
  }
  return lowest;
}

// El servidor elige la colina (HouseHill); si tarda mucho, una por defecto.
function waitForHill(): Vector3 {
  let waited = 0;
  let hill = readWorld('HouseHill');
  while (!typeIs(hill, 'Vector3') && waited < SECONDS_TO_WAIT_FOR_HILL) {
    waited += task.wait(0.5);
    hill = readWorld('HouseHill');
  }
  return typeIs(hill, 'Vector3') ? hill : FALLBACK_HILL;
}

function isInField(position: Vector3): boolean {
  return math.max(math.abs(position.X), math.abs(position.Z)) <= Config.MAP_SIZE / 2 + 50;
}

class DistantHouse {
  private readonly look = HouseLook.build(HOUSE_SCALE);
  private position: Vector3;
  private lastGroundedAt = -math.huge;
  private groundedPosition = Vector3.zero;
  private lastFigureDay = -1;

  constructor(hill: Vector3) {
    this.position = hill;
    this.look.model.Parent = Workspace;
  }

  start() {
    onWorldChanged('Phase', () => this.updateLights());
    this.updateLights();
    onWorldChanged('DayNumber', () => this.scheduleFigure());
    this.scheduleFigure();
    RunService.RenderStepped.Connect(() => this.update());
  }

  // Día: ventana pálida y luces apagadas; noche: encendidas.
  private updateLights() {
    const isNight = readWorld('Phase') === 'Night';
    this.look.light.Enabled = isNight;
    this.look.porchLight.Enabled = isNight;
    this.look.window.Color = isNight ? Color3.fromRGB(255, 225, 110) : Color3.fromRGB(235, 228, 190);
    this.look.attic.Color = isNight ? Color3.fromRGB(255, 170, 205) : Color3.fromRGB(240, 215, 225);
    this.look.porchBulb.Color = isNight ? Color3.fromRGB(255, 236, 190) : Color3.fromRGB(225, 220, 205);
  }

  // Una vez por día, en algún momento de la mañana o la tarde, la figura se asoma 3 s.
  private scheduleFigure() {
    const day = readWorld('DayNumber');
    if (day === undefined || day === this.lastFigureDay) {
      return;
    }
    this.lastFigureDay = day;
    task.delay(30 + math.random() * 200, () => {
      if (readWorld('DayNumber') === day && readWorld('Phase') === 'Day') {
        this.look.figure.Transparency = 0;
        task.wait(FIGURE_SECONDS);
        this.look.figure.Transparency = 1;
      }
    });
  }

  private update() {
    const root = Players.LocalPlayer.Character?.FindFirstChild('HumanoidRootPart');
    // En la alcantarilla o la habitación la casa no debe irse a miles de studs
    if (!root?.IsA('BasePart') || !isInField(root.Position)) {
      return;
    }
    const playerPosition = root.Position;
    this.keepAwayFrom(playerPosition);

    // Se vuelve a apoyar al moverse o cada segundo (el horizonte se construye después de la casa)
    const now = os.clock();
    if (now - this.lastGroundedAt > 1 || this.position.sub(this.groundedPosition).Magnitude > 2) {
      const height = groundUnder(this.facing(playerPosition));
      this.position = new Vector3(this.position.X, height, this.position.Z);
      this.lastGroundedAt = now;
      this.groundedPosition = this.position;
    }
    this.look.model.PivotTo(this.facing(playerPosition));
  }

  // Si te acercaste más que KEEP_DISTANCE, la casa retrocede en línea recta.
  private keepAwayFrom(playerPosition: Vector3) {
    const away = new Vector3(this.position.X - playerPosition.X, 0, this.position.Z - playerPosition.Z);
    if (away.Magnitude >= KEEP_DISTANCE) {
      return;
    }
    const direction = away.Magnitude > 0.01 ? away.Unit : new Vector3(0, 0, -1);
    this.position = new Vector3(
      playerPosition.X + direction.X * KEEP_DISTANCE,
      this.position.Y,
      playerPosition.Z + direction.Z * KEEP_DISTANCE,
    );
  }

  // La casa siempre te da el frente.
  private facing(playerPosition: Vector3): CFrame {
    return CFrame.lookAt(this.position, new Vector3(playerPosition.X, this.position.Y, playerPosition.Z));
  }
}

export function startDistantHouse() {
  new DistantHouse(waitForHill()).start();
}
