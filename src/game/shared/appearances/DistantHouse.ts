// La casa lejana: blanca, techo rosa, una ventana encendida (ver docs/lore.md). La coloca y la
// anima client/DistantHouse.
// Casi una casa de cuento, salvo por los detalles que no cuadran: una puerta en el segundo
// piso sin escalera, cuadros vacíos de ventana, un globo atado a la cerca que nunca se mueve.
//
// Origen = suelo, frente hacia -Z. Todo sin colisión ni sombra: se ve siempre de lejos.

// El modelo (sin padre) y las partes que anima el cliente.
export interface DistantHouseParts {
  model: Model;
  window: BasePart; // ventana principal (cambia de color con la fase)
  light: SurfaceLight; // su luz, solo de noche
  figure: BasePart; // silueta en la ventana (Transparency 1 = escondida)
  attic: BasePart; // ventana redonda del ático
  porchBulb: BasePart;
  porchLight: PointLight;
}

const WHITE = Color3.fromRGB(250, 248, 240);
const PINK = Color3.fromRGB(235, 90, 110);
const PALE_PINK = Color3.fromRGB(244, 204, 214);
const DOOR = Color3.fromRGB(196, 66, 92);
const SKY_DOOR = Color3.fromRGB(150, 196, 240);
const GLASS = Color3.fromRGB(176, 200, 222);
const BRICK = Color3.fromRGB(196, 120, 120);
const WOOD = Color3.fromRGB(226, 214, 196);
const MOUND = Color3.fromRGB(165, 222, 170); // el pasto de las colinas del horizonte

const BODY = new Vector3(24, 14, 20); // cuerpo de la casa
const ROOF_PITCH = math.rad(45); // techo empinado, de cuento

const FRONT_Z = -BODY.Z / 2; // z de la fachada
const HALF_WIDTH = BODY.X / 2;
const ROOF_RISE = HALF_WIDTH * math.tan(ROOF_PITCH);
const ROOF_SLOPE = math.sqrt(HALF_WIDTH * HALF_WIDTH + ROOF_RISE * ROOF_RISE);
const FENCE_Z = FRONT_Z - 11;

class DistantHouseBuilder {
  readonly model: Model;

  constructor(private readonly scale: number) {
    this.model = new Instance('Model');
    this.model.Name = 'DistantHouse';
  }

  build(): DistantHouseParts {
    this.buildMound();
    this.buildBody();
    this.buildRoof();
    this.buildChimney();
    const attic = this.buildAtticWindow();
    const porch = this.buildDoorAndPorch();
    const mainWindow = this.buildMainWindow();
    this.buildSideWindows();
    this.buildFenceAndBalloon();
    this.model.WorldPivot = CFrame.identity;
    return {
      model: this.model,
      window: mainWindow.window,
      light: mainWindow.light,
      figure: mainWindow.figure,
      attic,
      porchBulb: porch.bulb,
      porchLight: porch.light,
    };
  }

  // Las medidas se escriben a escala 1; aquí se escalan tamaño y posición (no el giro).
  private block(
    size: Vector3,
    cframe: CFrame,
    color: Color3,
    material: Enum.Material = Enum.Material.SmoothPlastic,
    shape: Enum.PartType = Enum.PartType.Block,
  ): Part {
    const part = new Instance('Part');
    part.Shape = shape;
    part.Size = size.mul(this.scale);
    part.CFrame = new CFrame(cframe.Position.mul(this.scale)).mul(cframe.Rotation);
    part.Color = color;
    part.Anchored = true;
    part.CanCollide = false;
    part.CanQuery = false;
    part.CanTouch = false;
    part.CastShadow = false;
    part.Material = material;
    part.Parent = this.model;
    return part;
  }

  // Montículo bajo toda la planta (cerca incluida): en una ladera, el lado de abajo no queda
  // en el aire (client/DistantHouse la apoya en el punto más bajo de la planta).
  private buildMound() {
    this.block(new Vector3(38, 24, 35), new CFrame(0, -12, -5.5), MOUND);
  }

  // Cuerpo, zócalo y cornisa.
  private buildBody() {
    this.block(BODY, new CFrame(0, BODY.Y / 2, 0), WHITE);
    this.block(new Vector3(BODY.X + 0.8, 1.2, BODY.Z + 0.8), new CFrame(0, 0.6, 0), PALE_PINK);
    this.block(new Vector3(BODY.X + 0.6, 0.6, BODY.Z + 0.6), new CFrame(0, BODY.Y - 0.3, 0), PALE_PINK);
  }

