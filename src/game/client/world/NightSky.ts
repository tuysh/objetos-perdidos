// Fondo de noche inquietante (solo cliente): vigilantes en las colinas lejanas,
// brillo rojo en el horizonte y un ojo en las estrellas.
import { RunService, TweenService, Workspace } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import * as Config from 'game/shared/Config';
import * as Ground from 'game/shared/Ground';
import { onWorldChanged, readWorld } from 'game/shared/WorldState';

const WATCHERS_RANGE: [
  number,
  number,
] = [
  6,
  10,
];
const R_MIN = (Config.MAP_SIZE / 2) * 1.42 + 330; // lejos incluso desde la esquina del mapa
const R_MAX = math.min(R_MIN + 150, Config.WORLD_RADIUS - 60);
const BAND_RADIUS = Config.WORLD_RADIUS + 40; // brillo rojo detrás de las colinas del horizonte
const STARE_DOT = 0.985;
const STARE_TIME = 1;

interface Watcher {
  model: Model;
  height: number;
  pos: Vector3;
  stare: number;
}

function makePart(
  size: Vector3,
  cf: CFrame,
  color: Color3,
  parent: Instance,
  neon = false,
): Part {
  const part = new Instance('Part');
  part.Size = size;
  part.CFrame = cf;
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

function buildWatcher(height: number): Model {
  const black = new Color3(0, 0, 0);
  const model = new Instance('Model');
  const width = height * 0.03;
  const root = makePart(Vector3.one, new CFrame(), black, model);
  root.Transparency = 1;
  model.PrimaryPart = root;

  makePart(
    new Vector3(width, height * 0.42, width),
    new CFrame(-width * 1.2, height * 0.21, 0),
    black,
    model,
  ); // piernas
  makePart(
    new Vector3(width, height * 0.42, width),
    new CFrame(width * 1.2, height * 0.21, 0),
    black,
    model,
  );
  makePart(
    new Vector3(width * 3, height * 0.34, width * 1.5),
    new CFrame(0, height * 0.59, 0),
    black,
    model,
  ); // torso
  makePart(
    new Vector3(width * 0.7, height * 0.55, width * 0.7),
    new CFrame(-width * 2.4, height * 0.5, 0),
    black,
    model,
  ); // brazos larguísimos
  makePart(
    new Vector3(width * 0.7, height * 0.55, width * 0.7),
    new CFrame(width * 2.4, height * 0.5, 0),
    black,
    model,
  );

  const head = makePart(
    new Vector3(width * 1.8, height * 0.1, width * 1.5),
    new CFrame(0, height * 0.81, 0),
    black,
    model,
  );
  head.Shape = Enum.PartType.Ball;

  const dot = height * 0.012;
  for (const dx of [
    -1,
    1,
  ]) {
    makePart(
      Vector3.one.mul(dot),
      new CFrame(dx * width * 0.4, height * 0.82, -width * 0.7),
      new Color3(1, 1, 1),
      model,
      true,
    );
  }
  return model;
}

export function startNightSky() {
  let folder: Folder | undefined;
  let connection: RBXScriptConnection | undefined;
  let watchers: Watcher[] = [];
  let token = 0;

  const placeWatcher = (watcher: Watcher) => {
    for (let attempt = 0; attempt < 8; attempt++) {
      const angle = math.random() * math.pi * 2;
      const radius = R_MIN + math.random() * (R_MAX - R_MIN);
      const x = math.cos(angle) * radius;
      const z = math.sin(angle) * radius;
      const hit = Workspace.Raycast(
        new Vector3(x, 400, z),
        new Vector3(0, -800, 0),
        Ground.raycastParams(),
      );
      if (hit) {
        watcher.pos = hit.Position.sub(new Vector3(0, 1, 0));
        watcher.stare = 0;
        watcher.model.Parent = folder;
        return;
      }
    }
    watcher.model.Parent = undefined;
  };

  const stopNight = () => {
    token += 1;
    connection?.Disconnect();
    connection = undefined;
    folder?.Destroy();
    folder = undefined;
  };

  const startNight = () => {
    stopNight();
    const currentToken = token;
    folder = new Instance('Folder');
    folder.Name = 'NightSky';
    folder.Parent = Workspace;

    watchers = [];
    const watcherCount = math.random(WATCHERS_RANGE[0], WATCHERS_RANGE[1]);
    for (let i = 0; i < watcherCount; i++) {
      const height = math.random(60, 90);
      const watcher: Watcher = {
        model: buildWatcher(height),
        height,
        pos: Vector3.zero,
        stare: 0,
      };
      watchers.push(watcher);
      placeWatcher(watcher);
    }

    // Brillo rojo en el horizonte
    const segments = 16;
    for (let i = 1; i <= segments; i++) {
      const angle = ((i - 0.5) / segments) * math.pi * 2;
      const bandPart = makePart(
        new Vector3((2 * math.pi * BAND_RADIUS) / segments + 6, 120, 4),
        CFrame.lookAt(
          new Vector3(
            math.cos(angle) * BAND_RADIUS,
            170,
            math.sin(angle) * BAND_RADIUS,
          ),
          new Vector3(0, 170, 0),
        ),
        Color3.fromRGB(150, 10, 10),
        folder,
        true,
      );
      bandPart.Transparency = 1;
      TweenService.Create(bandPart, new TweenInfo(6), {
        Transparency: 0.88,
      }).Play();
    }

    // Ojo en el cielo
    const eyeAnchor = makePart(
      Vector3.one,
      new CFrame(),
      new Color3(0, 0, 0),
      folder,
    );
    eyeAnchor.Transparency = 1;
    const azimuth = math.random() * math.pi * 2;
    const elevation = math.rad(math.random(25, 50));
    const eyeDir = new Vector3(
      math.cos(azimuth) * math.cos(elevation),
      math.sin(elevation),
      math.sin(azimuth) * math.cos(elevation),
    );

    const billboard = Ui.make(
      'BillboardGui',
      {
        Size: UDim2.fromScale(560, 280),
        LightInfluence: 0,
        AlwaysOnTop: false,
        Adornee: eyeAnchor,
      },
      eyeAnchor,
    );
    const group = Ui.make(
      'CanvasGroup',
      {
        Size: UDim2.fromScale(1, 1),
        BackgroundTransparency: 1,
        GroupTransparency: 1,
      },
      billboard,
    );
    const almond = Ui.make(
      'Frame',
      {
        Size: UDim2.fromScale(1, 0.7),
        Position: UDim2.fromScale(0, 0.15),
        BackgroundTransparency: 1,
      },
      group,
    );
    Ui.make(
      'UICorner',
      {
        CornerRadius: new UDim(0.5, 0),
      },
      almond,
    );
    Ui.make(
      'UIStroke',
      {
        Color: Color3.fromRGB(230, 215, 215),
        Thickness: 5,
        Transparency: 0.3,
      },
      almond,
    );

    const iris = Ui.make(
      'Frame',
      {
        Size: UDim2.fromScale(0.22, 0.44),
        Position: UDim2.fromScale(0.39, 0.28),
        BackgroundTransparency: 1,
      },
      group,
    );
    Ui.make(
      'UICorner',
      {
        CornerRadius: new UDim(0.5, 0),
      },
      iris,
    );
    Ui.make(
      'UIStroke',
      {
        Color: Color3.fromRGB(230, 215, 215),
        Thickness: 4,
        Transparency: 0.3,
      },
      iris,
    );

    const pupil = Ui.make(
      'Frame',
      {
        Size: UDim2.fromScale(0.09, 0.18),
        Position: UDim2.fromScale(0.455, 0.41),
        BackgroundColor3: Color3.fromRGB(230, 215, 215),
        BackgroundTransparency: 0.3,
      },
      group,
    );
    Ui.make(
      'UICorner',
      {
        CornerRadius: new UDim(0.5, 0),
      },
      pupil,
    );

    task.delay(20 + math.random() * 90, () => {
      if (token !== currentToken) {
        return;
      }
      TweenService.Create(group, new TweenInfo(0.3), {
        GroupTransparency: 0.78,
      }).Play();
      task.wait(2);
      if (token === currentToken) {
        TweenService.Create(group, new TweenInfo(0.3), {
          GroupTransparency: 1,
        }).Play();
      }
    });

    let accumulated = 0;
    connection = RunService.RenderStepped.Connect((dt) => {
      accumulated += dt;
      if (accumulated < 0.05) {
        return;
      }
      const stepDt = accumulated;
      accumulated = 0;

      const cam = Workspace.CurrentCamera;
      if (!cam) {
        return;
      }

      const camPos = cam.CFrame.Position;
      const look = cam.CFrame.LookVector;
      eyeAnchor.CFrame = new CFrame(camPos.add(eyeDir.mul(900)));

      for (const watcher of watchers) {
        if (!watcher.model.Parent) {
          continue;
        }
        const flat = new Vector3(
          camPos.X - watcher.pos.X,
          0,
          camPos.Z - watcher.pos.Z,
        );
        const faceOffset = flat.Magnitude > 1 ? flat : Vector3.zAxis;
        watcher.model.PivotTo(
          CFrame.lookAt(watcher.pos, watcher.pos.add(faceOffset)),
        );

        const dir = watcher.pos
          .add(new Vector3(0, watcher.height * 0.8, 0))
          .sub(camPos).Unit;
        watcher.stare = look.Dot(dir) > STARE_DOT ? watcher.stare + stepDt : 0;
        if (watcher.stare > STARE_TIME) {
          watcher.model.Parent = undefined; // desaparece y reaparece en otro sitio
          task.delay(2 + math.random() * 4, () => {
            if (token === currentToken) {
              placeWatcher(watcher);
            }
          });
        }
      }
    });
  };

  const onPhaseChanged = () => {
    if (readWorld('Phase') === 'Night') {
      startNight();
    } else {
      stopNight();
    }
  };

  onWorldChanged('Phase', onPhaseChanged);
  onPhaseChanged();
}
