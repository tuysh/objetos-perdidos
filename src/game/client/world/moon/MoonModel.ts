// La Luna low-poly: una bola facetada (cada cara con un tono un poco distinto) con dos ojos en la
// cara de delante (-Z) y una lágrima bajo cada uno. Cambia de color según la fase.
import * as LowPoly from 'common/shared/LowPoly';
import { Colors } from 'common/shared/Theme';
import type { MoonPhase } from 'game/shared/WorldState';

const EYE_SOCKET_COLOR = Color3.fromRGB(24, 16, 34);
const EYE_WHITE_COLOR = Color3.fromRGB(246, 240, 236);
const PUPIL_COLOR = Color3.fromRGB(12, 8, 18);
const TEAR_COLOR = Color3.fromRGB(36, 22, 48);
const RED_TEAR_COLOR = Color3.fromRGB(140, 12, 20);
const LID_SHADE = 0.78;

const BODY_COLORS: Record<MoonPhase, Color3> = {
  llena: Colors.moon,
  roja: Color3.fromRGB(200, 32, 44),
  creciente: Color3.fromRGB(190, 200, 235),
  nueva: Color3.fromRGB(34, 28, 52),
};
const IRIS_COLORS: Record<MoonPhase, Color3> = {
  llena: Color3.fromRGB(78, 66, 112),
  roja: Color3.fromRGB(255, 65, 75),
  creciente: Color3.fromRGB(90, 110, 150),
  nueva: Color3.fromRGB(48, 40, 68),
};

function shaded(base: Color3, shade: number): Color3 {
  return new Color3(
    math.clamp(base.R * shade, 0, 1),
    math.clamp(base.G * shade, 0, 1),
    math.clamp(base.B * shade, 0, 1),
  );
}

// Un ojo: lo que se mueve (iris, pupila, brillo, párpados) y la lágrima, que solo cambia de color.
class MoonEye {
  readonly iris: Part;
  readonly tear: Part;
  readonly topLid: Part;
  readonly bottomLid: Part;
  private readonly pupil: Part;
  private readonly glint: Part;

  constructor(
    parent: Instance,
    private readonly center: Vector3,
    private readonly width: number,
    private readonly height: number,
  ) {
    const glowing: LowPoly.PartProps = { Material: Enum.Material.Neon, CastShadow: false, Parent: parent };
    const matte: LowPoly.PartProps = { ...glowing, Material: Enum.Material.SmoothPlastic };

    // Cuenca oscura y, encima, el blanco del ojo (octágonos)
    const socket = new CFrame(center).mul(CFrame.Angles(0, math.pi, 0));
    LowPoly.prism(LowPoly.regularPolygon(8, width * 0.56), 1.6, socket, {
      ...matte,
      Color: EYE_SOCKET_COLOR,
    });
    LowPoly.prism(LowPoly.regularPolygon(8, width * 0.46), 1.8, socket.mul(new CFrame(0, 0, 0.6)), {
      ...glowing,
      Color: EYE_WHITE_COLOR,
    });

    this.iris = this.block(
      { ...glowing, Color: IRIS_COLORS.llena },
      new Vector3(height * 0.56, height * 0.56, 1.2),
      -1.6,
    );
    this.pupil = this.block(
      { ...matte, Color: PUPIL_COLOR },
      new Vector3(height * 0.28, height * 0.28, 1.2),
      -2.0,
    );
    this.glint = LowPoly.part(
      { ...glowing, Color: new Color3(1, 1, 1) },
      {
        Size: new Vector3(height * 0.14, height * 0.14, 1.2),
        CFrame: new CFrame(center.add(new Vector3(-width * 0.1, height * 0.1, -2.4))),
      },
    );

    const lidSize = new Vector3(width * 1.1, height * 0.15, 2.6);
    this.topLid = LowPoly.part(
      { ...glowing, Color: Colors.moon },
      { Size: lidSize, CFrame: new CFrame(center.add(new Vector3(0, height * 0.45, -1.8))) },
    );
    this.bottomLid = LowPoly.part(
      { ...glowing, Color: Colors.moon },
      { Size: lidSize, CFrame: new CFrame(center.add(new Vector3(0, -height * 0.45, -1.8))) },
    );

    this.tear = LowPoly.part(
      { ...matte, Color: TEAR_COLOR },
      {
        Size: new Vector3(width * 0.18, height * 1.1, 1.2),
        CFrame: new CFrame(center.add(new Vector3(0, -height * 0.95, -0.4))),
      },
    );
  }