  // Techo a dos aguas. El hastial es un cuadrado girado 45°: la mitad de abajo queda dentro
  // del cuerpo y la de arriba es el triángulo. Encima, dos faldones rosas que sobresalen y el
  // caballete.
  private buildRoof() {
    this.block(
      new Vector3(ROOF_SLOPE, ROOF_SLOPE, BODY.Z),
      new CFrame(0, BODY.Y, 0).mul(CFrame.Angles(0, 0, ROOF_PITCH)),
      WHITE,
    );
    for (const sign of [-1, 1]) {
      const middle = new Vector3((sign * HALF_WIDTH) / 2, BODY.Y + ROOF_RISE / 2, 0);
      const normal = new Vector3(sign * ROOF_RISE, HALF_WIDTH, 0).div(ROOF_SLOPE);
      const downhill = new Vector3(sign * HALF_WIDTH, -ROOF_RISE, 0).div(ROOF_SLOPE);
      // +2.4 de largo y corrido 1.2 hacia el alero: llega justo al caballete y sobresale abajo
      const center = middle.add(normal.mul(0.4)).add(downhill.mul(1.2));
      this.block(
        new Vector3(ROOF_SLOPE + 2.4, 0.8, BODY.Z + 2),
        new CFrame(center).mul(CFrame.Angles(0, 0, -sign * ROOF_PITCH)),
        PINK,
      );
    }
    this.block(
      new Vector3(1, 1, BODY.Z + 2.2),
      new CFrame(0, BODY.Y + ROOF_RISE + 0.4, 0).mul(CFrame.Angles(0, 0, math.rad(45))),
      PINK,
    );
  }

  // Chimenea de ladrillo en el faldón derecho.
  private buildChimney() {
    const x = HALF_WIDTH / 2;
    this.block(
      new Vector3(2.6, 8, 2.6),
      new CFrame(x, BODY.Y + ROOF_RISE / 2 + 2.5, 4),
      BRICK,
      Enum.Material.Brick,
    );
    this.block(new Vector3(3.2, 0.6, 3.2), new CFrame(x, BODY.Y + ROOF_RISE / 2 + 6.8, 4), PALE_PINK);
  }

  // Ventana redonda del ático (dos cilindros acostados mirando al frente).
  private buildAtticWindow(): Part {
    const y = BODY.Y + ROOF_RISE * 0.45;
    const facingFront = CFrame.Angles(0, math.pi / 2, 0);
    this.block(
      new Vector3(0.3, 5.2, 5.2),
      new CFrame(0, y, FRONT_Z - 0.1).mul(facingFront),
      WHITE,
      undefined,
      Enum.PartType.Cylinder,
    );
    return this.block(
      new Vector3(0.3, 4.2, 4.2),
      new CFrame(0, y, FRONT_Z - 0.2).mul(facingFront),
      PALE_PINK,
      Enum.Material.Neon,
      Enum.PartType.Cylinder,
    );
  }

  // Puerta principal con marco y pomo; porche con piso, techito, dos postes y un foco.
  private buildDoorAndPorch() {
    this.block(new Vector3(6.2, 10, 0.3), new CFrame(-6, 5, FRONT_Z - 0.1), WHITE);
    this.block(new Vector3(5, 9, 0.4), new CFrame(-6, 4.5, FRONT_Z - 0.2), DOOR);
    this.block(
      new Vector3(0.6, 0.6, 0.6),
      new CFrame(-4.2, 4.5, FRONT_Z - 0.5),
      Color3.fromRGB(240, 200, 90),
      Enum.Material.Metal,
      Enum.PartType.Ball,
    );
    this.block(new Vector3(11, 0.8, 6), new CFrame(-6, 0.4, FRONT_Z - 3), WOOD, Enum.Material.WoodPlanks);
    this.block(new Vector3(12, 0.6, 7), new CFrame(-6, 10.8, FRONT_Z - 3.2), PINK);
    for (const offsetX of [-5, 5]) {
      this.block(new Vector3(0.8, 10, 0.8), new CFrame(-6 + offsetX, 5.8, FRONT_Z - 6), WHITE);
    }

    const bulb = this.block(
      new Vector3(0.8, 0.8, 0.8),
      new CFrame(-6, 10, FRONT_Z - 3),
      WHITE,
      Enum.Material.Neon,
      Enum.PartType.Ball,
    );
    const light = new Instance('PointLight');
    light.Range = 24;
    light.Brightness = 1.5;
    light.Color = Color3.fromRGB(255, 220, 170);
    light.Parent = bulb;
    return { bulb, light };
  }

