// Un ojo dibujado para las pantallas de miedo (fx/EyeTransition, menus/VisionUi). No arranca solo:
// lo crean quienes lo usan con `new Eye(parent, width, options)`.
//   Blanco con venas, iris con brillo y párpados curvos: la abertura es donde se cruzan dos
//   círculos grandes (uno con el centro abajo, que hace el párpado de arriba, y otro arriba).
//   Cada círculo es transparente con un borde (UIStroke) enorme del color del fondo: el borde tapa
//   todo lo que queda fuera de él. Por eso el ojo va sobre un fondo liso.
//   Mira a sacudidas (como un ojo de verdad), parpadea y dilata la pupila.
import { RunService, TweenService } from '@rbxts/services';
import * as Ui from 'common/client/ui';

export interface EyeOptions {
  lid: Color3; // el color del fondo: los párpados son de ese color
  iris?: ColorSequence; // de arriba a abajo
  ring?: Color3; // el borde del iris
  veins?: number; // cuántas venas rojas
  ratio?: number; // alto / ancho (0.5 por defecto)
}

const DEFAULT_IRIS = new ColorSequence([
  new ColorSequenceKeypoint(0, Color3.fromRGB(34, 54, 30)),
  new ColorSequenceKeypoint(0.5, Color3.fromRGB(150, 160, 74)),
  new ColorSequenceKeypoint(1, Color3.fromRGB(38, 58, 32)),
]);
const DEFAULT_RING = Color3.fromRGB(16, 24, 14);
const VEIN_COLOR = Color3.fromRGB(176, 30, 34);

const liveEyes = new Set<Eye>();
const rng = new Random();
let stepConnection: RBXScriptConnection | undefined;

function ensureStepLoop() {
  if (stepConnection) {
    return;
  }
  stepConnection = RunService.RenderStepped.Connect((dt) => {
    const now = os.clock();
    for (const eye of liveEyes) {
      eye.step(now, dt);
    }
  });
}

export class Eye {
  readonly root: Frame;
  // Hacia dónde mira (-1..1); undefined = mira solo, a sacudidas.
  look?: Vector2;

  private readonly iris: Frame;
  private readonly pupil: Frame;
  private readonly topLid: Frame;
  private readonly bottomLid: Frame;
  private readonly width: number;
  private readonly height: number;
  private readonly lidRadius: number;
  private currentLook = Vector2.zero;
  private targetLook = Vector2.zero;
  private nextDartAt = 0;
  private openAmount = 0;
  private openToken = 0; // cada open() lo sube: así un parpadeo no reabre un ojo que se mandó cerrar

  constructor(parent: Instance, width: number, options: EyeOptions) {
    const height = width * (options.ratio ?? 0.5);
    this.width = width;
    this.height = height;

    // Recorta los párpados a su rectángulo: así no tapan lo que está al lado (sin girar el ojo,
    // porque ClipsDescendants no funciona en marcos girados).
    this.root = Ui.make(
      'Frame',
      {
        Size: UDim2.fromOffset(width, height),
        AnchorPoint: new Vector2(0.5, 0.5),
        Position: UDim2.fromScale(0.5, 0.5),
        BackgroundColor3: options.lid,
        BorderSizePixel: 0,
        ClipsDescendants: true,
      },
      parent,
    );

    const white = Ui.make(
      'Frame',
      {
        Size: UDim2.fromScale(1, 1),
        BackgroundColor3: new Color3(1, 1, 1),
        BorderSizePixel: 0,
      },
      this.root,
    );
    Ui.round(white, 0, 0.5);
    Ui.make(
      'UIGradient',
      {
        Color: new ColorSequence(
          Color3.fromRGB(255, 249, 244),
          Color3.fromRGB(204, 178, 174),
        ),
        Rotation: 90,
      },
      white,
    );

    const veinCount = options.veins ?? 10;
    for (let i = 1; i <= veinCount; i++) {
      const isLeft = i % 2 === 0;
      const anchorX = isLeft ? 0 : 1;
      const offsetSign = isLeft ? 1 : -1;
      Ui.make(
        'Frame',
        {
          Size: UDim2.fromOffset(
            rng.NextNumber(0.12, 0.26) * width,
            rng.NextInteger(1, 2),
          ),
          AnchorPoint: new Vector2(anchorX, 0.5),
          Position: new UDim2(
            anchorX,
            offsetSign * rng.NextNumber(0.02, 0.1) * width,
            0.5,
            rng.NextNumber(-0.25, 0.25) * height,
          ),
          Rotation: rng.NextInteger(-30, 30),
          BackgroundColor3: VEIN_COLOR,
          BackgroundTransparency: rng.NextNumber(0.35, 0.65),
          BorderSizePixel: 0,
        },
        white,
      );
    }

    const irisSize = height * 0.86;
    this.iris = Ui.make(
      'Frame',
      {
        Size: UDim2.fromOffset(irisSize, irisSize),
        AnchorPoint: new Vector2(0.5, 0.5),
        Position: UDim2.fromScale(0.5, 0.5),
        BackgroundColor3: new Color3(1, 1, 1),
        BorderSizePixel: 0,
        ZIndex: 2,
      },
      this.root,
    );
    Ui.round(this.iris, 0, 0.5);
    Ui.make(
      'UIGradient',
      {
        Color: options.iris ?? DEFAULT_IRIS,
        Rotation: 90,
      },
      this.iris,
    );
    Ui.make(
      'UIStroke',
      {
        Color: options.ring ?? DEFAULT_RING,
        Thickness: math.max(2, irisSize * 0.035),
      },
      this.iris,
    );

    this.pupil = Ui.make(
      'Frame',
      {
        Size: UDim2.fromScale(0.4, 0.4),
        AnchorPoint: new Vector2(0.5, 0.5),
        Position: UDim2.fromScale(0.5, 0.5),
        BackgroundColor3: new Color3(0, 0, 0),
        BorderSizePixel: 0,
        ZIndex: 3,
      },
      this.iris,
    );
    Ui.round(this.pupil, 0, 0.5);

    const shine = Ui.make(
      'Frame',
      {
        Size: UDim2.fromScale(0.16, 0.16),
        Position: UDim2.fromScale(0.3, 0.26),
        BackgroundColor3: new Color3(1, 1, 1),
        BackgroundTransparency: 0.15,
        BorderSizePixel: 0,
        ZIndex: 4,
      },
      this.iris,
    );
    Ui.round(shine, 0, 0.5);

    // Párpados. Con el ojo abierto, el arco llega casi al borde en el centro (4 % del alto) y a la
    // mitad del alto en las comisuras: con ese radio la abertura es una almendra.
    const sag = 0.46 * height;
    const radius = (math.pow(width / 2, 2) + math.pow(sag, 2)) / (2 * sag);
    this.lidRadius = radius;

    const makeLid = (): Frame => {
      const frame = Ui.make(
        'Frame',
        {
          Size: UDim2.fromOffset(2 * radius, 2 * radius),
          AnchorPoint: new Vector2(0.5, 0.5),
          BackgroundTransparency: 1,
          ZIndex: 5,
        },
        this.root,
      );
      Ui.round(frame, 0, 0.5);
      Ui.make(
        'UIStroke',
        {
          Color: options.lid,
          Thickness: height * 1.2,
          ApplyStrokeMode: Enum.ApplyStrokeMode.Border,
        },
        frame,
      );
      return frame;
    };

    this.topLid = makeLid(); // hace el párpado de arriba (su centro va abajo)
    this.bottomLid = makeLid();

    this.open(0, 0);
    liveEyes.add(this);
    ensureStepLoop();
  }

