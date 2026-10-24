// Modelos procedurales low-poly para los escondites y salidas del modo difícil (docs/modo-dificil.md, sección 7).
// Armario, escritorio, ducto de ventilación, ventana trasera, trampilla y escondites de campo.
// Todos se construyen con primitivas de LowPoly y colores de Theme.Colors.
import * as LowPoly from 'common/shared/LowPoly';
import { Colors } from 'common/shared/Theme';

function props(
  color: Color3,
  parent: Instance,
  material: Enum.Material = Enum.Material.SmoothPlastic,
  solid = false,
): LowPoly.PartProps {
  return {
    Color: color,
    Material: material,
    CanCollide: solid,
    Parent: parent,
  };
}

function box(size: Vector3, cf: CFrame, boxProps: LowPoly.PartProps): Part {
  return LowPoly.part(boxProps, { Size: size, CFrame: cf });
}

function createAnchor(name: string, size: Vector3, cf: CFrame, parent: Instance): BasePart {
  const anchor = LowPoly.part(
    {
      Name: name,
      Transparency: 1,
      CanCollide: false,
      Parent: parent,
    },
    {
      Size: size,
      CFrame: cf.mul(new CFrame(0, size.Y / 2, 0)),
    },
  );
  // breakHideoutVisuals se apoya en esto para poner las astillas en el suelo.
  if (parent.IsA('Model')) {
    parent.PrimaryPart = anchor;
  }
  return anchor;
}

// Armario de madera alto con dos puertas entreabiertas y tiradores metálicos.
export function closet(cf: CFrame, parent: Instance): BasePart {
  const model = new Instance('Model');
  model.Name = 'Closet';
  model.Parent = parent;

  const woodProps = props(Colors.inkSoft, model, Enum.Material.Wood, true);
  const darkProps = props(Colors.ink, model, Enum.Material.SmoothPlastic, false);
  const handleProps = props(Colors.butter, model, Enum.Material.Metal, false);

  // Paredes del armario: fondo, laterales, techo y base
  box(new Vector3(3.6, 6.8, 0.2), cf.mul(new CFrame(0, 3.4, 1.2)), woodProps); // fondo
  box(new Vector3(0.2, 6.8, 2.4), cf.mul(new CFrame(-1.7, 3.4, 0)), woodProps); // lateral izq
  box(new Vector3(0.2, 6.8, 2.4), cf.mul(new CFrame(1.7, 3.4, 0)), woodProps); // lateral der
  box(new Vector3(3.8, 0.25, 2.6), cf.mul(new CFrame(0, 6.75, 0)), woodProps); // techo
  box(new Vector3(3.8, 0.25, 2.6), cf.mul(new CFrame(0, 0.15, 0)), woodProps); // base

  // Fondo interior oscuro
  box(new Vector3(3.2, 6.4, 0.1), cf.mul(new CFrame(0, 3.4, 1.05)), darkProps);

  // Puerta izquierda ligeramente entreabierta
  const doorLeftCf = cf.mul(new CFrame(-0.9, 3.4, -1.2)).mul(CFrame.Angles(0, math.rad(-15), 0));
  box(new Vector3(1.6, 6.4, 0.15), doorLeftCf, props(Colors.paperDim, model, Enum.Material.Wood, true));
  box(new Vector3(0.1, 0.6, 0.2), doorLeftCf.mul(new CFrame(0.6, 0, -0.15)), handleProps);

  // Puerta derecha
  const doorRightCf = cf.mul(new CFrame(0.9, 3.4, -1.2)).mul(CFrame.Angles(0, math.rad(25), 0));
  box(new Vector3(1.6, 6.4, 0.15), doorRightCf, props(Colors.paperDim, model, Enum.Material.Wood, true));
  box(new Vector3(0.1, 0.6, 0.2), doorRightCf.mul(new CFrame(-0.6, 0, -0.15)), handleProps);

  const anchor = createAnchor('ClosetAnchor', new Vector3(4, 7, 3), cf, model);
  return anchor;
}

