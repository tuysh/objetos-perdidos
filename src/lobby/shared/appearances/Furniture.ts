// Muebles low-poly del lobby. Cada función recibe un CFrame en el SUELO cuyo LookVector es
// el "frente" del mueble, y el padre donde dejar las piezas.
import * as LowPoly from 'common/shared/LowPoly';

const WOOD = Color3.fromRGB(232, 206, 180);
const SHEETS = Color3.fromRGB(250, 248, 244);
const METAL = Color3.fromRGB(200, 196, 204);

function solid(
  color: Color3,
  material: Enum.Material,
  parent: Instance,
): LowPoly.PartProps {
  return {
    Color: color,
    Material: material,
    CanCollide: true,
    Parent: parent,
  };
}

function decor(
  color: Color3,
  material: Enum.Material = Enum.Material.SmoothPlastic,
  parent?: Instance,
): LowPoly.PartProps {
  return {
    Color: color,
    Material: material,
    Parent: parent,
  };
}

// Texto sobre una cara de una Part (carteles, letras de cubos, frases en la pared).
export function sign(
  target: BasePart,
  face: Enum.NormalId,
  text: string,
  textSize: number,
  color: Color3,
  font: Enum.Font = Enum.Font.SpecialElite,
): TextLabel {
  const gui = new Instance('SurfaceGui');
  gui.Face = face;
  gui.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud;
  gui.PixelsPerStud = 40;
  gui.LightInfluence = 0.3;
  gui.Parent = target;

  const label = new Instance('TextLabel');
  label.Size = UDim2.fromScale(1, 1);
  label.BackgroundTransparency = 1;
  label.Text = text;
  label.TextColor3 = color;
  label.TextSize = textSize;
  label.TextWrapped = true;
  label.Font = font;
  label.Parent = gui;
  return label;
}

// Cama individual de 4.4 × 7. `cf` = suelo bajo la cabecera, mirando hacia los pies.
export function bed(cf: CFrame, blanket: Color3, parent: Instance) {
  const wood = solid(WOOD, Enum.Material.Wood, parent);
  const cloth = solid(SHEETS, Enum.Material.Fabric, parent);
  LowPoly.bevelBox(
    cf.mul(new CFrame(0, 2.1, -0.3)),
    new Vector3(4.4, 4.2, 0.6),
    0.7,
    wood,
  ); // cabecera
  LowPoly.bevelBox(
    cf.mul(new CFrame(0, 1.6, -6.8)),
    new Vector3(4.4, 2, 0.4),
    0.4,
    wood,
  ); // piecera
  LowPoly.bevelBox(
    cf.mul(new CFrame(0, 0.85, -3.5)),
    new Vector3(4.4, 0.9, 6.6),
    0.25,
    wood,
  ); // bastidor
  for (const x of [
    -1.9,
    1.9,
  ]) {
    for (const z of [
      -0.5,
      -6.5,
    ]) {
      LowPoly.part(wood, {
        Size: new Vector3(0.5, 0.4, 0.5),
        CFrame: cf.mul(new CFrame(x, 0.2, z)),
      });
    }
  }
  LowPoly.bevelBox(
    cf.mul(new CFrame(0, 1.7, -3.5)),
    new Vector3(4, 0.8, 6),
    0.3,
    cloth,
  ); // colchón
  LowPoly.bevelBox(
    cf.mul(new CFrame(0, 2.35, -1.2)).mul(CFrame.Angles(math.rad(-8), 0, 0)),
    new Vector3(2.8, 0.6, 1.4),
    0.25,
    cloth,
  ); // almohada

  // Cobija con el doblez arriba y los lados colgando
  const cover = solid(blanket, Enum.Material.Fabric, parent);
  LowPoly.part(cover, {
    Size: new Vector3(4.2, 0.25, 4.2),
    CFrame: cf.mul(new CFrame(0, 2.2, -4.3)),
  });
  LowPoly.bevelBox(
    cf.mul(new CFrame(0, 2.3, -2.3)).mul(CFrame.Angles(0, math.pi / 2, 0)),
    new Vector3(0.7, 0.35, 4.2),
    0.15,
    solid(
      blanket.Lerp(new Color3(1, 1, 1), 0.35),
      Enum.Material.Fabric,
      parent,
    ),
  );
  for (const x of [
    -2.15,
    2.15,
  ]) {
    LowPoly.part(cover, {
      Size: new Vector3(0.15, 0.9, 4.2),
      CFrame: cf.mul(new CFrame(x, 1.85, -4.3)),
    });
  }
}