  // Ventana principal: marco, vidrio encendido, cruz, contraventanas y alféizar. La figura se
  // asoma delante del vidrio.
  private buildMainWindow() {
    this.block(new Vector3(6.8, 5.8, 0.3), new CFrame(5, 8, FRONT_Z - 0.05), WHITE);
    const window = this.block(
      new Vector3(6, 5, 0.4),
      new CFrame(5, 8, FRONT_Z - 0.1),
      Color3.fromRGB(255, 240, 170),
      Enum.Material.Neon,
    );
    this.block(new Vector3(0.3, 5, 0.2), new CFrame(5, 8, FRONT_Z - 0.35), WHITE);
    this.block(new Vector3(6, 0.3, 0.2), new CFrame(5, 8, FRONT_Z - 0.35), WHITE);
    for (const offsetX of [-4, 4]) {
      this.block(new Vector3(1.6, 5.6, 0.3), new CFrame(5 + offsetX, 8, FRONT_Z - 0.2), PINK);
    }
    this.block(new Vector3(7.4, 0.5, 1), new CFrame(5, 5.2, FRONT_Z - 0.5), WHITE);

    const light = new Instance('SurfaceLight');
    light.Face = Enum.NormalId.Front;
    light.Range = 40;
    light.Brightness = 3;
    light.Color = Color3.fromRGB(255, 220, 120);
    light.Parent = window;

    const figure = this.block(
      new Vector3(1.2, 3.6, 0.3),
      new CFrame(5, 7.4, FRONT_Z - 0.4),
      new Color3(0, 0, 0),
    );
    figure.Transparency = 1;
    return { window, light, figure };
  }

  // Laterales: ventanas que reflejan el cielo y, a la derecha, una puerta en el segundo piso
  // sin escalera ni balcón (donde iría la cuarta ventana).
  private buildSideWindows() {
    for (const sign of [-1, 1]) {
      const x = sign * (HALF_WIDTH + 0.1);
      for (const z of [-4, 4]) {
        const isWhereTheDoorGoes = sign > 0 && z > 0;
        if (isWhereTheDoorGoes) {
          continue;
        }
        this.block(new Vector3(0.3, 4.6, 4), new CFrame(x, 7.5, z), WHITE);
        this.block(
          new Vector3(0.4, 3.8, 3.2),
          new CFrame(x + sign * 0.05, 7.5, z),
          GLASS,
          Enum.Material.Glass,
        );
      }
    }
    this.block(new Vector3(0.3, 6.4, 3.6), new CFrame(HALF_WIDTH + 0.1, 10.6, 4.5), WHITE);
    this.block(new Vector3(0.4, 5.6, 2.8), new CFrame(HALF_WIDTH + 0.15, 10.6, 4.5), SKY_DOOR);
  }

  // Cerca blanca de estacas con hueco frente al porche, camino de piedras y el globo atado.
  private buildFenceAndBalloon() {
    for (let x = -17; x <= 17; x += 2) {
      const isInFrontOfPorch = math.abs(x + 6) <= 2;
      if (!isInFrontOfPorch) {
        this.block(new Vector3(0.6, 3, 0.3), new CFrame(x, 1.5, FENCE_Z), WHITE);
      }
    }
    for (const railY of [1, 2.3]) {
      for (const [fromX, toX] of [
        [-17.3, -8.5],
        [-3.5, 17.3],
      ]) {
        this.block(
          new Vector3(toX - fromX, 0.3, 0.2),
          new CFrame((fromX + toX) / 2, railY, FENCE_Z + 0.2),
          WHITE,
        );
      }
    }
    for (const [stoneX, stoneZ] of [
      [-6.3, FRONT_Z - 7.5],
      [-5.7, FRONT_Z - 9.5],
    ]) {
      this.block(
        new Vector3(2.4, 0.2, 1.6),
        new CFrame(stoneX, 0.1, stoneZ),
        Color3.fromRGB(214, 210, 200),
        Enum.Material.Slate,
      );
    }
    this.block(new Vector3(0.08, 7, 0.08), new CFrame(13, 5.5, FENCE_Z - 0.3), WHITE); // el hilo
    this.block(
      new Vector3(2.8, 2.8, 2.8),
      new CFrame(13, 10.3, FENCE_Z - 0.3),
      Color3.fromRGB(255, 120, 160),
      Enum.Material.SmoothPlastic,
      Enum.PartType.Ball,
    );
  }
}

export function build(scale: number): DistantHouseParts {
  return new DistantHouseBuilder(scale).build();
}
