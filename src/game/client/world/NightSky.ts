// Fondo de noche inquietante (solo cliente), que existe solo mientras es de noche:
//   · vigilantes en las colinas lejanas (nightsky/Watcher.ts)
//   · un brillo rojo en el horizonte
//   · un ojo en las estrellas que se abre una vez, un par de segundos, y se cierra
import { RunService, TweenService, Workspace } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import * as Config from 'game/shared/Config';
import { onWorldChanged, readWorld } from 'game/shared/WorldState';
import { makeSkyPart, Watcher } from './nightsky/Watcher';

const MIN_WATCHERS = 6;
const MAX_WATCHERS = 10;
const HORIZON_RADIUS = Config.WORLD_RADIUS + 40; // detrás de las colinas del horizonte
const HORIZON_SEGMENTS = 16;
const HORIZON_HEIGHT = 170;
const HORIZON_COLOR = Color3.fromRGB(150, 10, 10);
const SKY_EYE_DISTANCE = 900;
const SKY_EYE_COLOR = Color3.fromRGB(230, 215, 215);
const UPDATE_SECONDS = 0.05;

// Todo lo de una noche; al amanecer se destruye.
class Night {
  private readonly folder: Folder;
  private readonly watchers: Watcher[] = [];
  private readonly skyEyeAnchor: Part;
  private readonly skyEyeDirection: Vector3;
  private connection: RBXScriptConnection | undefined;
  private isOver = false;
  private secondsSinceUpdate = 0;

  constructor() {
    this.folder = new Instance('Folder');
    this.folder.Name = 'NightSky';
    this.folder.Parent = Workspace;

    const watcherCount = math.random(MIN_WATCHERS, MAX_WATCHERS);
    for (let i = 0; i < watcherCount; i++) {
      const watcher = new Watcher(this.folder);
      watcher.placeSomewhere();
      this.watchers.push(watcher);
    }

    this.buildRedHorizon();
    this.skyEyeAnchor = makeSkyPart(Vector3.one, new CFrame(), new Color3(0, 0, 0), this.folder);
    this.skyEyeAnchor.Transparency = 1;
    this.skyEyeDirection = this.randomSkyDirection();
    const eye = this.buildSkyEye();
    this.blinkSkyEyeOnce(eye);

    this.connection = RunService.RenderStepped.Connect((dt) => this.update(dt));
  }

  end() {
    this.isOver = true;
    this.connection?.Disconnect();
    this.folder.Destroy();
  }

  // Un anillo de paneles rojos brillantes que aparece despacio.
  private buildRedHorizon() {
    const segmentWidth = (2 * math.pi * HORIZON_RADIUS) / HORIZON_SEGMENTS + 6;
    for (let i = 1; i <= HORIZON_SEGMENTS; i++) {
      const angle = ((i - 0.5) / HORIZON_SEGMENTS) * math.pi * 2;
      const position = new Vector3(
        math.cos(angle) * HORIZON_RADIUS,
        HORIZON_HEIGHT,
        math.sin(angle) * HORIZON_RADIUS,
      );
      const panel = makeSkyPart(
        new Vector3(segmentWidth, 120, 4),
        CFrame.lookAt(position, new Vector3(0, HORIZON_HEIGHT, 0)),
        HORIZON_COLOR,
        this.folder,
        true,
      );
      panel.Transparency = 1;
      TweenService.Create(panel, new TweenInfo(6), { Transparency: 0.88 }).Play();
    }
  }

  // Una dirección al azar, entre 25° y 50° sobre el horizonte.
  private randomSkyDirection(): Vector3 {
    const azimuth = math.random() * math.pi * 2;
    const elevation = math.rad(math.random(25, 50));
    return new Vector3(
      math.cos(azimuth) * math.cos(elevation),
      math.sin(elevation),
      math.sin(azimuth) * math.cos(elevation),
    );
  }

  // Un ojo de contorno: la almendra, el iris y la pupila. Empieza invisible.
  private buildSkyEye(): CanvasGroup {
    const billboard = Ui.make(
      'BillboardGui',
      { Size: UDim2.fromScale(560, 280), LightInfluence: 0, AlwaysOnTop: false, Adornee: this.skyEyeAnchor },
      this.skyEyeAnchor,
    );
    const eye = Ui.make(
      'CanvasGroup',
      { Size: UDim2.fromScale(1, 1), BackgroundTransparency: 1, GroupTransparency: 1 },
      billboard,
    );

    const almond = Ui.make(
      'Frame',
      { Size: UDim2.fromScale(1, 0.7), Position: UDim2.fromScale(0, 0.15), BackgroundTransparency: 1 },
      eye,
    );
    Ui.make('UICorner', { CornerRadius: new UDim(0.5, 0) }, almond);
    Ui.make('UIStroke', { Color: SKY_EYE_COLOR, Thickness: 5, Transparency: 0.3 }, almond);

    const iris = Ui.make(
      'Frame',
      { Size: UDim2.fromScale(0.22, 0.44), Position: UDim2.fromScale(0.39, 0.28), BackgroundTransparency: 1 },
      eye,
    );
    Ui.make('UICorner', { CornerRadius: new UDim(0.5, 0) }, iris);
    Ui.make('UIStroke', { Color: SKY_EYE_COLOR, Thickness: 4, Transparency: 0.3 }, iris);

    const pupil = Ui.make(
      'Frame',
      {
        Size: UDim2.fromScale(0.09, 0.18),
        Position: UDim2.fromScale(0.455, 0.41),
        BackgroundColor3: SKY_EYE_COLOR,
        BackgroundTransparency: 0.3,
      },
      eye,
    );
    Ui.make('UICorner', { CornerRadius: new UDim(0.5, 0) }, pupil);
    return eye;
  }

  // Entre 20 s y 110 s después de anochecer, el ojo se asoma dos segundos.
  private blinkSkyEyeOnce(eye: CanvasGroup) {
    task.delay(20 + math.random() * 90, () => {
      if (this.isOver) {
        return;
      }
      TweenService.Create(eye, new TweenInfo(0.3), { GroupTransparency: 0.78 }).Play();
      task.wait(2);
      if (!this.isOver) {
        TweenService.Create(eye, new TweenInfo(0.3), { GroupTransparency: 1 }).Play();
      }
    });
  }

  // 20 veces por segundo: el ojo sigue a la cámara (siempre igual de lejos) y los vigilantes la miran.
  private update(dt: number) {
    this.secondsSinceUpdate += dt;
    if (this.secondsSinceUpdate < UPDATE_SECONDS) {
      return;
    }
    const elapsed = this.secondsSinceUpdate;
    this.secondsSinceUpdate = 0;

    const camera = Workspace.CurrentCamera;
    if (!camera) {
      return;
    }
    this.skyEyeAnchor.CFrame = new CFrame(
      camera.CFrame.Position.add(this.skyEyeDirection.mul(SKY_EYE_DISTANCE)),
    );

    for (const watcher of this.watchers) {
      if (!watcher.isVisible()) {
        continue;
      }
      const hid = watcher.update(elapsed, camera.CFrame);
      if (hid) {
        // Reaparece en otro sitio unos segundos después
        task.delay(2 + math.random() * 4, () => {
          if (!this.isOver) {
            watcher.placeSomewhere();
          }
        });
      }
    }
  }
}

export function startNightSky() {
  let night: Night | undefined;

  const onPhaseChanged = () => {
    night?.end();
    night = readWorld('Phase') === 'Night' ? new Night() : undefined;
  };
  onWorldChanged('Phase', onPhaseChanged);
  onPhaseChanged();
}