// Mesita de noche. Devuelve el CFrame de su superficie (para poner algo encima).
export function nightstand(
  cf: CFrame,
  color: Color3,
  parent: Instance,
): CFrame {
  LowPoly.bevelBox(
    cf.mul(new CFrame(0, 1, 0)),
    new Vector3(2, 2, 1.8),
    0.2,
    solid(color, Enum.Material.Wood, parent),
  );
  LowPoly.bevelBox(
    cf.mul(new CFrame(0, 2.12, 0)),
    new Vector3(2.3, 0.25, 2),
    0.1,
    solid(color.Lerp(new Color3(1, 1, 1), 0.3), Enum.Material.Wood, parent),
  );
  LowPoly.part(
    decor(color.Lerp(new Color3(0, 0, 0), 0.12), Enum.Material.Wood, parent),
    {
      Size: new Vector3(1.6, 0.7, 0.05),
      CFrame: cf.mul(new CFrame(0, 1.2, -0.92)),
    },
  );
  LowPoly.blob(
    cf.mul(new CFrame(0, 1.2, -1)),
    Vector3.one.mul(0.25),
    decor(Color3.fromRGB(250, 220, 120), Enum.Material.Metal, parent),
    {
      detail: 'octa',
    },
  );
  return cf.mul(new CFrame(0, 2.25, 0));
}

// Lámpara de mesa con pantalla hexagonal y luz cálida.
export function lamp(cf: CFrame, shade: Color3, parent: Instance) {
  LowPoly.frustum(
    cf.mul(new CFrame(0, 0.1, 0)),
    6,
    0.45,
    0.35,
    0.2,
    decor(METAL, Enum.Material.Metal, parent),
    true,
  );
  LowPoly.part(decor(METAL, Enum.Material.Metal, parent), {
    Size: new Vector3(0.14, 1, 0.14),
    CFrame: cf.mul(new CFrame(0, 0.7, 0)),
  });
  const bulb = LowPoly.part(
    decor(Color3.fromRGB(255, 244, 214), Enum.Material.Neon, parent),
    {
      Shape: Enum.PartType.Ball,
      Size: Vector3.one.mul(0.45),
      CFrame: cf.mul(new CFrame(0, 1.25, 0)),
    },
  );
  const light = new Instance('PointLight');
  light.Range = 12;
  light.Brightness = 0.9;
  light.Color = Color3.fromRGB(255, 214, 170);
  light.Parent = bulb;
  LowPoly.frustum(
    cf.mul(new CFrame(0, 1.45, 0)),
    6,
    0.85,
    0.5,
    0.8,
    decor(shade, Enum.Material.Fabric, parent),
  );
}

// Cortina plisada: tiras verticales en zigzag (cada pliegue = dos triángulos).
function curtain(
  cf: CFrame,
  width: number,
  height: number,
  color: Color3,
  parent: Instance,
) {
  const folds = 6;
  const props = decor(color, Enum.Material.Fabric, parent);
  for (let i = 0; i < folds; i++) {
    const x0 = (i / folds) * width;
    const x1 = ((i + 1) / folds) * width;
    const z0 = i % 2 === 0 ? 0 : -0.3;
    const z1 = i % 2 === 0 ? -0.3 : 0;
    const a = cf.mul(new Vector3(x0, 0, z0));
    const b = cf.mul(new Vector3(x1, 0, z1));
    const c = cf.mul(new Vector3(x1, -height, z1));
    const d = cf.mul(new Vector3(x0, -height, z0));
    LowPoly.triangle(a, b, c, props);
    LowPoly.triangle(a, c, d, props);
  }
}