  // Una pieza centrada en el ojo, `depth` studs hacia delante.
  private block(props: LowPoly.PartProps, size: Vector3, depth: number): Part {
    return LowPoly.part(props, { Size: size, CFrame: new CFrame(this.center.add(new Vector3(0, 0, depth))) });
  }

  // `look` va de -1 a 1 en cada eje; `openness` de 0 (cerrado) a 1 (abierto).
  pose(moon: CFrame, look: Vector2, openness: number) {
    const dx = look.X * this.width * 0.16;
    const dy = look.Y * this.height * 0.14;
    this.iris.CFrame = moon.mul(new CFrame(this.center.add(new Vector3(dx, dy, -1.6))));
    this.pupil.CFrame = moon.mul(new CFrame(this.center.add(new Vector3(dx * 1.1, dy * 1.1, -2.0))));
    const glintOffset = new Vector3(dx * 0.8 - this.width * 0.08, dy * 0.8 + this.height * 0.08, -2.4);
    this.glint.CFrame = moon.mul(new CFrame(this.center.add(glintOffset)));

    // Los párpados crecen hacia el centro al cerrarse
    const closedFraction = 1 - math.clamp(openness, 0.05, 1);
    const lidHeight = math.max(this.height * 0.14, this.height * 0.55 * closedFraction);
    const lidOffset = this.height * 0.5 - lidHeight * 0.5;
    const lidSize = new Vector3(this.width * 1.1, lidHeight, 2.6);
    this.topLid.Size = lidSize;
    this.bottomLid.Size = lidSize;
    this.topLid.CFrame = moon.mul(new CFrame(this.center.add(new Vector3(0, lidOffset, -1.8))));
    this.bottomLid.CFrame = moon.mul(new CFrame(this.center.add(new Vector3(0, -lidOffset, -1.8))));
  }
}

export class MoonModel {
  readonly model: Model;
  private readonly faces: { part: BasePart; shade: number }[] = [];
  private readonly eyes: MoonEye[];

  constructor(radius: number, seed: number) {
    this.model = new Instance('Model');
    this.model.Name = 'Moon';
    this.model.WorldPivot = CFrame.identity;

    this.buildBody(radius, seed);
    const frontZ = -radius * 0.88;
    this.eyes = [
      new MoonEye(this.model, new Vector3(-radius * 0.32, radius * 0.1, frontZ), radius * 0.42, radius * 0.3),
      new MoonEye(this.model, new Vector3(radius * 0.3, radius * 0.04, frontZ), radius * 0.36, radius * 0.26),
    ];
    this.applyPhase('llena');
  }

  // La bola facetada; cada cara guarda su tono para poder recolorearla con otra fase.
  private buildBody(radius: number, seed: number) {
    const body = new Instance('Folder');
    body.Name = 'Body';
    body.Parent = this.model;
    LowPoly.blob(
      CFrame.identity,
      Vector3.one.mul(radius * 2),
      { Color: Colors.moon, Material: Enum.Material.Neon, CastShadow: false, Parent: body },
      { detail: 'ico', jitter: 0.08, seed },
    );

    const random = new Random(seed);
    for (const face of body.GetChildren()) {
      if (face.IsA('BasePart')) {
        const shade = 0.82 + random.NextNumber(-0.06, 0.06);
        face.Color = shaded(Colors.moon, shade);
        this.faces.push({ part: face, shade });
      }
    }
  }

  applyPhase(phase: MoonPhase) {
    const bodyColor = BODY_COLORS[phase] ?? Colors.moon;
    const irisColor = IRIS_COLORS[phase] ?? IRIS_COLORS.llena;
    const tearColor = phase === 'roja' ? RED_TEAR_COLOR : TEAR_COLOR;

    for (const face of this.faces) {
      face.part.Color = shaded(bodyColor, face.shade);
    }
    for (const eye of this.eyes) {
      eye.topLid.Color = shaded(bodyColor, LID_SHADE);
      eye.bottomLid.Color = shaded(bodyColor, LID_SHADE);
      eye.iris.Color = irisColor;
      eye.tear.Color = tearColor;
    }
  }

  pose(moon: CFrame, look: Vector2, openness: number) {
    this.model.PivotTo(moon);
    for (const eye of this.eyes) {
      eye.pose(moon, look, openness);
    }
  }
}