// Escritorio con hueco libre abajo donde meterse.
export function desk(cf: CFrame, parent: Instance): BasePart {
  const model = new Instance('Model');
  model.Name = 'Desk';
  model.Parent = parent;

  const topProps = props(Colors.paperDim, model, Enum.Material.Wood, true);
  const legProps = props(Colors.inkSoft, model, Enum.Material.Wood, true);
  const handleProps = props(Colors.butter, model, Enum.Material.Metal, false);

  // Tablero superior
  box(new Vector3(5.2, 0.35, 3.2), cf.mul(new CFrame(0, 2.8, 0)), topProps);

  // Cajonera lateral izquierda
  box(new Vector3(1.2, 2.6, 3.0), cf.mul(new CFrame(-1.9, 1.3, 0)), legProps);
  // Cajonera lateral derecha
  box(new Vector3(1.2, 2.6, 3.0), cf.mul(new CFrame(1.9, 1.3, 0)), legProps);

  // Fondo superior del hueco (deja pasar la luz abajo)
  box(new Vector3(2.6, 1.0, 0.15), cf.mul(new CFrame(0, 2.2, 1.4)), legProps);

  // Tiradores de los cajones
  for (const y of [0.8, 1.6, 2.2]) {
    box(new Vector3(0.5, 0.1, 0.1), cf.mul(new CFrame(-1.9, y, -1.55)), handleProps);
    box(new Vector3(0.5, 0.1, 0.1), cf.mul(new CFrame(1.9, y, -1.55)), handleProps);
  }

  // Hueco central libre: 2.6 de ancho x 2.6 de alto x 3.0 de fondo
  const anchor = createAnchor('DeskAnchor', new Vector3(5.2, 3.0, 3.2), cf, model);
  return anchor;
}

// Rejilla y ducto de ventilación metálico bajo el suelo / pared.
export function duct(cf: CFrame, parent: Instance): BasePart {
  const model = new Instance('Model');
  model.Name = 'Duct';
  model.Parent = parent;

  const metalProps = props(Colors.mint, model, Enum.Material.Metal, true);
  const frameProps = props(Colors.lavender, model, Enum.Material.Metal, true);

  // Ducto hueco (fondo, techo, suelo y costados): adentro cabe el que se esconde
  box(new Vector3(3.6, 2.6, 0.2), cf.mul(new CFrame(0, 1.3, 2.3)), metalProps); // fondo
  box(new Vector3(3.6, 0.2, 3.6), cf.mul(new CFrame(0, 2.5, 0.6)), metalProps); // techo
  box(new Vector3(3.6, 0.2, 3.6), cf.mul(new CFrame(0, 0.1, 0.6)), metalProps); // suelo
  box(new Vector3(0.2, 2.6, 3.6), cf.mul(new CFrame(-1.7, 1.3, 0.6)), metalProps); // costado izq
  box(new Vector3(0.2, 2.6, 3.6), cf.mul(new CFrame(1.7, 1.3, 0.6)), metalProps); // costado der

  // Marco de la rejilla frontal
  box(new Vector3(3.4, 0.2, 0.2), cf.mul(new CFrame(0, 2.5, -1.2)), frameProps);
  box(new Vector3(3.4, 0.2, 0.2), cf.mul(new CFrame(0, 0.1, -1.2)), frameProps);
  box(new Vector3(0.2, 2.4, 0.2), cf.mul(new CFrame(-1.6, 1.3, -1.2)), frameProps);
  box(new Vector3(0.2, 2.4, 0.2), cf.mul(new CFrame(1.6, 1.3, -1.2)), frameProps);

  // Interior oscuro
  box(new Vector3(3.0, 2.2, 0.1), cf.mul(new CFrame(0, 1.3, -1.05)), darkProps(Colors.void, model));

  // Lamas / rejillas horizontales
  for (let i = 1; i <= 5; i++) {
    const y = 0.35 + i * 0.35;
    const slatCf = cf.mul(new CFrame(0, y, -1.15)).mul(CFrame.Angles(math.rad(25), 0, 0));
    box(new Vector3(3.0, 0.08, 0.25), slatCf, frameProps);
  }

  const anchor = createAnchor('DuctAnchor', new Vector3(3.8, 2.8, 4.0), cf, model);
  return anchor;
}