// Ventana con marco, cruz, alféizar y cortinas. `cf` = centro del vidrio sobre la pared,
// mirando hacia el cuarto. Devuelve el vidrio: su cara Front es donde se pinta el "afuera".
export function window(
  cf: CFrame,
  size: Vector2,
  curtainColor: Color3,
  parent: Instance,
): Part {
  const w = size.X;
  const h = size.Y;
  const trim = decor(SHEETS, Enum.Material.Wood, parent);
  const glass = LowPoly.part(decor(new Color3(1, 1, 1), undefined, parent), {
    Name: 'Window',
    Size: new Vector3(w, h, 0.1),
    CFrame: cf.mul(new CFrame(0, 0, -0.05)),
  });
  for (const sy of [
    -1,
    1,
  ]) {
    LowPoly.part(trim, {
      Size: new Vector3(w + 1.2, 0.6, 0.3),
      CFrame: cf.mul(new CFrame(0, sy * (h / 2 + 0.3), -0.15)),
    });
  }
  for (const sx of [
    -1,
    1,
  ]) {
    LowPoly.part(trim, {
      Size: new Vector3(0.6, h, 0.3),
      CFrame: cf.mul(new CFrame(sx * (w / 2 + 0.3), 0, -0.15)),
    });
  }
  LowPoly.part(trim, {
    Size: new Vector3(0.2, h, 0.15),
    CFrame: cf.mul(new CFrame(0, 0, -0.2)),
  });
  LowPoly.part(trim, {
    Size: new Vector3(w, 0.2, 0.15),
    CFrame: cf.mul(new CFrame(0, 0, -0.2)),
  });
  LowPoly.bevelBox(
    cf
      .mul(new CFrame(0, -h / 2 - 0.65, -0.45))
      .mul(CFrame.Angles(0, math.pi / 2, 0)),
    new Vector3(0.9, 0.35, w + 1.6),
    0.15,
    trim,
  ); // alféizar

  // Barra y dos cortinas recogidas a los lados
  const top = h / 2 + 1;
  LowPoly.part(decor(METAL, Enum.Material.Metal, parent), {
    Size: new Vector3(w + 3.4, 0.15, 0.15),
    CFrame: cf.mul(new CFrame(0, top, -0.6)),
  });
  curtain(
    cf.mul(new CFrame(-w / 2 - 1.7, top, -0.5)),
    1.8,
    h + 1.35,
    curtainColor,
    parent,
  ); // termina justo sobre el alféizar
  curtain(
    cf.mul(new CFrame(w / 2 - 0.1, top, -0.5)),
    1.8,
    h + 1.35,
    curtainColor,
    parent,
  );
  return glass;
}

// Silla. El LookVector es hacia donde mira quien se sienta.
export function chair(cf: CFrame, color: Color3, parent: Instance) {
  const wood = solid(color, Enum.Material.Wood, parent);
  LowPoly.bevelBox(
    cf.mul(new CFrame(0, 1.5, 0)).mul(CFrame.Angles(0, math.pi / 2, 0)),
    new Vector3(2, 0.3, 2),
    0.1,
    wood,
  );
  for (const x of [
    -0.8,
    0.8,
  ]) {
    for (const z of [
      -0.8,
      0.8,
    ]) {
      LowPoly.part(wood, {
        Size: new Vector3(0.25, 1.35, 0.25),
        CFrame: cf.mul(new CFrame(x, 0.675, z)),
      });
    }
  }
  LowPoly.bevelBox(
    cf.mul(new CFrame(0, 2.65, 0.9)),
    new Vector3(2, 2, 0.25),
    0.5,
    wood,
  );
}

// Planta en maceta hexagonal: hojas de dos triángulos con un quiebre a la mitad.
export function plant(cf: CFrame, pot: Color3, leaf: Color3, parent: Instance) {
  LowPoly.frustum(
    cf.mul(new CFrame(0, 0.7, 0)),
    6,
    0.7,
    0.95,
    1.4,
    decor(pot, undefined, parent),
    true,
  );
  const base = cf.mul(new Vector3(0, 1.35, 0));
  const leaves = 7;
  for (let i = 1; i <= leaves; i++) {
    const angle = (i / leaves) * 2 * math.pi;
    const dir = cf.VectorToWorldSpace(
      new Vector3(math.cos(angle), 0, math.sin(angle)),
    );
    const side = dir.Cross(Vector3.yAxis).mul(0.4);
    const reach = 1 + (i % 3) * 0.35;
    const mid = base
      .add(dir.mul(reach * 0.6))
      .add(Vector3.yAxis.mul(1.4 + (i % 2) * 0.5));
    const tip = base
      .add(dir.mul(reach * 1.4))
      .add(Vector3.yAxis.mul(1.6 + (i % 2) * 0.4));
    const props = decor(
      leaf.Lerp(new Color3(0, 0, 0), (i % 3) * 0.08),
      undefined,
      parent,
    );
    LowPoly.triangle(base, mid.add(side), mid.sub(side), props);
    LowPoly.triangle(mid.add(side), tip, mid.sub(side), props);
  }
}
