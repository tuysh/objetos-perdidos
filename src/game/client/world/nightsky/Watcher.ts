// Un vigilante: una figura negra altísima de brazos larguísimos y dos puntitos blancos por ojos,
// parada en las colinas lejanas. Siempre te da la cara. Si te lo quedas mirando un segundo,
// desaparece y vuelve a salir en otro sitio.
import { Workspace } from '@rbxts/services';
import * as Config from 'game/shared/Config';
import * as Ground from 'game/shared/Ground';

// Lejos incluso desde la esquina del mapa, pero antes del borde del mundo
const MIN_DISTANCE = (Config.MAP_SIZE / 2) * 1.42 + 330;
const MAX_DISTANCE = math.min(MIN_DISTANCE + 150, Config.WORLD_RADIUS - 60);
const STARE_DOT = 0.985; // qué tan centrado en la pantalla cuenta como "mirarlo"
const STARE_SECONDS = 1;
const PLACE_ATTEMPTS = 8;
const BLACK = new Color3(0, 0, 0);
const WHITE = new Color3(1, 1, 1);

export function makeSkyPart(
  size: Vector3,
  cframe: CFrame,
  color: Color3,
  parent: Instance,
  neon = false,
): Part {
  const part = new Instance('Part');
  part.Size = size;
  part.CFrame = cframe;
  part.Color = color;
  part.Material = neon ? Enum.Material.Neon : Enum.Material.SmoothPlastic;
  part.Anchored = true;
  part.CanCollide = false;
  part.CanQuery = false;
  part.CanTouch = false;
  part.CastShadow = false;
  part.Parent = parent;
  return part;
}

// El modelo con los pies en su pivote. Todo se mide en fracciones de la altura.
function buildFigure(height: number): Model {
  const model = new Instance('Model');
  const width = height * 0.03;
  const root = makeSkyPart(Vector3.one, new CFrame(), BLACK, model);
  root.Transparency = 1;
  model.PrimaryPart = root;

  const legSize = new Vector3(width, height * 0.42, width);
  makeSkyPart(legSize, new CFrame(-width * 1.2, height * 0.21, 0), BLACK, model);
  makeSkyPart(legSize, new CFrame(width * 1.2, height * 0.21, 0), BLACK, model);

  makeSkyPart(
    new Vector3(width * 3, height * 0.34, width * 1.5),
    new CFrame(0, height * 0.59, 0),
    BLACK,
    model,
  );

  const armSize = new Vector3(width * 0.7, height * 0.55, width * 0.7);
  makeSkyPart(armSize, new CFrame(-width * 2.4, height * 0.5, 0), BLACK, model);
  makeSkyPart(armSize, new CFrame(width * 2.4, height * 0.5, 0), BLACK, model);

  const head = makeSkyPart(
    new Vector3(width * 1.8, height * 0.1, width * 1.5),
    new CFrame(0, height * 0.81, 0),
    BLACK,
    model,
  );
  head.Shape = Enum.PartType.Ball;

  const eyeSize = Vector3.one.mul(height * 0.012);
  for (const side of [-1, 1]) {
    makeSkyPart(eyeSize, new CFrame(side * width * 0.4, height * 0.82, -width * 0.7), WHITE, model, true);
  }
  return model;
}

export class Watcher {
  private readonly model: Model;
  private readonly height = math.random(60, 90);
  private position = Vector3.zero;
  private secondsStaredAt = 0;

  constructor(private readonly folder: Folder) {
    this.model = buildFigure(this.height);
  }

  // Lo para en algún punto del suelo lejano (si no encuentra suelo, se queda escondido).
  placeSomewhere() {
    for (let attempt = 0; attempt < PLACE_ATTEMPTS; attempt++) {
      const angle = math.random() * math.pi * 2;
      const distance = MIN_DISTANCE + math.random() * (MAX_DISTANCE - MIN_DISTANCE);
      const above = new Vector3(math.cos(angle) * distance, 400, math.sin(angle) * distance);
      const hit = Workspace.Raycast(above, new Vector3(0, -800, 0), Ground.raycastParams());
      if (hit) {
        this.position = hit.Position.sub(new Vector3(0, 1, 0));
        this.secondsStaredAt = 0;
        this.model.Parent = this.folder;
        return;
      }
    }
    this.model.Parent = undefined;
  }

  isVisible(): boolean {
    return this.model.Parent !== undefined;
  }

  // Lo gira hacia la cámara. Devuelve true si lo miraste demasiado (y entonces ya se escondió).
  update(dt: number, camera: CFrame): boolean {
    const cameraPosition = camera.Position;
    const towardCamera = new Vector3(
      cameraPosition.X - this.position.X,
      0,
      cameraPosition.Z - this.position.Z,
    );
    const facing = towardCamera.Magnitude > 1 ? towardCamera : Vector3.zAxis;
    this.model.PivotTo(CFrame.lookAt(this.position, this.position.add(facing)));

    const head = this.position.add(new Vector3(0, this.height * 0.8, 0));
    const isStaredAt = camera.LookVector.Dot(head.sub(cameraPosition).Unit) > STARE_DOT;
    this.secondsStaredAt = isStaredAt ? this.secondsStaredAt + dt : 0;

    if (this.secondsStaredAt > STARE_SECONDS) {
      this.model.Parent = undefined;
      return true;
    }
    return false;
  }
}
