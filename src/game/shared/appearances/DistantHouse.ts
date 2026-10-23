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

export function build(scale: number): DistantHouseParts {
  const model = new Instance('Model');
  model.Name = 'DistantHouse';

  // Las medidas se escriben a escala 1; aquí se escalan tamaño y posición (no el giro).
  const block = (
    size: Vector3,
    cf: CFrame,
    color: Color3,
    material: Enum.Material = Enum.Material.SmoothPlastic,
    shape: Enum.PartType = Enum.PartType.Block,
  ): Part => {
    const part = new Instance('Part');
    part.Shape = shape;
    part.Size = size.mul(scale);
    part.CFrame = new CFrame(cf.Position.mul(scale)).mul(cf.Rotation);
    part.Color = color;
    part.Anchored = true;
    part.CanCollide = false;
    part.CanQuery = false;
    part.CanTouch = false;
    part.CastShadow = false;
    part.Material = material;
    part.Parent = model;
    return part;
  };
  const front = -BODY.Z / 2; // z de la fachada
  const halfWidth = BODY.X / 2;

  // Montículo bajo toda la planta (cerca incluida): en una ladera, el lado de abajo no queda
  // en el aire (client/DistantHouse la apoya en el punto más bajo de la planta)
  block(new Vector3(38, 24, 35), new CFrame(0, -12, -5.5), MOUND);

  // Cuerpo, zócalo y cornisa
  block(BODY, new CFrame(0, BODY.Y / 2, 0), WHITE);
  block(
    new Vector3(BODY.X + 0.8, 1.2, BODY.Z + 0.8),
    new CFrame(0, 0.6, 0),
    PALE_PINK,
  );
  block(
    new Vector3(BODY.X + 0.6, 0.6, BODY.Z + 0.6),
    new CFrame(0, BODY.Y - 0.3, 0),
    PALE_PINK,
  );

  // Techo a dos aguas. El hastial es un cuadrado girado 45°: la mitad de abajo queda dentro
  // del cuerpo y la de arriba es el triángulo. Encima, dos faldones rosas que sobresalen.
  const rise = halfWidth * math.tan(ROOF_PITCH);
  const slope = math.sqrt(halfWidth * halfWidth + rise * rise);
  block(
    new Vector3(slope, slope, BODY.Z),
    new CFrame(0, BODY.Y, 0).mul(CFrame.Angles(0, 0, ROOF_PITCH)),
    WHITE,
  );
  for (const sign of [
    -1,
    1,
  ]) {
    const middle = new Vector3((sign * halfWidth) / 2, BODY.Y + rise / 2, 0);
    const normal = new Vector3(sign * rise, halfWidth, 0).div(slope);
    const downhill = new Vector3(sign * halfWidth, -rise, 0).div(slope);
    // +2.4 de largo y corrido 1.2 hacia el alero: llega justo al caballete y sobresale abajo
    const center = middle.add(normal.mul(0.4)).add(downhill.mul(1.2));
    block(
      new Vector3(slope + 2.4, 0.8, BODY.Z + 2),
      new CFrame(center).mul(CFrame.Angles(0, 0, -sign * ROOF_PITCH)),
      PINK,
    );
  }
  block(
    new Vector3(1, 1, BODY.Z + 2.2),
    new CFrame(0, BODY.Y + rise + 0.4, 0).mul(
      CFrame.Angles(0, 0, math.rad(45)),
    ),
    PINK,
  ); // caballete

  // Chimenea en el faldón derecho
  block(
    new Vector3(2.6, 8, 2.6),
    new CFrame(halfWidth / 2, BODY.Y + rise / 2 + 2.5, 4),
    BRICK,
    Enum.Material.Brick,
  );
  block(
    new Vector3(3.2, 0.6, 3.2),
    new CFrame(halfWidth / 2, BODY.Y + rise / 2 + 6.8, 4),
    PALE_PINK,
  );

  // Ventana redonda del ático
  const atticY = BODY.Y + rise * 0.45;
  const sideways = CFrame.Angles(0, math.pi / 2, 0); // el eje del cilindro mira hacia el frente
  block(
    new Vector3(0.3, 5.2, 5.2),
    new CFrame(0, atticY, front - 0.1).mul(sideways),
    WHITE,
    undefined,
    Enum.PartType.Cylinder,
  );
  const attic = block(
    new Vector3(0.3, 4.2, 4.2),
    new CFrame(0, atticY, front - 0.2).mul(sideways),
    PALE_PINK,
    Enum.Material.Neon,
    Enum.PartType.Cylinder,
  );

  // Puerta principal con marco, pomo y porche
  block(new Vector3(6.2, 10, 0.3), new CFrame(-6, 5, front - 0.1), WHITE);
  block(new Vector3(5, 9, 0.4), new CFrame(-6, 4.5, front - 0.2), DOOR);
  block(
    new Vector3(0.6, 0.6, 0.6),
    new CFrame(-4.2, 4.5, front - 0.5),
    Color3.fromRGB(240, 200, 90),
    Enum.Material.Metal,
    Enum.PartType.Ball,
  );
  block(
    new Vector3(11, 0.8, 6),
    new CFrame(-6, 0.4, front - 3),
    WOOD,
    Enum.Material.WoodPlanks,
  );
  block(new Vector3(12, 0.6, 7), new CFrame(-6, 10.8, front - 3.2), PINK);
  for (const dx of [
    -5,
    5,
  ]) {
    block(
      new Vector3(0.8, 10, 0.8),
      new CFrame(-6 + dx, 5.8, front - 6),
      WHITE,
    );
  }
  const porchBulb = block(
    new Vector3(0.8, 0.8, 0.8),
    new CFrame(-6, 10, front - 3),
    WHITE,
    Enum.Material.Neon,
    Enum.PartType.Ball,
  );
  const porchLight = new Instance('PointLight');
  porchLight.Range = 24;
  porchLight.Brightness = 1.5;
  porchLight.Color = Color3.fromRGB(255, 220, 170);
  porchLight.Parent = porchBulb;

  // Ventana principal: marco, contraventanas, cruz. La figura se asoma delante del vidrio.
  block(new Vector3(6.8, 5.8, 0.3), new CFrame(5, 8, front - 0.05), WHITE);
  const window = block(
    new Vector3(6, 5, 0.4),
    new CFrame(5, 8, front - 0.1),
    Color3.fromRGB(255, 240, 170),
    Enum.Material.Neon,
  );
  block(new Vector3(0.3, 5, 0.2), new CFrame(5, 8, front - 0.35), WHITE);
  block(new Vector3(6, 0.3, 0.2), new CFrame(5, 8, front - 0.35), WHITE);
  for (const dx of [
    -4,
    4,
  ]) {
    block(new Vector3(1.6, 5.6, 0.3), new CFrame(5 + dx, 8, front - 0.2), PINK);
  }
  block(new Vector3(7.4, 0.5, 1), new CFrame(5, 5.2, front - 0.5), WHITE); // alféizar
  const light = new Instance('SurfaceLight');
  light.Face = Enum.NormalId.Front;
  light.Range = 40;
  light.Brightness = 3;
  light.Color = Color3.fromRGB(255, 220, 120);
  light.Parent = window;
  const figure = block(
    new Vector3(1.2, 3.6, 0.3),
    new CFrame(5, 7.4, front - 0.4),
    new Color3(0, 0, 0),
  );
  figure.Transparency = 1;

  // Laterales: ventanas que reflejan el cielo y, a la derecha, una puerta en el segundo piso
  // sin escalera ni balcón (donde iría la cuarta ventana).
  for (const sign of [
    -1,
    1,
  ]) {
    const x = sign * (halfWidth + 0.1);
    for (const z of [
      -4,
      4,
    ]) {
      if (sign > 0 && z > 0) {
        continue;
      }
      block(new Vector3(0.3, 4.6, 4), new CFrame(x, 7.5, z), WHITE);
      block(
        new Vector3(0.4, 3.8, 3.2),
        new CFrame(x + sign * 0.05, 7.5, z),
        GLASS,
        Enum.Material.Glass,
      );
    }
  }
  block(
    new Vector3(0.3, 6.4, 3.6),
    new CFrame(halfWidth + 0.1, 10.6, 4.5),
    WHITE,
  );
  block(
    new Vector3(0.4, 5.6, 2.8),
    new CFrame(halfWidth + 0.15, 10.6, 4.5),
    SKY_DOOR,
  );

  // Cerca blanca de estacas con hueco frente al porche, camino de piedras y el globo
  const fenceZ = front - 11;
  for (let x = -17; x <= 17; x += 2) {
    if (math.abs(x + 6) > 2) {
      block(new Vector3(0.6, 3, 0.3), new CFrame(x, 1.5, fenceZ), WHITE);
    }
  }
  for (const y of [
    1,
    2.3,
  ]) {
    for (const [from, to] of [
      [
        -17.3,
        -8.5,
      ],
      [
        -3.5,
        17.3,
      ],
    ]) {
      block(
        new Vector3(to - from, 0.3, 0.2),
        new CFrame((from + to) / 2, y, fenceZ + 0.2),
        WHITE,
      );
    }
  }
  for (const [stoneX, stoneZ] of [
    [
      -6.3,
      front - 7.5,
    ],
    [
      -5.7,
      front - 9.5,
    ],
  ]) {
    block(
      new Vector3(2.4, 0.2, 1.6),
      new CFrame(stoneX, 0.1, stoneZ),
      Color3.fromRGB(214, 210, 200),
      Enum.Material.Slate,
    );
  }
  block(new Vector3(0.08, 7, 0.08), new CFrame(13, 5.5, fenceZ - 0.3), WHITE); // hilo
  block(
    new Vector3(2.8, 2.8, 2.8),
    new CFrame(13, 10.3, fenceZ - 0.3),
    Color3.fromRGB(255, 120, 160),
    Enum.Material.SmoothPlastic,
    Enum.PartType.Ball,
  );

  model.WorldPivot = CFrame.identity;
  return {
    model,
    window,
    light,
    figure,
    attic,
    porchBulb,
    porchLight,
  };
}
