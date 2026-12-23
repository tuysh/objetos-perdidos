// Lo común a todo lo que se anima: sus articulaciones (Motor6D por nombre), su velocidad (medida
// de un cuadro a otro: el servidor solo mueve la raíz) y la fase del paso. Cada tipo de rig
// (jugador, hijo, Eco, NPC, Ahogado) es una subclase con su propio `step`.
import { Workspace } from '@rbxts/services';
import * as Sfx from 'common/shared/Sfx';

export const TAU = math.pi * 2;
export const random = new Random();

// Acerca `current` a `target` sin saltos, igual a cualquier ritmo de cuadros.
export function approach(current: number, target: number, rate: number, dt: number): number {
  return current + (target - current) * (1 - math.exp(-rate * dt));
}

export function horizontalSpeed(velocity: Vector3): number {
  return new Vector3(velocity.X, 0, velocity.Z).Magnitude;
}

export function angles(x: number, y: number, z: number): CFrame {
  return CFrame.Angles(x, y, z);
}

// Lo que suena al pisar depende de lo que se pisa (pasto del campo, madera, alfombra, azulejo).
const TILE_MATERIALS = new Set([
  'Marble',
  'Granite',
  'Slate',
  'Concrete',
  'Glass',
  'Pebble',
  'CeramicTiles',
  'Ice',
  'Metal',
  'DiamondPlate',
  'SmoothPlastic',
  'Plastic',
  'Neon',
]);
const groundRay = new RaycastParams();
groundRay.FilterType = Enum.RaycastFilterType.Exclude;

function footstepSound(hit: RaycastResult | undefined): string {
  if (!hit) {
    return 'step.grass';
  }
  const field = Workspace.FindFirstChild('Ground');
  if (field && hit.Instance.IsDescendantOf(field)) {
    return 'step.grass';
  }
  const material = hit.Material.Name;
  if (material === 'Wood' || material === 'WoodPlanks' || material === 'Cardboard') {
    return 'step.wood';
  }
  if (material === 'Fabric' || material === 'Carpet' || material === 'Leather') {
    return 'step.fabric';
  }
  if (TILE_MATERIALS.has(material)) {
    return 'step.tile';
  }
  return 'step.grass';
}

// El capítulo usa varias capas por superficie. Los otros recorridos conservan el sonido normal.
type StepPlayer = (
  root: BasePart,
  hit: RaycastResult | undefined,
  base: string,
  volume: number,
  isLocal: boolean,
) => void;
let stepPlayer: StepPlayer | undefined;
export function setStepPlayer(player?: StepPlayer) {
  stepPlayer = player;
}

export abstract class RigAnimation {
  readonly model: Model;
  readonly root: BasePart;
  velocity = Vector3.zero;
  isNearCamera = false;
  protected readonly seed = random.NextNumber(0, 100);
  protected phase = 0; // avanza con cada paso (2π = un ciclo, dos pisadas)
  private joints = new Map<string, Motor6D>();
  private lastPosition: Vector3;
  private lastTime = os.clock();
  private readonly bornAt = os.clock();
  private scannedAt = 0;
  private footQuarter = 0;

  constructor(model: Model, root: BasePart) {
    this.model = model;
    this.root = root;
    this.lastPosition = root.Position;
    this.scanJoints();
  }

  protected abstract step(dt: number, now: number): void;

  // Lo llama el Animator cada cuadro (o cada dos, de lejos). `distance` = a la cámara.
  update(now: number, distance: number, nearDistance: number) {
    const position = this.root.Position;
    let dt = now - this.lastTime;
    if (distance > nearDistance && dt < 1 / 30) {
      return; // lejos: a medio ritmo
    }
    this.lastTime = now;
    dt = math.min(dt, 0.1);
    if (dt <= 0) {
      return;
    }
    let velocity = position.sub(this.lastPosition).div(dt);
    this.lastPosition = position;
    if (velocity.Magnitude > 150) {
      velocity = Vector3.zero; // teletransporte: no es velocidad
    }
    this.velocity = this.velocity.Lerp(velocity, 1 - math.exp(-dt * 12));
    this.isNearCamera = distance < nearDistance;
    // Las articulaciones pueden llegar después que el modelo: se buscan otra vez al principio
    if (now - this.bornAt < 6 && now - this.scannedAt > 1) {
      this.scanJoints();
    }
    this.step(dt, now);
  }

  // Muy lejos no se anima, pero se sigue la posición para no medir un salto al volver.
  skip(now: number) {
    this.lastPosition = this.root.Position;
    this.lastTime = now;
  }

  protected joint(name: string): Motor6D | undefined {
    return this.joints.get(name);
  }

  protected setJoint(name: string, transform: CFrame) {
    const motor = this.joints.get(name);
    if (motor?.Parent) {
      motor.Transform = transform;
    }
  }

  // true cuando cambia de pie (dos veces por ciclo): ahí suena la pisada.
  protected footTouchedGround(): boolean {
    const quarter = math.floor((this.phase + math.pi / 2) / math.pi);
    if (quarter === this.footQuarter) {
      return false;
    }
    this.footQuarter = quarter;
    return true;
  }

  protected playFootstep(volume: number, localPlayer: boolean) {
    groundRay.FilterDescendantsInstances = [this.model];
    const hit = Workspace.Raycast(this.root.Position, new Vector3(0, -9, 0), groundRay);
    const sound = footstepSound(hit);
    if (stepPlayer) {
      stepPlayer(this.root, hit, sound, volume, localPlayer);
      return;
    }
    Sfx.at(this.root, sound, {
      volume,
      vary: 0.08,
      minDistance: 6,
      maxDistance: 50,
    });
  }

  protected isGrounded(reach: number): boolean {
    groundRay.FilterDescendantsInstances = [this.model];
    return Workspace.Raycast(this.root.Position, new Vector3(0, -reach, 0), groundRay) !== undefined;
  }

  private scanJoints() {
    this.joints.clear();
    for (const descendant of this.model.GetDescendants()) {
      if (descendant.IsA('Motor6D')) {
        this.joints.set(descendant.Name, descendant);
      }
    }
    this.scannedAt = os.clock();
  }
}