function darkProps(color: Color3, parent: Instance): LowPoly.PartProps {
  return {
    Color: color,
    Material: Enum.Material.SmoothPlastic,
    CanCollide: false,
    Parent: parent,
  };
}

// Ventana trasera del refugio: marco vertical con repisa y hojas.
export function rearWindow(cf: CFrame, parent: Instance): BasePart {
  const model = new Instance('Model');
  model.Name = 'RearWindow';
  model.Parent = parent;

  const frameProps = props(Colors.paperDim, model, Enum.Material.Wood, true);
  const darkWood = props(Colors.inkSoft, model, Enum.Material.Wood, true);
  const glassProps = props(Colors.sky, model, Enum.Material.Glass, false);
  glassProps.Transparency = 0.55;

  // Repisa inferior y dintel superior
  box(new Vector3(4.4, 0.3, 0.8), cf.mul(new CFrame(0, 1.4, 0)), frameProps);
  box(new Vector3(4.2, 0.3, 0.6), cf.mul(new CFrame(0, 5.2, 0)), frameProps);

  // Jambas laterales
  box(new Vector3(0.3, 3.5, 0.5), cf.mul(new CFrame(-1.8, 3.3, 0)), frameProps);
  box(new Vector3(0.3, 3.5, 0.5), cf.mul(new CFrame(1.8, 3.3, 0)), frameProps);

  // Cristal y travesaños
  box(new Vector3(3.3, 3.5, 0.1), cf.mul(new CFrame(0, 3.3, 0)), glassProps);
  box(new Vector3(0.12, 3.5, 0.15), cf.mul(new CFrame(0, 3.3, 0)), darkWood);
  box(new Vector3(3.3, 0.12, 0.15), cf.mul(new CFrame(0, 3.3, 0)), darkWood);

  const anchor = createAnchor('WindowAnchor', new Vector3(4.4, 5.4, 1.2), cf, model);
  return anchor;
}

// Trampilla en el suelo con tablones reforzados y tirador de anilla.
export function trapdoor(cf: CFrame, parent: Instance): BasePart {
  const model = new Instance('Model');
  model.Name = 'Trapdoor';
  model.Parent = parent;

  const woodProps = props(Colors.inkSoft, model, Enum.Material.WoodPlanks, true);
  const metalProps = props(Colors.ink, model, Enum.Material.Metal, true);
  const rimProps = props(Colors.paperDim, model, Enum.Material.Wood, true);

  // Marco en el suelo
  box(new Vector3(4.2, 0.25, 0.3), cf.mul(new CFrame(0, 0.12, -2.0)), rimProps);
  box(new Vector3(4.2, 0.25, 0.3), cf.mul(new CFrame(0, 0.12, 2.0)), rimProps);
  box(new Vector3(0.3, 0.25, 3.7), cf.mul(new CFrame(-2.0, 0.12, 0)), rimProps);
  box(new Vector3(0.3, 0.25, 3.7), cf.mul(new CFrame(2.0, 0.12, 0)), rimProps);

  // Tapa de tablones
  box(new Vector3(3.7, 0.2, 3.7), cf.mul(new CFrame(0, 0.1, 0)), woodProps);

  // Bisagras de hierro
  box(new Vector3(0.4, 0.24, 0.8), cf.mul(new CFrame(-1.2, 0.13, -1.6)), metalProps);
  box(new Vector3(0.4, 0.24, 0.8), cf.mul(new CFrame(1.2, 0.13, -1.6)), metalProps);

  // Anilla tirador central
  box(new Vector3(0.5, 0.15, 0.5), cf.mul(new CFrame(0, 0.22, 1.2)), metalProps);

  const anchor = createAnchor('TrapdoorAnchor', new Vector3(4.4, 0.6, 4.4), cf, model);
  return anchor;
}

