// Nubes low-poly con ojos en el cielo (Config.CLOUDS): flotan con un bamboleo suave, sus ojos
// (clouds/CloudEye.ts) miran hacia la cámara y parpadean, y todo se queda quieto cuando el
// jugador deja de moverse.
//
// Cada nube sale de su semilla: si cambias el orden en que se usa `random`, cambia su forma.
import { Players, RunService, Workspace } from '@rbxts/services';
import * as LowPoly from 'common/shared/LowPoly';
import { Colors } from 'common/shared/Theme';
import * as Config from 'game/shared/Config';
import { CloudEye } from './clouds/CloudEye';

const CLOUD_WHITE = Color3.fromRGB(252, 248, 244);
const CLOUD_SHADE = Color3.fromRGB(232, 220, 236);
const IRIS_COLORS = [
  Color3.fromRGB(92, 118, 84),
  Color3.fromRGB(116, 88, 132),
  Color3.fromRGB(138, 96, 82),
  Color3.fromRGB(78, 112, 138),
];

// Los bultos de encima de la silueta: posición y tamaño (en una nube de escala 1).
const PUFFS: { offset: Vector3; size: Vector3 }[] = [
  { offset: new Vector3(0, 3.5, 0), size: new Vector3(28, 16, 22) },
  { offset: new Vector3(-12, 1.5, 2), size: new Vector3(20, 13, 18) },
  { offset: new Vector3(12, 2.0, -1), size: new Vector3(21, 14, 18) },
  { offset: new Vector3(-5, 2.5, -6), size: new Vector3(18, 12, 16) },
  { offset: new Vector3(6, 1.8, 6), size: new Vector3(18, 12, 16) },
];

// Los ojos, repartidos en la panza y el frente para mirar hacia abajo y al campo.
const EYES: { position: Vector3; radius: number }[] = [
  { position: new Vector3(-7, -2.5, -9), radius: 3.4 },
  { position: new Vector3(6.5, -2.0, -8.5), radius: 3.1 },
  { position: new Vector3(0, -4.2, -3.5), radius: 3.8 },
  { position: new Vector3(-11, -1.5, 3), radius: 2.7 },
];

const SECONDS_TO_COUNT_AS_STILL = 1.4;
// Una nube lejos y a tus espaldas no se anima (no la ves)
const SKIP_BEHIND_DISTANCE = 220;
const EYES_FOLLOW_RANGE = Config.WORLD_RADIUS + Config.MAP_SIZE;

class Cloud {
  readonly center: Vector3;
  private readonly model: Model;
  private readonly baseCFrame: CFrame;
  private readonly scale: number;
  private readonly eyes: CloudEye[] = [];
  private bobTime: number;

  constructor(definition: Config.CloudDefinition, folder: Instance) {
    this.scale = definition.Escala;
    const random = new Random(definition.Semilla);
    this.baseCFrame = new CFrame(definition.Posicion).mul(CFrame.Angles(0, math.rad(definition.Giro), 0));
    this.center = this.baseCFrame.Position;

    this.model = new Instance('Model');
    this.model.Name = `Cloud_${definition.Semilla}`;
    this.model.WorldPivot = CFrame.identity;

    this.buildBody(definition.Semilla, random);
    this.buildEyes(definition.Semilla, random);
    this.model.PivotTo(this.baseCFrame);
    this.model.Parent = folder;
    this.bobTime = random.NextNumber(0, 20);
  }

  // Una silueta plana de nube y, encima, bultos facetados un poco rosados.
  private buildBody(seed: number, random: Random) {
    const scale = this.scale;
    const silhouette = LowPoly.cloudPoints(46 * scale, 18 * scale);
    LowPoly.prism(silhouette, 14 * scale, CFrame.Angles(math.rad(90), 0, 0), {
      Color: CLOUD_SHADE,
      Material: Enum.Material.SmoothPlastic,
      CastShadow: true,
      Parent: this.model,
    });

    PUFFS.forEach((puff, index) => {
      const x = (puff.offset.X + random.NextNumber(-2, 2)) * scale;
      const y = (puff.offset.Y + random.NextNumber(-1, 1.5)) * scale;
      const z = (puff.offset.Z + random.NextNumber(-2, 2)) * scale;
      const tint = CLOUD_WHITE.Lerp(Colors.pink, random.NextNumber(0, 0.12));
      LowPoly.blob(
        new CFrame(x, y, z),
        puff.size.mul(scale),
        { Color: tint, Material: Enum.Material.SmoothPlastic, CastShadow: true, Parent: this.model },
        { detail: 'ico', jitter: 0.14, seed: seed + index * 17 },
      );
    });
  }