  // 0 = cerrado, 1 = abierto, en `seconds`.
  open(
    amount: number,
    seconds: number,
    easingStyle: Enum.EasingStyle = Enum.EasingStyle.Sine,
  ) {
    this.openToken += 1;
    this.openAmount = amount;
    const [topPos, bottomPos] = this.lidPositions(amount);
    if (seconds <= 0) {
      this.topLid.Position = topPos;
      this.bottomLid.Position = bottomPos;
      return;
    }
    const tweenInfo = new TweenInfo(
      seconds,
      easingStyle,
      Enum.EasingDirection.InOut,
    );
    TweenService.Create(this.topLid, tweenInfo, {
      Position: topPos,
    }).Play();
    TweenService.Create(this.bottomLid, tweenInfo, {
      Position: bottomPos,
    }).Play();
  }

  // Cierra rápido y vuelve a abrir a donde estaba.
  blink(closeSeconds = 0.07, reopenSeconds = 0.14) {
    const previousAmount = this.openAmount;
    this.open(0, closeSeconds, Enum.EasingStyle.Quad);
    const token = this.openToken;
    task.delay(closeSeconds + 0.04, () => {
      if (liveEyes.has(this) && this.openToken === token) {
        this.open(previousAmount, reopenSeconds, Enum.EasingStyle.Quad);
      }
    });
  }

  // Pupila: 1 = normal; más = dilatada.
  dilate(factor: number, seconds: number) {
    const scale = 0.4 * factor;
    TweenService.Create(
      this.pupil,
      new TweenInfo(seconds, Enum.EasingStyle.Back),
      {
        Size: UDim2.fromScale(scale, scale),
      },
    ).Play();
  }

  destroy() {
    liveEyes.delete(this);
    this.root.Destroy();
  }

  // Actualiza hacia dónde mira el iris en cada cuadro.
  step(now: number, dt: number) {
    if (this.look) {
      this.targetLook = this.look;
    } else if (now > this.nextDartAt) {
      this.nextDartAt = now + rng.NextNumber(0.4, 1.6);
      this.targetLook = new Vector2(
        rng.NextNumber(-1, 1),
        rng.NextNumber(-0.7, 0.7),
      );
    }
    this.currentLook = this.currentLook.Lerp(
      this.targetLook,
      math.min(1, dt * 16),
    );
    const jitter = new Vector2(
      math.noise(now * 7, 1.3),
      math.noise(now * 7, 7.1),
    ).mul(0.025);
    const pos = this.currentLook.add(jitter);
    this.iris.Position = new UDim2(
      0.5,
      pos.X * this.width * 0.24,
      0.5,
      pos.Y * this.height * 0.13,
    );
  }

  // Dónde van los centros de los párpados con el ojo abierto `amount` (0..1). El arco de arriba va
  // del 55 % del alto (cerrado: pasa la mitad y se cruza con el otro) al 4 % (abierto).
  private lidPositions(amount: number): [
    UDim2,
    UDim2,
  ] {
    const edge = this.height * (0.55 - 0.51 * amount);
    return [
      new UDim2(0.5, 0, 0, edge + this.lidRadius),
      new UDim2(0.5, 0, 0, this.height - edge - this.lidRadius),
    ];
  }
}