// Escondite improvisado de campo (caja hueca de madera / lona).
export function fieldHideout(cf: CFrame, parent: Instance): BasePart {
  const model = new Instance('Model');
  model.Name = 'FieldHideout';
  model.Parent = parent;

  const woodProps = props(Colors.inkSoft, model, Enum.Material.WoodPlanks, true);
  const canvasProps = props(Colors.paperDim, model, Enum.Material.Fabric, true);
  const darkInterior = props(Colors.void, model, Enum.Material.SmoothPlastic, false);

  // Estructura de tablones y lona con entrada frontal
  box(new Vector3(4.4, 3.6, 0.25), cf.mul(new CFrame(0, 1.8, 2.0)), woodProps); // fondo
  box(new Vector3(0.25, 3.6, 4.0), cf.mul(new CFrame(-2.1, 1.8, 0)), woodProps); // pared izq
  box(new Vector3(0.25, 3.6, 4.0), cf.mul(new CFrame(2.1, 1.8, 0)), woodProps); // pared der

  // Techo inclinado de lona
  const roofCf = cf.mul(new CFrame(0, 3.6, 0)).mul(CFrame.Angles(math.rad(-8), 0, 0));
  box(new Vector3(4.8, 0.2, 4.4), roofCf, canvasProps);

  // Interior oscuro
  box(new Vector3(3.8, 3.2, 0.1), cf.mul(new CFrame(0, 1.6, 1.8)), darkInterior);

  // Frontal con abertura central para entrar
  box(new Vector3(1.0, 3.4, 0.2), cf.mul(new CFrame(-1.6, 1.7, -1.9)), woodProps);
  box(new Vector3(1.0, 3.4, 0.2), cf.mul(new CFrame(1.6, 1.7, -1.9)), woodProps);
  box(new Vector3(2.2, 0.8, 0.2), cf.mul(new CFrame(0, 3.0, -1.9)), woodProps);

  const anchor = createAnchor('FieldHideoutAnchor', new Vector3(4.6, 3.8, 4.4), cf, model);
  return anchor;
}