  private buildEyes(seed: number, random: Random) {
    EYES.forEach((eye, index) => {
      const position = eye.position.mul(this.scale);
      // Hacia abajo y un poco hacia fuera
      const outward = new Vector3(position.X * 0.25, -1, position.Z * 0.25 - 0.6).Unit;
      const socket = CFrame.lookAt(position, position.add(outward));
      const irisColor = IRIS_COLORS[(seed + index) % IRIS_COLORS.size()];
      this.eyes.push(
        new CloudEye(this.model, socket, eye.radius * this.scale, CLOUD_SHADE, irisColor, random),
      );
    });
  }

  // Sube y baja y gira un poquito; quieto si el jugador está quieto.
  update(cameraPosition: Vector3, isPlayerStill: boolean, now: number, dt: number) {
    if (!isPlayerStill) {
      this.bobTime += dt;
    }
    const bob = new CFrame(0, math.sin(this.bobTime * 0.45) * 0.6 * this.scale, 0);
    const turn = CFrame.Angles(0, math.sin(this.bobTime * 0.13) * 0.06, 0);
    const cloud = this.baseCFrame.mul(bob).mul(turn);
    this.model.PivotTo(cloud);

    const isFar = this.center.sub(cameraPosition).Magnitude > EYES_FOLLOW_RANGE;
    for (const eye of this.eyes) {
      eye.update(cloud, cameraPosition, isFar, isPlayerStill, now, dt);
    }
  }
}

class Clouds {
  private readonly clouds: Cloud[] = [];
  private lastMovedAt = os.clock();
  private lastCameraLook = Vector3.zero;

  constructor() {
    const folder = new Instance('Folder');
    folder.Name = 'Clouds';
    folder.Parent = Workspace;

    Config.CLOUDS.forEach((definition, index) => {
      const complete: Config.CloudDefinition = {
        Posicion: definition.Posicion,
        Giro: definition.Giro ?? 0,
        Escala: definition.Escala ?? 1,
        Semilla: definition.Semilla ?? Config.CLOUD_SEED + index * 1013,
      };
      this.clouds.push(new Cloud(complete, folder));
    });
  }

  start() {
    RunService.RenderStepped.Connect((dt) => this.update(dt));
  }

  private update(dt: number) {
    const camera = Workspace.CurrentCamera;
    if (!camera) {
      return;
    }
    const now = os.clock();
    const cameraLook = camera.CFrame.LookVector;
    const cameraPosition = camera.CFrame.Position;
    const isPlayerStill = this.isPlayerStill(now, cameraLook);
    const stepDt = math.min(dt, 0.05);

    for (const cloud of this.clouds) {
      const toCloud = cloud.center.sub(cameraPosition);
      const distance = toCloud.Magnitude;
      const isBehindYou = cameraLook.Dot(toCloud.div(distance)) < -0.35;
      if (distance > SKIP_BEHIND_DISTANCE && isBehindYou) {
        continue;
      }
      cloud.update(cameraPosition, isPlayerStill, now, stepDt);
    }
  }

  // Quieto = ni el personaje ni la cámara se movieron en 1.4 s.
  private isPlayerStill(now: number, cameraLook: Vector3): boolean {
    const root = Players.LocalPlayer.Character?.FindFirstChild('HumanoidRootPart');
    const isWalking = root?.IsA('BasePart') === true && root.AssemblyLinearVelocity.Magnitude > 0.8;
    const isTurning = cameraLook.sub(this.lastCameraLook).Magnitude > 0.002;
    if (isWalking || isTurning) {
      this.lastMovedAt = now;
    }
    this.lastCameraLook = cameraLook;
    return now - this.lastMovedAt > SECONDS_TO_COUNT_AS_STILL;
  }
}

export function startClouds() {
  new Clouds().start();
}