// Transforma visualmente un escondite en roto (tablones caídos, aspecto astillado y dañado).
export function breakHideoutVisuals(modelOrPart: Instance): void {
  const target = modelOrPart.IsA('BasePart') ? (modelOrPart.Parent ?? modelOrPart) : modelOrPart;
  target.SetAttribute('Broken', true);

  for (const part of target.GetDescendants()) {
    if (!part.IsA('BasePart') || part.Transparency === 1) {
      continue;
    }
    // Astillado / corroído
    if (part.Material === Enum.Material.Wood || part.Material === Enum.Material.WoodPlanks) {
      part.Material = Enum.Material.WoodPlanks;
    } else if (part.Material === Enum.Material.Metal) {
      part.Material = Enum.Material.CorrodedMetal;
    }
    // Color oscurecido / desgastado
    part.Color = part.Color.Lerp(Colors.ink, 0.45);

    // Desplazamiento / inclinación de partes sueltas
    const [isAnchor] = string.find(part.Name, 'Anchor');
    if (part.Name !== 'Base' && !isAnchor) {
      const tilt = CFrame.Angles(
        math.rad(math.random(-10, 10)),
        math.rad(math.random(-15, 15)),
        math.rad(math.random(-10, 10)),
      );
      part.CFrame = part.CFrame.mul(tilt);
    }
  }

  // Agrega tablones astillados en el suelo
  let primary: BasePart | undefined;
  if (modelOrPart.IsA('Model')) {
    primary = modelOrPart.PrimaryPart;
  } else if (modelOrPart.IsA('BasePart')) {
    primary = modelOrPart;
  }

  if (primary) {
    const primaryCf = primary.CFrame;
    // El ancla apoya en el suelo: su base está a medio alto por debajo de su centro.
    const floorOffset = -primary.Size.Y / 2 + 0.15;
    for (let i = 0; i < 3; i++) {
      const splinterCf = primaryCf
        .mul(new CFrame((i - 1) * 1.2, floorOffset, -(1.0 + i * 0.4)))
        .mul(CFrame.Angles(0, math.rad(i * 40 - 20), math.rad(math.random(-8, 8))));
      box(
        new Vector3(0.3, 0.15, 1.4),
        splinterCf,
        props(Colors.inkSoft, target, Enum.Material.WoodPlanks, false),
      );
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Mejoras duras del refugio (docs/modo-dificil.md, sección 7)
// ---------------------------------------------------------------------------------------------

// Puerta de chapa metálica reforzada con remaches para las entradas del refugio.
export function metalDoor(cf: CFrame, parent: Instance): BasePart {
  const model = new Instance('Model');
  model.Name = 'MetalDoor';
  model.Parent = parent;

  const frameProps = props(Colors.ink, model, Enum.Material.Metal, true);
  const plateProps = props(Colors.inkSoft, model, Enum.Material.Metal, true);
  const braceProps = props(Colors.paperDim, model, Enum.Material.Metal, true);
  const rivetProps = props(Colors.butter, model, Enum.Material.Metal, false);

  // Marco exterior
  box(new Vector3(0.3, 7.2, 0.4), cf.mul(new CFrame(-2.0, 3.6, 0)), frameProps); // poste izq
  box(new Vector3(0.3, 7.2, 0.4), cf.mul(new CFrame(2.0, 3.6, 0)), frameProps); // poste der
  box(new Vector3(4.3, 0.35, 0.4), cf.mul(new CFrame(0, 7.1, 0)), frameProps); // dintel

  // Chapa central reforzada
  box(new Vector3(3.7, 6.8, 0.2), cf.mul(new CFrame(0, 3.5, 0)), plateProps);

  // Bandas metálicas horizontales de refuerzo
  for (const y of [1.2, 3.5, 5.8]) {
    box(new Vector3(3.75, 0.4, 0.28), cf.mul(new CFrame(0, y, 0)), braceProps);
    // Remaches a los extremos y centro
    for (const x of [-1.5, 0, 1.5]) {
      box(new Vector3(0.16, 0.16, 0.35), cf.mul(new CFrame(x, y, 0)), rivetProps);
    }
  }

  // Refuerzo diagonal en cruz
  const diagCf1 = cf.mul(new CFrame(0, 3.5, 0.05)).mul(CFrame.Angles(0, 0, math.rad(58)));
  box(new Vector3(0.3, 7.0, 0.15), diagCf1, braceProps);
  const diagCf2 = cf.mul(new CFrame(0, 3.5, 0.05)).mul(CFrame.Angles(0, 0, math.rad(-58)));
  box(new Vector3(0.3, 7.0, 0.15), diagCf2, braceProps);

  const anchor = createAnchor('MetalDoorAnchor', new Vector3(4.4, 7.2, 0.8), cf, model);
  return anchor;
}

// Tablones de madera clavados en cruz sobre ventana del refugio.
export function windowBoards(cf: CFrame, parent: Instance): BasePart {
  const model = new Instance('Model');
  model.Name = 'WindowBoards';
  model.Parent = parent;

  const boardProps = props(Colors.inkSoft, model, Enum.Material.WoodPlanks, true);
  const nailProps = props(Colors.ink, model, Enum.Material.Metal, false);

  // La ventana está centrada a Y = 4.9
  const windowCenter = cf.mul(new CFrame(0, 4.9, 0));

  // Tablones horizontales
  for (const yOff of [-1.0, 0, 1.0]) {
    const boardCf = windowCenter
      .mul(new CFrame(0, yOff, -0.65))
      .mul(CFrame.Angles(0, 0, math.rad((yOff + 1) * 3 - 3)));
    box(new Vector3(0.2, 0.45, 2.7), boardCf, boardProps);
    // Clavos
    box(new Vector3(0.26, 0.1, 0.1), boardCf.mul(new CFrame(0, 0, -1.1)), nailProps);
    box(new Vector3(0.26, 0.1, 0.1), boardCf.mul(new CFrame(0, 0, 1.1)), nailProps);
  }

  // Tablones diagonales en cruz
  const cross1 = windowCenter.mul(new CFrame(0, 0, -0.72)).mul(CFrame.Angles(math.rad(35), 0, 0));
  box(new Vector3(0.18, 0.4, 3.2), cross1, boardProps);
  const cross2 = windowCenter.mul(new CFrame(0, 0, -0.72)).mul(CFrame.Angles(math.rad(-35), 0, 0));
  box(new Vector3(0.18, 0.4, 3.2), cross2, boardProps);

  const anchor = createAnchor('WindowBoardsAnchor', new Vector3(0.8, 3.2, 3.0), windowCenter, model);
  return anchor;
}

// Cerca de estacas dobles entrelazadas con alambre.
export function strongFence(cf: CFrame, parent: Instance): BasePart {
  const model = new Instance('Model');
  model.Name = 'StrongFence';
  model.Parent = parent;

  const woodProps = props(Colors.inkSoft, model, Enum.Material.Wood, true);
  const wireProps = props(Colors.ink, model, Enum.Material.Metal, false);

  // Longitud estándar del tramo: 5.6 studs
  const length = 5.6;
  const count = 5;
  const step = length / (count - 1);

  for (let i = 0; i < count; i++) {
    const z = -length / 2 + i * step;
    // Estaca delantera
    box(new Vector3(0.3, 4.2, 0.3), cf.mul(new CFrame(-0.25, 2.1, z)), woodProps);
    // Estaca trasera emparejada
    box(new Vector3(0.3, 4.4, 0.3), cf.mul(new CFrame(0.25, 2.2, z)), woodProps);
  }

  // Travesaños horizontales dobles
  for (const y of [1.2, 3.2]) {
    box(new Vector3(0.85, 0.25, length + 0.3), cf.mul(new CFrame(0, y, 0)), woodProps);
  }

  // Alambres cruzados
  const wireDiag1 = cf.mul(new CFrame(0, 2.2, 0)).mul(CFrame.Angles(0, 0, math.rad(28)));
  box(new Vector3(0.1, 0.1, length * 1.05), wireDiag1, wireProps);
  const wireDiag2 = cf.mul(new CFrame(0, 2.2, 0)).mul(CFrame.Angles(0, 0, math.rad(-28)));
  box(new Vector3(0.1, 0.1, length * 1.05), wireDiag2, wireProps);

  const anchor = createAnchor('StrongFenceAnchor', new Vector3(1.2, 4.5, length), cf, model);
  return anchor;
}

// Caja del generador del refugio con escape y panel de control.
export function generator(cf: CFrame, parent: Instance): BasePart {
  const model = new Instance('Model');
  model.Name = 'Generator';
  model.Parent = parent;

  const bodyProps = props(Colors.inkSoft, model, Enum.Material.Metal, true);
  const baseProps = props(Colors.ink, model, Enum.Material.Metal, true);
  const pipeProps = props(Colors.ink, model, Enum.Material.Metal, false);
  const panelProps = props(Colors.paperDim, model, Enum.Material.SmoothPlastic, false);

  // Bancada de soporte
  box(new Vector3(3.6, 0.35, 2.6), cf.mul(new CFrame(0, 0.18, 0)), baseProps);

  // Carcasa principal
  box(new Vector3(3.2, 2.4, 2.2), cf.mul(new CFrame(0, 1.55, 0)), bodyProps);

  // Tubo de escape curvado
  box(new Vector3(0.35, 2.2, 0.35), cf.mul(new CFrame(-1.1, 3.2, 0.7)), pipeProps);
  box(new Vector3(0.35, 0.35, 0.8), cf.mul(new CFrame(-1.1, 4.2, 0.4)), pipeProps);

  // Panel frontal
  box(new Vector3(1.6, 1.1, 0.1), cf.mul(new CFrame(0, 1.6, -1.15)), panelProps);

  // Indicadores
  box(
    new Vector3(0.25, 0.25, 0.12),
    cf.mul(new CFrame(-0.4, 1.6, -1.16)),
    props(Colors.mint, model, Enum.Material.Neon),
  );
  box(
    new Vector3(0.25, 0.25, 0.12),
    cf.mul(new CFrame(0.4, 1.6, -1.16)),
    props(Colors.butter, model, Enum.Material.Neon),
  );

  // Rejilla de ventilación lateral
  for (const y of [1.0, 1.4, 1.8]) {
    box(new Vector3(0.1, 0.12, 1.4), cf.mul(new CFrame(1.65, y, 0)), baseProps);
  }

  const anchor = createAnchor('GeneratorAnchor', new Vector3(3.6, 4.4, 2.6), cf, model);
  return anchor;
}

// Generador industrial exterior con luz parpadeante y punto de excavación.
export function fieldGenerator(cf: CFrame, parent: Instance): Model {
  const model = new Instance('Model');
  model.Name = 'FieldGenerator';
  model.Parent = parent;

  const baseProps = props(Colors.ink, model, Enum.Material.Metal, true);
  const bodyProps = props(Colors.inkSoft, model, Enum.Material.Metal, true);
  const tankProps = props(Colors.peach, model, Enum.Material.Metal, true);
  const pipeProps = props(Colors.ink, model, Enum.Material.Metal, true);

  // Base pesada (PrimaryPart)
  const basePart = box(new Vector3(4.5, 0.5, 3.5), cf.mul(new CFrame(0, 0.25, 0)), baseProps);
  model.PrimaryPart = basePart;

  // Bloque del motor
  box(new Vector3(3.6, 2.5, 2.6), cf.mul(new CFrame(0, 1.75, 0)), bodyProps);

  // Depósito superior de combustible
  box(new Vector3(2.8, 0.9, 1.8), cf.mul(new CFrame(0, 3.4, -0.2)), tankProps);

  // Chimenea de escape
  box(new Vector3(0.4, 2.5, 0.4), cf.mul(new CFrame(1.3, 3.6, 0.7)), pipeProps);
  box(new Vector3(0.6, 0.35, 0.4), cf.mul(new CFrame(1.4, 4.8, 0.7)), pipeProps);

  // Baliza de alarma en la parte superior
  const beaconPart = LowPoly.part(props(Colors.rose, model, Enum.Material.Neon, false), {
    Name: 'EmergencyLight',
    Size: new Vector3(0.6, 0.8, 0.6),
    CFrame: cf.mul(new CFrame(-1.0, 3.8, -0.2)),
  });

  const light = new Instance('PointLight');
  light.Color = Colors.rose;
  light.Brightness = 2;
  light.Range = 16;
  light.Enabled = true;
  light.Parent = beaconPart;

  // Parpadeo de la luz de emergencia mientras exista el modelo
  task.spawn(() => {
    while (beaconPart.Parent) {
      task.wait(0.4);
      light.Enabled = !light.Enabled;
      beaconPart.Transparency = light.Enabled ? 0 : 0.6;
    }
  });

  return model;
}

// Segunda puerta del refugio que aparece aislada en la niebla (FakeDoor).
// Sin luz fluorescente, con marco de madera y puerta cerrada.
export function fakeDoor(cf: CFrame, parent: Instance): BasePart {
  const model = new Instance('Model');
  model.Name = 'FakeDoor';
  model.Parent = parent;

  const frameProps = props(Colors.inkSoft, model, Enum.Material.Wood, true);
  const doorProps = props(Colors.paperDim, model, Enum.Material.Wood, true);
  const handleProps = props(Colors.butter, model, Enum.Material.Metal, false);
  const darkProps = props(Colors.void, model, Enum.Material.SmoothPlastic, false);

  // Marco exterior
  box(new Vector3(4.4, 0.4, 0.6), cf.mul(new CFrame(0, 6.8, 0)), frameProps); // dintel
  box(new Vector3(0.4, 6.8, 0.6), cf.mul(new CFrame(-2.0, 3.4, 0)), frameProps); // jamba izq
  box(new Vector3(0.4, 6.8, 0.6), cf.mul(new CFrame(2.0, 3.4, 0)), frameProps); // jamba der
  box(new Vector3(4.4, 0.2, 0.8), cf.mul(new CFrame(0, 0.1, 0)), frameProps); // umbral

  // Hoja de la puerta
  box(new Vector3(3.6, 6.4, 0.2), cf.mul(new CFrame(0, 3.4, 0)), doorProps);

  // Manija / pomo
  box(new Vector3(0.15, 0.4, 0.25), cf.mul(new CFrame(1.3, 3.3, -0.2)), handleProps);
  box(new Vector3(0.15, 0.4, 0.25), cf.mul(new CFrame(1.3, 3.3, 0.2)), handleProps);

  // Fondo oscuro detrás
  box(new Vector3(3.6, 6.4, 0.1), cf.mul(new CFrame(0, 3.4, 0.2)), darkProps);

  const anchor = createAnchor('FakeDoorAnchor', new Vector3(4.4, 7.0, 2.0), cf, model);
  return anchor;
}
